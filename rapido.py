"""Cliente Valhalla: sin dependencias adicionales."""
import json
import math
import os
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError


def decode_shape(shape):
    """Valhalla devuelve polilíneas con precisión de seis decimales."""
    index = lat = lon = 0
    points = []
    while index < len(shape):
        values = []
        for _ in range(2):
            value = shift = 0
            while True:
                digit = ord(shape[index]) - 63
                index += 1
                value |= (digit & 31) << shift
                shift += 5
                if digit < 32:
                    break
            values.append(~(value >> 1) if value & 1 else value >> 1)
        lat += values[0]
        lon += values[1]
        points.append([lon / 1e6, lat / 1e6])
    return points


def route(a, b, mode):
    endpoint = os.getenv('VALHALLA_URL', 'https://valhalla1.openstreetmap.de/route')
    payload = {'locations': [{'lat': p[0], 'lon': p[1]} for p in (a, b)],
               'costing': 'auto' if mode == 'drive' else 'pedestrian',
               'units': 'kilometers'}
    request = Request(endpoint, data=json.dumps(payload).encode(), headers={
        'Content-Type': 'application/json', 'User-Agent': 'TripQuick/10.0'})
    try:
        with urlopen(request, timeout=12) as response:
            trip = json.load(response)['trip']
    except HTTPError as exc:
        raise ValueError(f'Valhalla no pudo calcular la ruta (HTTP {exc.code}). Revisa los puntos o reintenta.') from exc
    except (URLError, TimeoutError) as exc:
        raise ValueError('El servicio rápido no responde. Reintenta en unos segundos.') from exc
    lines = [decode_shape(leg['shape']) for leg in trip['legs']]
    if not lines or any(len(line) < 2 for line in lines):
        raise ValueError('El servicio no devolvió una ruta válida.')
    snaps = [lines[0][0][::-1], lines[-1][-1][::-1]]
    return {'geometry': {'type': 'MultiLineString', 'coordinates': lines},
            'distance': trip['summary']['length'] * 1000,
            'duration': trip['summary']['time'], 'a': a, 'b': b,
            'snaps': snaps, 'adjustments': [distance(p, q) for p, q in zip((a,b), snaps)],
            'engine': 'fast'}


def distance(a, b):
    lat1, lon1, lat2, lon2 = map(math.radians, (*a, *b))
    h = math.sin((lat2-lat1)/2)**2 + math.cos(lat1)*math.cos(lat2)*math.sin((lon2-lon1)/2)**2
    return 12742000 * math.asin(math.sqrt(min(1, h)))
