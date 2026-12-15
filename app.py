# Última ruta por sesión, en SQLite: evita cookies grandes y datos manipulados.

"""Servidor local: autenticación, persistencia y rutas calculadas en Python."""
import json, os, secrets, sqlite3, threading
from pathlib import Path
from flask import Flask, request, session, jsonify, render_template, g
from werkzeug.security import generate_password_hash, check_password_hash
from motor import Motor, DATA, CATEGORIAS
app = Flask(__name__)
from database import connect, initialize, IntegrityError
production = bool(os.getenv('RENDER'))
key = DATA / 'secret.key'
if production and not os.getenv('SECRET_KEY'):
    raise RuntimeError('Configura SECRET_KEY')
if not os.getenv('SECRET_KEY') and not key.exists():
    key.write_text(secrets.token_hex(32))
app.secret_key = os.getenv('SECRET_KEY') or key.read_text()
app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE='Lax',
                  SESSION_COOKIE_SECURE=production, MAX_CONTENT_LENGTH=1024 * 1024)
motor = Motor()
lock = threading.Lock()
route_lock = threading.Lock()
loaded = False

def db():
    if 'db' not in g:
        g.db = connect(DATA / "usuarios.sqlite3")
    return g.db

@app.teardown_appcontext
def close(exc):
    if 'db' in g:
        g.db.close()
with app.app_context():
    initialize(db())

def error(msg, code=400):
    return (jsonify(error=msg), code)

@app.before_request
def protect():
    if request.path.startswith('/api/') and request.method != 'GET':
        if not session.get('csrf') or request.headers.get('X-CSRF-Token') != session['csrf']:
            return error('Sesión inválida. Recarga la página.', 403)

@app.after_request
def headers(r):
    r.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
    if request.path.startswith('/api/'):
        r.headers['Cache-Control'] = 'no-store'
    return r

@app.route('/')
def home():
    session.setdefault('csrf', secrets.token_hex(24))
    return render_template('index.html', csrf=session['csrf'], map_config={'style': 'https://api.maptiler.com/maps/streets-v2-dark/style.json?key='+os.getenv('MAPTILER_KEY','')})

@app.get('/health')
def health():
    return jsonify(ok=True)

@app.get('/api/me')
def me():
    return jsonify(user=session.get('name'))

@app.post('/api/auth')
def auth():
    p = request.get_json()
    name = str(p.get('name', '')).strip().lower()
    password = str(p.get('password', ''))
    if not 3 <= len(name) <= 40 or not 8 <= len(password) <= 128:
        return error('Usuario: 3–40 caracteres. Contraseña: 8–128 caracteres.')
    if p.get('register'):
        try:
            db().execute('INSERT INTO users(name,password) VALUES (?,?)', (name, generate_password_hash(password)))
            db().commit()
        except IntegrityError:
            return error('Ese usuario ya existe.', 409)
    row = db().execute('SELECT * FROM users WHERE name=?', (name,)).fetchone()
    if not row or not check_password_hash(row['password'], password):
        return error('Credenciales incorrectas.', 401)
    session['uid'] = row['id']
    session['name'] = name
    session.pop('last', None)
    return jsonify(user=name)

@app.post('/api/logout')
def logout():
    session.pop('uid', None)
    session.pop('name', None)
    session.pop('last', None)
    return jsonify(ok=True)

def center():
    if not hasattr(motor, 'centro'):
        f = DATA / 'centro.json'
        manual = os.getenv('ILO_CENTER')
        coords = list(map(float, manual.split(','))) if manual else json.loads(f.read_text()) if f.exists() else None
        motor.iniciar(coords)
        f.write_text(json.dumps(motor.centro))

@app.get('/api/center')
def get_center():
    try:
        with lock:
            center()
            return jsonify(center=motor.centro)
    except Exception:
        app.logger.exception('Centro')
        return error('No se pudo localizar la UNAM. Revisa Internet o configura ILO_CENTER.', 503)

@app.get('/api/places')
def places():
    from places import load
    try:
        rows, warning = load(request.args.get('bbox','').split(','), cached_only=request.args.get('cached')=='1')
        return jsonify(places=rows, warning=warning)
    except ValueError as exc:
        return error(str(exc))

@app.get('/api/reverse-place')
def reverse_place():
    from places import reverse
    try:
        return jsonify(place=reverse(float(request.args['lat']), float(request.args['lon']), float(request.args.get('radius',30))))
    except (ValueError, KeyError):
        return error('Coordenadas inválidas.')
    except Exception:
        return jsonify(place=None, warning='Búsqueda no disponible.')

@app.post('/api/calculate')
def calculate():
    p = request.get_json()
    a = str(p.get('origin', '')).strip()
    b = str(p.get('destination', '')).strip()
    mode = p.get('mode')
    if not a or not b or mode not in ('drive', 'walk'):
        return error('Completa origen, destino y transporte.')
    try:
        result = motor.calcular(a, b, mode, p.get('origin_coords'), p.get('destination_coords'))
        result.update(origin=a, destination=b, mode=mode, engine="fast")
        token = session.setdefault('last', secrets.token_hex(24))
        db().execute('INSERT INTO recent VALUES (?,?) ON CONFLICT(token) DO UPDATE SET payload=excluded.payload', (token, json.dumps(result)))
        db().commit()
        return jsonify(result)
    except ValueError as e:
        return error(str(e))
    except Exception:
        app.logger.exception('Ruta')
        return error('No se pudo descargar o procesar la red vial. Intenta nuevamente.', 503)

@app.route('/api/routes', methods=['GET', 'POST'])
def routes():
    uid = session.get('uid')
    if not uid:
        return error('Inicia sesión para guardar rutas.', 401)
    if request.method == 'POST':
        title = str(request.get_json().get('title', '')).strip()[:100]
        row = db().execute('SELECT payload FROM recent WHERE token=?', (session.get('last'),)).fetchone()
        if not row or not title:
            return error('Calcula una ruta y asigna un nombre.')
        db().execute('INSERT INTO routes(user_id,title,payload) VALUES (?,?,?)', (uid, title, row['payload']))
        db().commit()
    return jsonify(routes=[dict(id=r['id'], title=r['title'], **{k: json.loads(r['payload'])[k] for k in ('origin', 'destination', 'mode', 'distance')}) for r in db().execute('SELECT * FROM routes WHERE user_id=? ORDER BY id DESC', (uid,))])

@app.route('/api/routes/<int:id>', methods=['GET', 'DELETE'])
def route(id):
    uid = session.get('uid')
    row = db().execute('SELECT * FROM routes WHERE id=? AND user_id=?', (id, uid)).fetchone()
    if not row:
        return error('Ruta no encontrada.', 404)
    if request.method == 'DELETE':
        db().execute('DELETE FROM routes WHERE id=? AND user_id=?', (id, uid))
        db().commit()
        return jsonify(ok=True)
    return jsonify(json.loads(row['payload']))
if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=False, threaded=True)
