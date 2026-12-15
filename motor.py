import json, math, os
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
import rapido
DATA = Path(__file__).resolve().parent / 'datos'
DATA.mkdir(exist_ok=True)

def fetch(url, data=None):
    req = Request(url, data=data, headers={'User-Agent': 'TripQuick/11.0'})
    with urlopen(req, timeout=15) as response:
        return json.load(response)

def geocode(text):
    result = fetch('https://photon.komoot.io/api/?' + urlencode({'q': text, 'limit': 1}))
    if not result.get('features'):
        raise ValueError('Lugar no encontrado. Selecciona una sugerencia o un punto del mapa.')
    return result['features'][0]['geometry']['coordinates'][::-1]

RADIO = 4000
CATEGORIAS = {'school': ('Colegio','graduation-cap','blue'),
 'university': ('Universidad','graduation-cap','darkblue'),
 'fuel': ('Grifo','gas-pump','orange'), 'bank': ('Banco','university','purple'),
 'hospital': ('Hospital','hospital','red'), 'clinic': ('Clínica','hospital','red'),
 'marketplace': ('Mercado','shopping-cart','green'), 'park': ('Parque','tree','green'),
 'square': ('Plaza','map-marker','cadetblue'), 'pharmacy': ('Farmacia','plus','red'),
 'college': ('Instituto','school','purple'), 'place_of_worship': ('Templo','church','purple'),
 'townhall': ('Municipalidad','landmark','purple'), 'bus_station': ('Terminal','bus','orange'),
 'supermarket': ('Supermercado','shopping-cart','green'), 'library': ('Biblioteca','book','blue'),
 'police': ('Comisaría','shield','blue'), 'sports_centre': ('Centro deportivo','activity','green'),
 'playground': ('Zona de juegos','tree','green'), 'beach': ('Playa','waves','blue')}

class Motor:
    def __init__(self):
        self.lugares = {}

    def iniciar(self, centro_manual=None):
        # Nominatim obtiene el centro; el usuario puede corregirlo si es necesario.
        self.centro = centro_manual or geocode('Universidad Nacional de Moquegua, Ilo, Perú')
        lat, lon = self.centro
        if not (math.isfinite(lat) and math.isfinite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180):
            raise ValueError("Centro inválido.")
        self.lugares = {}
        return self.centro

    def cargar_lugares(self):
        self.aviso = ''
        try:
            lat, lon = self.centro
            query = f'[out:json][timeout:12];(nwr(around:4000,{lat},{lon})["name"]["amenity"~"^(school|university|college|fuel|bank|hospital|clinic|marketplace|pharmacy|place_of_worship|townhall|bus_station|library|police)$"];nwr(around:4000,{lat},{lon})["name"]["leisure"~"^(park|sports_centre|playground)$"];nwr(around:4000,{lat},{lon})["name"]["place"="square"];nwr(around:4000,{lat},{lon})["name"]["shop"="supermarket"];nwr(around:4000,{lat},{lon})["name"]["natural"="beach"];);out center 650;'
            cache = DATA / 'places_v19.json' 
            import time
            if cache.exists() and time.time() - cache.stat().st_mtime < 86400:
                datos = json.loads(cache.read_text())
            else:
                datos = fetch('https://overpass-api.de/api/interpreter', urlencode({'data': query}).encode())
                cache.write_text(json.dumps(datos))
            for item in datos.get('elements', []):
                tags = item.get('tags', {})
                cat = next((tags.get(k) for k in ('amenity','leisure','place','shop','natural') if tags.get(k) in CATEGORIAS), None)
                point = item.get('center', item)
                if cat and 'lat' in point and 'lon' in point:
                    self.lugares[f"{tags['name']} ({CATEGORIAS[cat][0]})"] = (point['lat'], point['lon'], cat)
        except Exception as exc:
            self.aviso = f'No se pudieron cargar los lugares: {exc}. Puede ingresar coordenadas.'
        return self.lugares

    def resolver(self, texto):
        if texto in self.lugares:
            return self.lugares[texto][:2]
        try:
            lat, lon = map(float,texto.split(','))
        except ValueError:
            return tuple(geocode(texto))
        if not (math.isfinite(lat) and math.isfinite(lon) and -85 <= lat <= 85 and -180 <= lon <= 180):
            raise ValueError('Coordenadas inválidas.')
        return lat,lon

    def calcular(self, origen, destino, modo, origin_coords=None, destination_coords=None):
        def resolve(text, coords):
            if coords is None:
                return self.resolver(text)
            if not isinstance(coords, list) or len(coords) != 2:
                raise ValueError('Coordenadas inválidas.')
            return self.resolver(','.join(map(str, coords)))
        a = resolve(origen, origin_coords)
        b = resolve(destino, destination_coords)
        if a == b:
            raise ValueError('Origen y destino deben ser diferentes.')
        return rapido.route(a, b, modo)
