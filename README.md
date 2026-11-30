# Gerador Quina DNA

Aplicativo web instalável (PWA) para Android e desktop. A versão publicada fica na raiz do repositório para facilitar o deploy pelo GitHub Pages.

## Publicar no GitHub Pages

1. Crie um repositório chamado `quina-dna` na sua conta GitHub.
2. Envie **todo o conteúdo desta pasta** para a raiz do repositório (incluindo `index.html`, `manifest.json`, `sw.js`, os ícones, `src/`, `check/`, `build.py` e `.nojekyll`).
3. Abra **Settings → Pages**.
4. Em **Build and deployment**, escolha **Deploy from a branch**, branch `main` e pasta `/(root)`, depois salve.
5. Aguarde a publicação. O endereço será `https://SEU-USUARIO.github.io/quina-dna/`.
6. Abra o endereço em uma janela anônima ou no celular para conferir se o site carrega por HTTPS.

## Gerar APK com PWABuilder

1. Acesse https://www.pwabuilder.com/ e informe a URL publicada no GitHub Pages.
2. Execute a análise do PWA e confira os avisos.
3. Escolha **Package for Stores → Android** (a nomenclatura pode variar).
4. Gere o pacote Android e baixe o arquivo fornecido.
5. Para instalação direta, procure o APK no pacote; para publicação na Play Store, normalmente será necessário o AAB.
6. Guarde com segurança o arquivo de assinatura/keystore e as credenciais geradas. Sem eles, atualizar o mesmo aplicativo pode exigir recuperar a chave original ou publicar como outro app.

## Atualização do aplicativo

O site hospedado no GitHub Pages é a fonte do conteúdo. Ao publicar uma nova versão, atualize os arquivos na branch `main`. O service worker utiliza cache e tenta primeiro a rede; pode ser necessário fechar e reabrir o app para receber a atualização.

## Código-fonte e reconstrução

- `src/core.js`: núcleo de regras e cálculos.
- `src/ui.js`: interface e eventos.
- `src/template.html`: modelo usado na montagem.
- `build.py`: incorpora núcleo, dados e interface no `index.html` de distribuição e gera manifest, service worker e ícones.
- `check/`: scripts e cenários de verificação.

A reconstrução com `build.py` requer Python e Pillow (`python -m pip install pillow`) e um JSON de resultados da Quina no formato esperado pelo projeto.

## Observação

As pontuações e padrões históricos são ferramentas descritivas; não representam previsão garantida nem alteram as probabilidades matemáticas de cada combinação em um sorteio aleatório.
