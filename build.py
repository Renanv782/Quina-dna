"""Monta dist/: index.html (núcleo + dados + interface embutidos), manifest, service worker e ícones."""
import json, pathlib, sys
from PIL import Image, ImageDraw, ImageFont
B = pathlib.Path(__file__).parent; S = B / 'src'; D = B / 'dist'; D.mkdir(exist_ok=True)
dados = json.load(open(sys.argv[1], encoding='utf-8'))
html = (S / 'template.html').read_text(encoding='utf-8')
for marca, conteudo in (('/*CORE*/', (S / 'core.js').read_text(encoding='utf-8')),
                        ('/*DATA*/', 'const QUINA_DADOS = ' + json.dumps(dados, ensure_ascii=False, separators=(',', ':')) + ';'),
                        ('/*UI*/', (S / 'ui.js').read_text(encoding='utf-8'))):
    assert '</script' not in conteudo.lower()
    html = html.replace(marca, conteudo, 1)
(D / 'index.html').write_text(html, encoding='utf-8')
(D / 'manifest.json').write_text(json.dumps({
    "name": "Gerador Quina DNA", "short_name": "Quina DNA", "lang": "pt-BR",
    "description": "Gerador de jogos da Quina por soma exata, DNA histórico e tendências recentes.",
    "start_url": "./index.html", "scope": "./", "display": "standalone", "orientation": "portrait",
    "background_color": "#2b1883", "theme_color": "#2b1883",
    "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
              {"src": "icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]
}, ensure_ascii=False, indent=2), encoding='utf-8')
(D / 'sw.js').write_text("""const CACHE = 'quina-dna-v1';
const ARQS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQS))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // rede primeiro (pega versões novas); sem internet, usa o cache
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((ca) => ca.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html'))));
});
""", encoding='utf-8')
fp = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def icone(tam, mask):
    im = Image.new('RGBA', (tam, tam), (43, 24, 131, 255) if mask else (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    r = tam * (0.34 if mask else 0.47)
    c = tam / 2
    d.ellipse([c - r, c - r, c + r, c + r], fill=(255, 255, 255, 255) if mask else (43, 24, 131, 255))
    try: f = ImageFont.truetype(fp, int(r * 1.05))
    except OSError: f = ImageFont.load_default()
    cor = (43, 24, 131, 255) if mask else (255, 255, 255, 255)
    d.text((c, c + r * 0.03), 'Q', font=f, fill=cor, anchor='mm')
    d.text((c, c + r * 0.62), '5', font=ImageFont.truetype(fp, int(r * 0.32)) if f != ImageFont.load_default() else f, fill=cor, anchor='mm')
    return im
icone(192, False).save(D / 'icon-192.png'); icone(512, False).save(D / 'icon-512.png'); icone(512, True).save(D / 'icon-maskable-512.png')
print('ok', (D / 'index.html').stat().st_size)
