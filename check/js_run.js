const Q = require('../src/core.js'); const fs = require('fs');
const raw = JSON.parse(fs.readFileSync('/home/claude/gerador_quina/quina_resultados(2).json', 'utf8'));
const v = Q.validarRegistros(raw);
const out = [];
for (const c of JSON.parse(fs.readFileSync('cenarios.json'))) {
  const t = Date.now();
  const R = Q.executar(v.validos, { ...Q.cfgPadrao(), ...c.cfg }, { ...Q.pesosPadrao(), ...c.pesos });
  const ms = Date.now() - t;
  out.push({ erros: R.erros.length, hist: R.hist ? R.hist.selecionados.map((x) => x.concurso) : [],
    padroes: Object.fromEntries(Object.entries(R.padroes).map(([k, p]) => [k, p.permitidos])),
    total: R.total, aprovadas: R.aprovadas, etapas: R.etapas.map((e) => [e.caracteristica, e.antes, e.depois, e.isoladamente]),
    jogos: R.ranking.map((g) => [g.dezenas, g.pFinal]), ms });
  // explicação reproduz ranking
  for (const g of R.ranking) { const ex = Q.explicar(R, g.dezenas); if (Math.abs(ex.pFinal - g.pFinal) > 1e-9) throw 'explica'; 
    const sc = ex.contrib.reduce((a, b) => a + b.contrib, 0); if (Math.abs(sc - g.pFinal) > 1e-9) throw 'contrib'; }
}
console.log('validos', v.validos.length, 'invalidos', v.invalidos.length, 'contagem DP', Q.contarCombinacoes(200));
fs.writeFileSync('js.json', JSON.stringify(out));
