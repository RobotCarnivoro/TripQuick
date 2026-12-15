"""Consultas acotadas de POI, caché persistente y recuperación puntual."""
import hashlib, json, math, time, threading
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from motor import DATA, CATEGORIAS

CATS = {k:v[0] for k,v in CATEGORIAS.items()}
CATS.update(church='Templo', chapel='Templo', religious='Templo', social='Centro comunitario', nightclub='Club nocturno', restaurant='Restaurante', cafe='Cafetería', bar='Bar', pub='Bar', hotel='Hotel', guest_house='Hospedaje', cemetery='Cementerio', grave_yard='Cementerio', museum='Museo', attraction='Atracción', stadium='Estadio', parking='Estacionamiento', doctors='Consultorio', kindergarten='Jardín infantil', convenience='Tienda', community_centre='Centro comunitario', music_venue='Local musical', beach_resort='Balneario')
KEYS = ('amenity','leisure','place','shop','natural','tourism','landuse','healthcare','building','office','club','historic')
CACHE = DATA / 'poi_v24'; CACHE.mkdir(exist_ok=True)
LOCK = threading.Lock()
SERVERS = ('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter')

def fetch(url, data=None, timeout=16):
    with urlopen(Request(url, data=data, headers={'User-Agent':'TripQuick/22.0','Accept':'application/json'}), timeout=timeout) as r:
        return json.load(r)

def bounds(values):
    s,w,n,e = map(float, values)
    if not all(map(math.isfinite,(s,w,n,e))) or not (-85<=s<n<=85 and -180<=w<e<=180) or max(n-s,e-w) > .5:
        raise ValueError('Acerca el mapa para consultar lugares.')
    step=.005
    return tuple(round(x,5) for x in (max(-85,math.floor(s/step)*step),max(-180,math.floor(w/step)*step),min(85,math.ceil(n/step)*step),min(180,math.ceil(e/step)*step)))

def parse(data):
    result=[]; seen=set()
    for item in data.get('elements',[]):
        tags=item.get('tags',{}); p=item.get('center',item)
        name=tags.get('name'); cat=next((CATS[tags[k]] for k in KEYS if tags.get(k) in CATS),None)
        if not name or not cat or 'lat' not in p or 'lon' not in p: continue
        key=(name.casefold(),round(p['lat'],4),round(p['lon'],4))
        if key in seen: continue
        seen.add(key); result.append(dict(name=name,category=cat,lat=p['lat'],lon=p['lon']))
    return result

def query(box):
    boxstr=','.join(map(str,box))
    # Una sola selección por clave, sin expresiones regulares largas.
    keys='^('+'|'.join(KEYS)+')$'
    return f'[out:json][timeout:20];nwr({boxstr})["name"][~"{keys}"~"."];out center;'

ILO_BOX=(-17.69,-71.39,-17.57,-71.28)
def region(box):
    box=bounds(box)
    if box[0]>=ILO_BOX[0] and box[1]>=ILO_BOX[1] and box[2]<=ILO_BOX[2] and box[3]<=ILO_BOX[3]:
        return ILO_BOX
    return box

def load(box, cached_only=False):
    box=region(box); key=hashlib.sha256(str(box).encode()).hexdigest()[:24]; path=CACHE/(key+'.json')
    if cached_only:
        try: return json.loads(path.read_text()), ""
        except (OSError,ValueError): return [], "Sin caché"
    with LOCK:
        old=None
        if path.exists():
            try:
                old=json.loads(path.read_text()); age=time.time()-path.stat().st_mtime
                if age<86400 and old: return old,''
            except (OSError,ValueError): old=None
        for server in SERVERS:
            try:
                raw=fetch(server,urlencode({'data':query(box)}).encode(),timeout=25)
                if 'elements' not in raw or raw.get('remark'): raise ValueError('Consulta incompleta')
                rows=parse(raw);
                if not rows and old: return old,'Sin referencias nuevas'
                tmp=path.with_suffix('.tmp'); tmp.write_text(json.dumps(rows)); tmp.replace(path)
                # Limitar el espacio ocupado por la caché.
                for p in sorted(CACHE.glob('*.json'),key=lambda p:p.stat().st_mtime,reverse=True)[128:]: p.unlink(missing_ok=True)
                return rows,''
            except (OSError,ValueError,KeyError): continue
        return old or [],'Servicio de lugares temporalmente no disponible; se conservan referencias anteriores.'

def reverse(lat,lon,radius):
    if not all(map(math.isfinite,(lat,lon,radius))) or not (-85<=lat<=85 and -180<=lon<=180): raise ValueError('Coordenadas inválidas')
    radius=max(25,min(100,radius))
    def nearest(rows):
        best=None; distance=radius
        for row in rows:
            d=111195*math.hypot(row['lat']-lat,(row['lon']-lon)*math.cos(math.radians(lat)))
            if d<=distance: best=row; distance=d
        return best
    # Photon puede devolver una dirección en lugar de un POI.
    try:
        data=fetch('https://photon.komoot.io/reverse?'+urlencode({'lat':lat,'lon':lon,'limit':5}),timeout=4)
        rows=[]
        for f in data.get('features',[]):
            p=f.get('properties',{}); name=p.get('name'); cat=CATS.get(p.get('osm_value'))
            if not name or not cat: continue
            x,y=f['geometry']['coordinates'][:2]
            rows.append(dict(name=name,category=cat,lat=y,lon=x))
        best=nearest(rows)
        if best: return best
    except (OSError,ValueError,KeyError,TypeError): pass
    # Consulta pequeña por proximidad: incluye edificios y polígonos.
    pattern='^('+'|'.join(CATS)+')$'
    q='[out:json][timeout:5];('+''.join(f'nwr(around:{radius},{lat},{lon})["name"]["{k}"~"{pattern}"];' for k in KEYS)+');out center 80;'
    for server in SERVERS:
        try:
            raw=fetch(server,urlencode({'data':q}).encode(),timeout=7)
            if 'elements' in raw and not raw.get('remark'): return nearest(parse(raw))
        except (OSError,ValueError,KeyError): continue
    raise OSError('Fuentes de lugares no disponibles')
