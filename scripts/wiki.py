#!/usr/bin/env python3
"""Publica en la wiki las páginas de wiki/, el progreso y, si se indica, la entrada de un PR con sus capturas.
Uso: scripts/wiki.py [<número de PR> [captura.jpg ...]]
Entorno: WIKI_URL (def. http://localhost:4200), WIKI_API_TOKEN (def. se lee del contenedor `wiki`)."""
import json, os, pathlib, re, subprocess, sys, urllib.request

root = pathlib.Path(__file__).resolve().parent.parent
url = os.environ.get('WIKI_URL', 'http://localhost:4200'); slug = 'rol-campaing-maker'
token = os.environ.get('WIKI_API_TOKEN') or subprocess.run(['docker', 'exec', 'wiki', 'cat', '/data/api-token'], capture_output=True, text=True, check=True).stdout.strip()

def call(method, path, body, kind='application/json'):
    data = body if isinstance(body, bytes) else json.dumps(body).encode()
    r = urllib.request.Request(url + path, data, {'content-type': kind, 'authorization': f'Bearer {token}'}, method=method)
    with urllib.request.urlopen(r, timeout=20) as f: return json.load(f)

call('PUT', f'/api/projects/{slug}', {'name': 'Rol Campaign Maker', 'summary': 'Campañas de rol en vivo: escenarios, fichas, dados 3D y música'})
for name, file in (('explicacion', 'wiki/explicacion.md'), ('tecnica', 'wiki/tecnica.md'), ('progreso', 'docs/progreso.md'), ('decisiones', 'docs/decisiones.md'), ('analisis', 'docs/analisis.md')):
    body = (root / file).read_text()
    call('PUT', f'/api/projects/{slug}/pages/{name}', {'title': re.search(r'^# (.+)$', body, re.M)[1], 'body': body, 'visibility': 'private'})
    print('página', name)
if len(sys.argv) > 1:
    pr = json.loads(subprocess.run(['gh', 'pr', 'view', sys.argv[1], '--json', 'url,title,body'], capture_output=True, text=True, check=True, cwd=root).stdout)
    shots = [call('POST', '/api/uploads', pathlib.Path(f).read_bytes(), 'image/png' if f.endswith('png') else 'image/jpeg')['url'] for f in sys.argv[2:]]
    m = re.search(r'## Resumen para la wiki\s+(.+?)(?=\n## |\Z)', pr['body'], re.S); t = re.search(r'\((T\d+)\)', pr['title'])
    call('POST', '/api/history', {'project': slug, 'task': t[1] if t else '', 'title': pr['title'], 'summary': m[1].strip() if m else pr['title'], 'pr_url': pr['url'], 'screenshots': shots, 'visibility': 'public'})
    print('historial', pr['title'])
