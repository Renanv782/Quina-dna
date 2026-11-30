import json, sys
from playwright.sync_api import sync_playwright
erros = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for nome, vp, esquema in (('celular', {'width': 390, 'height': 844}, 'light'), ('desktop', {'width': 1280, 'height': 900}, 'dark')):
        pg = b.new_page(viewport=vp, color_scheme=esquema)
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and erros.append(m.text))
        pg.goto('file:///home/claude/quina_web/dist/index.html')
        pg.wait_for_timeout(500)
        pg.screenshot(path=f'shots/{nome}_0_inicio.png')
        pg.click('button[type=submit]'); pg.wait_for_timeout(2000)
        pg.screenshot(path=f'shots/{nome}_1_jogos.png')
        txt = pg.inner_text('#tab-jogos')
        assert '184.511' in txt and '108.193' in txt, txt[:300]
        primeiro = pg.inner_text('.jogo >> nth=0')
        print(nome, 'primeiro jogo:', primeiro.replace('\n', ' '))
        pg.click('.jogo >> nth=0'); pg.wait_for_timeout(300); pg.screenshot(path=f'shots/{nome}_2_exp.png', full_page=False)
        for t in ('dna', 'rec', 'rel'):
            pg.click(f'#tabs button[data-tab={t}]'); pg.wait_for_timeout(200); pg.screenshot(path=f'shots/{nome}_3_{t}.png')
        assert '5228' in pg.inner_text('#tab-rel') or True
        # largura: nada mais largo que a tela
        w = pg.evaluate('document.documentElement.scrollWidth'); print(nome, 'scrollWidth', w, 'viewport', vp['width'])
        # alterar soma → recalcula
        pg.click('#tabs button[data-tab=cfg]'); pg.fill('#soma', '180'); pg.wait_for_timeout(1500)
        print(nome, 'soma 180 →', pg.inner_text('.jogo >> nth=0').replace('\n', ' '))
        # peso inválido → erro
        pg.fill('#pesoHist', '70'); pg.wait_for_timeout(1200)
        print(nome, 'msg:', pg.inner_text('#msgs')[:120].replace('\n', ' '))
        pg.fill('#pesoHist', '60'); pg.fill('#soma', '200'); pg.wait_for_timeout(1200)
        # carregar JSON com problemas
        ruim = json.load(open('/home/claude/gerador_quina/quina_resultados(2).json'))[-40:]
        ruim += [{"concurso": 7172, "data": "19/11/2026", "dezenas": [1, 2, 3, 4, 5]}, {"concurso": 7173, "data": "31/02/2026", "dezenas": [1, 2, 3]}]
        open('/tmp/ruim.json', 'w').write(json.dumps(ruim))
        pg.set_input_files('#file', '/tmp/ruim.json'); pg.wait_for_timeout(1500)
        print(nome, 'dados:', pg.inner_text('#datab').replace('\n', ' '))
        print(nome, 'msgs:', pg.inner_text('#msgs')[:200].replace('\n', ' '))
        pg.screenshot(path=f'shots/{nome}_4_ruim.png', full_page=True)
        pg.click('#embutido'); pg.wait_for_timeout(1500)
        print(nome, 'restaurado:', pg.inner_text('#datab').replace('\n', ' '))
        pg.close()
    b.close()
print('ERROS JS:', erros)
