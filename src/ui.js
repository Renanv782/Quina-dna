{
const Q = QuinaCore;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (x, d = 2) => Number(x).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const ni = (x) => Number(x).toLocaleString('pt-BR');
const p2 = Q.pad2;
const STORE = 'quina_gerador_json_v1', STORE_CFG = 'quina_gerador_cfg_v1';
const CAMPOS_CFG = ['soma', 'nHist', 'nRec', 'recMin', 'qtd'];
const CAMPOS_PESOS = ['pesoHist', 'pesoRec', 'hInd', 'hPar', 'hEst', 'rInd', 'rPar', 'rEst'];
const CURTO = { pares: 'Pares', faixa_1: 'F 01–20', faixa_2: 'F 21–40', faixa_3: 'F 41–60', faixa_4: 'F 61–80', consecutivos: 'Consec.', finais: 'Finais' };

let fonteNome = '', val = null, R = null, executado = false, selecionado = 0, timer = null;

const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
};

// ------------------------------------------------------------------ tabela
function tabela(cab, linhas, opt = {}) {
  const num = opt.num || [];
  const th = cab.map((h, i) => `<th class="${num.includes(i) ? 'n' : ''}">${esc(h)}</th>`).join('');
  const tr = linhas.map((l) => '<tr>' + l.map((c, i) => `<td class="${num.includes(i) ? 'n' : ''}">${c}</td>`).join('') + '</tr>').join('');
  return `<div class="${opt.stack ? '' : 'scroll'}"><table class="${opt.stack ? 'stack' : ''}"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}
const balls = (d, sm) => `<span class="balls">${d.map((x) => `<span class="ball${sm ? ' sm' : ''}">${p2(x)}</span>`).join('')}</span>`;

// ------------------------------------------------------------------ dados
function usarDados(raw, nome) {
  if (!Array.isArray(raw)) throw new Error(`A raiz do JSON deve ser uma lista de concursos (encontrado: ${raw === null ? 'null' : typeof raw}).`);
  val = Q.validarRegistros(raw);
  fonteNome = nome;
  renderDados();
  if (executado) calcular();
}

function carregarInicial() {
  const salvo = store.get(STORE);
  if (salvo) {
    try { const o = JSON.parse(salvo); usarDados(JSON.parse(o.texto), o.nome); return; }
    catch (e) { store.del(STORE); }
  }
  usarDados(QUINA_DADOS, 'Histórico embutido');
}

function renderDados() {
  const u = val.validos[val.validos.length - 1];
  $('#datab').innerHTML =
    `<span>Arquivo: <b>${esc(fonteNome)}</b></span><span>Válidos: <b>${ni(val.validos.length)}</b></span>` +
    `<span>Inválidos: <b>${ni(val.invalidos.length)}</b></span><span>Duplicados: <b>${ni(val.duplicatas.length)}</b></span>` +
    `<span>Último: <b>${u ? `${u.concurso} (${esc(u.data)})` : '—'}</b></span>`;
  let h = '';
  if (val.invalidos.length) {
    h += `<div class="msg warn">${val.invalidos.length} registro(s) inválido(s) — não usados nos cálculos.</div>` +
      tabela(['Posição', 'Registro', 'Erros'], val.invalidos.slice(0, 300).map((i) =>
        [String(i.indice), `<code>${esc(JSON.stringify(i.registro)).slice(0, 160)}</code>`, esc(i.erros.join(' | '))]), { stack: true });
  }
  if (val.duplicatas.length) {
    h += `<div class="msg warn">${val.duplicatas.length} concurso(s) duplicado(s).</div>` +
      tabela(['Concurso', 'Posições', 'Tratamento'], val.duplicatas.map((d) =>
        [String(d.concurso), d.indices.join(', '), esc(Q.tratamentoDuplicata(d))]), { stack: true });
  }
  $('#problemas').innerHTML = h;
}

$('#file').addEventListener('change', (ev) => {
  const f = ev.target.files[0];
  if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const raw = JSON.parse(String(rd.result).replace(/^﻿/, ''));
      usarDados(raw, f.name);
      if (!store.set(STORE, JSON.stringify({ nome: f.name, texto: String(rd.result).replace(/^﻿/, '') })))
        mostrarMsgs([], ['Não foi possível salvar o arquivo neste aparelho; ele valerá só nesta sessão.']);
    } catch (e) {
      mostrarMsgs([`Erro no arquivo ${f.name}: ${e.message}`], []);
    }
    ev.target.value = '';
  };
  rd.readAsText(f, 'utf-8');
});
$('#embutido').addEventListener('click', () => { store.del(STORE); usarDados(QUINA_DADOS, 'Histórico embutido'); });

// ------------------------------------------------------------------ config
function preencher(cfg, pesos) {
  for (const k of CAMPOS_CFG) $('#' + k).value = cfg[k];
  for (const k of CAMPOS_PESOS) $('#' + k).value = pesos[k];
  somas();
}
function lerForm() {
  const cfg = Q.cfgPadrao(), pesos = Q.pesosPadrao();
  for (const k of CAMPOS_CFG) cfg[k] = $('#' + k).value === '' ? NaN : Number($('#' + k).value);
  for (const k of CAMPOS_PESOS) pesos[k] = $('#' + k).value === '' ? NaN : Number($('#' + k).value);
  return { cfg, pesos };
}
function somas() {
  const { pesos: p } = lerForm();
  const lin = (id, v, alvo, txt) => {
    const ok = Math.abs(v - alvo) < 1e-9;
    $(id).className = 'sum ' + (ok ? 'ok' : 'bad');
    $(id).textContent = `${txt}: ${nf(v, 0)} de ${nf(alvo, 0)} ${ok ? '✓' : '✗'}`;
  };
  lin('#sumG', p.pesoHist + p.pesoRec, 100, 'Total');
  lin('#sumH', p.hInd + p.hPar + p.hEst, p.pesoHist, 'Soma');
  lin('#sumR', p.rInd + p.rPar + p.rEst, p.pesoRec, 'Soma');
}
$('#form').addEventListener('input', () => {
  somas();
  if (executado) { clearTimeout(timer); timer = setTimeout(calcular, 450); }
});
$('#form').addEventListener('submit', (e) => { e.preventDefault(); executado = true; calcular(); abrir('jogos'); });
$('#reset').addEventListener('click', () => { preencher(Q.cfgPadrao(), Q.pesosPadrao()); if (executado) calcular(); });

// ------------------------------------------------------------------ abas
function abrir(t) {
  for (const b of document.querySelectorAll('#tabs button')) b.setAttribute('aria-selected', String(b.dataset.tab === t));
  for (const s of document.querySelectorAll('main section')) s.hidden = s.id !== 'tab-' + t;
  window.scrollTo({ top: 0 });
}
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) abrir(b.dataset.tab); });

// ------------------------------------------------------------------ cálculo
function mostrarMsgs(erros, avisos) {
  $('#msgs').innerHTML = erros.map((m) => `<div class="msg err">${esc(m)}</div>`).join('') +
    (avisos.length ? `<details ${avisos.length < 3 ? 'open' : ''}><summary>${avisos.length} aviso(s)</summary>${avisos.map((m) => `<div class="msg warn">${esc(m)}</div>`).join('')}</details>` : '');
}

function calcular() {
  $('#busy').style.display = 'block';
  setTimeout(() => {
    try {
      const { cfg, pesos } = lerForm();
      store.set(STORE_CFG, JSON.stringify({ cfg, pesos }));
      R = Q.executar(val.validos, cfg, pesos);
      selecionado = 0;
      mostrarMsgs(R.erros, R.avisos);
      renderTudo();
    } catch (e) {
      mostrarMsgs(['Erro interno: ' + e.message], []);
    } finally {
      $('#busy').style.display = 'none';
    }
  }, 30);
}

function semResultado(msg) {
  for (const t of ['jogos', 'exp', 'dna', 'rec']) $('#tab-' + t).innerHTML = `<div class="msg info">${esc(msg)}</div>`;
}

function renderTudo() {
  renderRelatorio();
  if (R.erros.length) { semResultado('Corrija os erros indicados acima para gerar a análise.'); return; }
  renderJogos(); renderExplicacao(); renderDNA(); renderRecentes();
}

// ------------------------------------------------------------------ jogos
function textoAtendidos(g) {
  return g.atendidos.length ? g.atendidos.map((a) => `${CURTO[a.c]}=${a.v} ✓`).join('; ') : 'Nenhum filtro ativo';
}
function renderJogos() {
  const kp = `<div class="kpis"><div class="kpi"><span>Combinações com soma ${R.cfg.soma}</span><b>${ni(R.total)}</b></div>` +
    `<div class="kpi"><span>Eliminadas pelos filtros</span><b>${ni(R.total - R.aprovadas)}</b></div>` +
    `<div class="kpi"><span>Aprovadas</span><b>${ni(R.aprovadas)}</b></div></div>`;
  const et = R.etapas.length ? `<details><summary>Eliminação por etapa de filtro</summary>${tabela(
    ['Filtro', 'Permitidos', 'Antes', 'Depois', 'Eliminadas', 'Sozinho eliminaria'],
    R.etapas.map((e) => [esc(e.nome), e.permitidos.join(', '), ni(e.antes), ni(e.depois), ni(e.eliminadas), ni(e.isoladamente)]),
    { num: [2, 3, 4, 5] })}</details>` : '';
  const motivo = Q.motivoSemJogos(R);
  let lista = '';
  if (motivo) lista = `<div class="msg err">${esc(motivo)}</div>`;
  else {
    lista = '<div class="jogos">' + R.ranking.map((g, i) => `
      <button class="jogo" data-i="${i}" type="button" aria-label="Explicar jogo ${g.jogo}">
        <span class="pos">${g.jogo}º</span>${balls(g.dezenas)}
        <span class="score"><b>${nf(g.pFinal)}</b><small>hist ${nf(g.pHist)} · rec ${nf(g.pRec)} · soma ${g.soma}</small></span>
        <span class="chips">${g.atendidos.map((a) => `<span class="chip">${CURTO[a.c]} ${a.v} ✓</span>`).join('') || '<span class="chip">Nenhum filtro ativo</span>'}</span>
      </button>`).join('') + '</div>' +
      `<div class="row" style="margin-top:14px"><button class="btn sec" type="button" data-exp="csv">Baixar jogos (CSV)</button><button class="btn sec" type="button" data-copy="jogos">Copiar jogos</button></div>`;
  }
  $('#tab-jogos').innerHTML = `<h2>Jogos classificados</h2><p class="muted">Toque num jogo para ver por que ele recebeu essa pontuação.</p>${kp}${et}${lista}<div id="copiaJogos"></div>`;
}
$('#tab-jogos').addEventListener('click', (e) => {
  const j = e.target.closest('.jogo');
  if (j) { selecionado = +j.dataset.i; renderExplicacao(); abrir('exp'); return; }
  const b = e.target.closest('button[data-exp]');
  if (b) baixar('jogos_quina.csv', csvJogos(), 'text/csv');
  const c = e.target.closest('button[data-copy]');
  if (c) copiar(txtJogos(), '#copiaJogos');
});

// ------------------------------------------------------------------ explicação
function renderExplicacao() {
  const el = $('#tab-exp');
  if (!R.ranking.length) { el.innerHTML = '<div class="msg info">Nenhum jogo gerado para explicar.</div>'; return; }
  const g = R.ranking[selecionado] || R.ranking[0];
  const ex = Q.explicar(R, g.dezenas);
  const p = R.pesos;
  const dif = ex.pHist - ex.pRec;
  el.innerHTML = `
    <h2>Explicação do ranking</h2>
    <label>Jogo<select id="selJogo">${R.ranking.map((x, i) => `<option value="${i}" ${i === selecionado ? 'selected' : ''}>${x.jogo}º — ${Q.fmtDez(x.dezenas)}</option>`).join('')}</select></label>
    <div style="margin:14px 0">${balls(ex.dezenas)}</div>
    <div class="kpis"><div class="kpi"><span>Pontuação histórica</span><b>${nf(ex.pHist)}</b></div>
      <div class="kpi"><span>Pontuação recente</span><b>${nf(ex.pRec)}</b></div>
      <div class="kpi"><span>Pontuação final</span><b>${nf(ex.pFinal)}</b></div></div>
    <p class="muted">Final = ${nf(ex.pHist)} × ${nf(p.pesoHist / 100)} + ${nf(ex.pRec)} × ${nf(p.pesoRec / 100)} = ${nf(ex.pFinal)}. Mais aderente à <b>${dif > 0 ? 'base histórica' : 'base recente'}</b> (diferença de ${nf(Math.abs(dif))} pontos).</p>
    <h3>Contribuição de cada componente</h3>
    ${tabela(['Base', 'Componente', 'Peso', 'Valor (0–100)', 'Pontos na final', 'Máximo'],
      ex.contrib.map((c) => [c.base, c.comp, nf(c.peso, 0), nf(c.valor), nf(c.contrib), nf(c.max)]), { num: [2, 3, 4, 5] })}
    <div class="grid g2"><div>
      <h3>Frequência de cada dezena</h3>
      ${tabela(['Dezena', 'Freq. hist.', 'Pont. hist.', 'Freq. rec.', 'Pont. rec.', 'No último'],
        ex.dezTab.map((d) => [p2(d.dezena), String(d.fh), nf(d.ph), String(d.fr), nf(d.pr), d.noUltimo ? 'Sim' : 'Não']), { num: [1, 2, 3, 4] })}
    </div><div>
      <h3>Pontuação dos dez pares</h3>
      ${tabela(['Par', 'Freq. hist.', 'Pont. hist.', 'Freq. rec.', 'Pont. rec.'],
        ex.parTab.map((d) => [`${p2(d.a)}-${p2(d.b)}`, String(d.fh), nf(d.ph), String(d.fr), nf(d.pr)]), { num: [1, 2, 3, 4] })}
    </div></div>
    <h3>Compatibilidade estrutural — total hist. ${nf(ex.estH)} · total rec. ${nf(ex.estR)}</h3>
    ${tabela(['Característica', 'Valor do jogo', 'Pont. hist.', 'Pont. rec.'],
      ex.estTab.map((e) => [esc(e.nome), esc(e.valor), e.h === null ? '—' : nf(e.h), nf(e.r)]), { stack: true })}
    <h3>Padrões obrigatórios</h3>
    ${tabela(['Característica', 'Valor', 'Permitidos', 'Atendido'],
      ex.filtTab.map((f) => [esc(f.nome), String(f.valor), esc(f.permitidos), f.atendido]), { stack: true })}`;
  $('#selJogo').addEventListener('change', (e) => { selecionado = +e.target.value; renderExplicacao(); });
}

// ------------------------------------------------------------------ DNA e recentes
function distTabela(perfil, c, rotulo) {
  const d = perfil.dist[c];
  const vs = Object.keys(d).map(Number).sort((a, b) => a - b);
  return tabela([rotulo, 'Concursos', '%'], vs.map((v) => [String(v), String(d[v]), nf(d[v] / perfil.n * 100)]), { num: [0, 1, 2] });
}
function faixasTabela(perfil) {
  const l = [];
  for (let i = 1; i <= 4; i++) {
    const d = perfil.dist['faixa_' + i];
    for (const v of Object.keys(d).map(Number).sort((a, b) => a - b)) l.push([Q.NOMES['faixa_' + i].replace('Dezenas na faixa ', ''), String(v), String(d[v])]);
  }
  return tabela(['Faixa', 'Dezenas na faixa', 'Concursos'], l, { num: [1, 2] });
}
function intervTabela(perfil) {
  const tot = [1, 2, 3, 4].map((i) => perfil.feats.reduce((a, f) => a + f['interv_cat_' + i], 0));
  const s = tot.reduce((a, b) => a + b, 0);
  return tabela(['Categoria', 'Intervalos', '%'], Q.CATEGORIAS_INTERVALO.map((c, i) => [c, String(tot[i]), nf(s ? tot[i] / s * 100 : 0)]), { num: [1, 2] });
}
function estrutura(perfil) {
  return `<div class="grid g2"><div>
      <h3>Paridade (quantidade de pares)</h3>${distTabela(perfil, 'pares', 'Pares')}
      <h3>Pares consecutivos</h3>${distTabela(perfil, 'consecutivos', 'Consecutivos')}
      <h3>Pares com o mesmo final</h3>${distTabela(perfil, 'finais', 'Pares')}
    </div><div>
      <h3>Distribuição por faixas</h3>${faixasTabela(perfil)}
      <h3>Intervalos entre dezenas ordenadas</h3>${intervTabela(perfil)}
    </div></div>`;
}
function concursosTabela(cs) {
  return tabela(['Concurso', 'Data', 'Dezenas', 'Soma', 'Intervalos'],
    cs.map((c) => [String(c.concurso), esc(c.data), balls(c.dezenas, true), String(Q.soma(c.dezenas)), Q.intervalos(c.dezenas).join(', ')]), { num: [0, 3] });
}
function freqLista(perfil, todas) {
  const l = [];
  for (let d = perfil.menor; d <= perfil.maior; d++) l.push([d, perfil.freq[d]]);
  l.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  return (todas ? l : l.filter((x) => x[1] > 0)).map(([d, f]) => ({ d, f, rank: 1 + l.filter((x) => x[1] > f).length }));
}
function paresTabela(perfil, lim) {
  const ps = Q.paresOrdenados(perfil);
  return tabela(['Par', 'Concursos'], (lim ? ps.slice(0, lim) : ps).map(([a, b, v]) => [`${p2(a)} - ${p2(b)}`, String(v)]), { num: [1] });
}

function renderDNA() {
  const h = R.hist, ph = R.ph, cfg = R.cfg;
  const fl = freqLista(ph, false);
  $('#tab-dna').innerHTML = `
    <h2>DNA histórico — soma ${cfg.soma}</h2>
    <p class="muted">Os ${h.selecionados.length} concursos mais recentes com soma ${cfg.soma} (de ${h.encontrados.length} encontrados no histórico).</p>
    ${concursosTabela(h.selecionados)}
    <h3>Padrões recorrentes e filtros obrigatórios</h3>
    <p class="muted">Recorrente = aparece em pelo menos ${cfg.recMin} dos ${ph.n} concursos. Filtros aplicados antes da pontuação e nunca relaxados.</p>
    ${tabela(['Característica', 'Ocorrências por valor', 'Permitidos', 'Filtro'],
      Object.values(R.padroes).map((p) => [esc(p.nome), p.contagens.map(([v, q]) => `${v}: ${q}`).join(', '),
        p.permitidos.join(', ') || '—', p.ativo ? 'Aplicado' : 'Não aplicado (sem padrão recorrente)']), { stack: true })}
    <div class="grid g2"><div>
      <h3>Frequência das dezenas</h3>
      ${tabela(['Pos.', 'Dezena', 'Aparições', 'Pontuação'], fl.map((x) => [String(x.rank), p2(x.d), String(x.f), nf(x.f / ph.maxF * 100)]), { num: [0, 2, 3] })}
    </div><div>
      <h3>Frequência dos pares</h3>
      <details><summary>${Q.paresOrdenados(ph).length} pares observados</summary>${paresTabela(ph)}</details>
    </div></div>
    ${estrutura(ph)}`;
}

function renderRecentes() {
  const rc = R.recentes, pr = R.pr, cfg = R.cfg;
  const esp = pr.n * cfg.k / (cfg.maior - cfg.menor + 1);
  const fl = freqLista(pr, true);
  const max = pr.maxF || 1;
  const rp = R.rep;
  const dist = Object.keys(rp.dist).map(Number).sort((a, b) => a - b);
  $('#tab-rec').innerHTML = `
    <h2>Tendências recentes: ${rc[0].concurso} a ${rc[rc.length - 1].concurso}</h2>
    <details><summary>${rc.length} concursos analisados</summary>${concursosTabela(rc)}</details>
    <h3>Frequência e ranking das ${cfg.maior - cfg.menor + 1} dezenas</h3>
    <p class="muted">Esperado = ${pr.n} × ${cfg.k} ÷ ${cfg.maior - cfg.menor + 1} = ${nf(esp, 3)} aparições. Ranking com empates na mesma posição.</p>
    ${tabela(['Pos.', 'Dez.', 'Vezes', '%', '', 'Vs. esperado'], fl.map((x) => [String(x.rank), p2(x.d), String(x.f), nf(x.f / pr.n * 100),
      `<div class="bar" style="width:${Math.round(x.f / max * 56)}px"></div>`,
      x.f > esp ? 'Acima' : x.f < esp ? 'Abaixo' : 'Igual']), { num: [0, 2, 3] })}
    <h3>Pares mais frequentes</h3>
    <details><summary>Ver os 40 primeiros</summary>${paresTabela(pr, 40)}</details>
    ${estrutura(pr)}
    <h3>Repetições entre concursos consecutivos</h3>
    ${tabela(['Dezenas repetidas', 'Transições', '%'], dist.map((v) => [String(v), String(rp.dist[v]), nf(rp.dist[v] / rp.nTrans * 100)]), { num: [0, 1, 2] })}
    ${rp.ultimo ? `<p class="muted">Os candidatos são comparados com o último concurso (${rp.ultimo.concurso}: ${Q.fmtDez(rp.ultimo.dezenas)}).</p>` : ''}
    <details><summary>${rp.nTrans} transições</summary>${tabela(['De', 'Para', 'Repetidas', 'Dezenas'],
      rp.transicoes.map((t) => [String(t.de), String(t.para), String(t.repetidas), t.dezenas.length ? Q.fmtDez(t.dezenas) : '—']), { num: [0, 1, 2] })}</details>`;
}

// ------------------------------------------------------------------ relatório e exportação
function itensRelatorio() {
  const u = val.validos[val.validos.length - 1], c = R.cfg, p = R.pesos;
  const it = [
    ['Arquivo utilizado', fonteNome], ['Registros no arquivo', ni(val.total)], ['Registros válidos utilizados', ni(val.validos.length)],
    ['Registros inválidos', ni(val.invalidos.length)], ['Concursos duplicados', ni(val.duplicatas.length)],
    ['Último concurso', u ? `${u.concurso} (${u.data})` : '—'], ['Soma pesquisada', String(c.soma)],
  ];
  if (R.hist) it.push(['Concursos históricos encontrados com a soma', String(R.hist.encontrados.length)],
    ['Concursos históricos selecionados', R.hist.selecionados.map((x) => x.concurso).join(', ') || '—']);
  if (R.recentes.length) it.push(['Concursos recentes selecionados', `${R.recentes[0].concurso} a ${R.recentes[R.recentes.length - 1].concurso} (${R.recentes.length} concursos)`]);
  it.push(['Recorrência mínima', String(c.recMin)]);
  for (const pd of Object.values(R.padroes)) it.push([`Padrão — ${pd.nome}`, pd.ativo ? `permitidos [${pd.permitidos.join(', ')}]` : 'sem padrão recorrente (sem filtro)']);
  it.push(['Pesos gerais', `histórico ${p.pesoHist}% / recente ${p.pesoRec}%`],
    ['Pesos internos históricos', `individual ${p.hInd} / pares ${p.hPar} / estrutural ${p.hEst}`],
    ['Pesos internos recentes', `individual ${p.rInd} / pares ${p.rPar} / estrutural ${p.rEst}`],
    ['Combinações avaliadas (soma exata)', ni(R.total)], ['Combinações eliminadas pelos filtros', ni(R.total - R.aprovadas)],
    ['Combinações aprovadas', ni(R.aprovadas)], ['Jogos exibidos', String(R.ranking.length)]);
  for (const e of R.etapas) it.push([`Filtro — ${e.nome}`, `${ni(e.antes)} → ${ni(e.depois)} (${ni(e.eliminadas)} eliminadas)`]);
  return it;
}
function txtJogos() {
  return R.ranking.map((g) => `${String(g.jogo).padStart(3)}. ${Q.fmtDez(g.dezenas)} | soma ${g.soma} | hist ${nf(g.pHist)} | rec ${nf(g.pRec)} | final ${nf(g.pFinal)}`).join('\n');
}
function relatorioTxt() {
  const l = ['RELATÓRIO TÉCNICO — GERADOR DA QUINA (DNA HISTÓRICO + TENDÊNCIAS RECENTES)',
    `Gerado em: ${new Date().toLocaleString('pt-BR')}`, '='.repeat(72), ...itensRelatorio().map(([k, v]) => `${k}: ${v}`)];
  if (R.erros.length) l.push('', 'ERROS:', ...R.erros.map((e) => '- ' + e));
  if (R.avisos.length) l.push('', 'AVISOS:', ...R.avisos.map((e) => '- ' + e));
  const m = Q.motivoSemJogos(R); if (m) l.push('', m);
  if (val.invalidos.length) l.push('', 'REGISTROS INVÁLIDOS:', ...val.invalidos.map((i) => `- posição ${i.indice}: ${i.erros.join('; ')}`));
  if (val.duplicatas.length) l.push('', 'CONCURSOS DUPLICADOS:', ...val.duplicatas.map((d) => `- concurso ${d.concurso} (posições ${d.indices.join(', ')}): ${Q.tratamentoDuplicata(d)}`));
  if (R.ranking.length) l.push('', 'JOGOS GERADOS:', txtJogos());
  l.push('', 'Aviso: a Quina é um sorteio aleatório. Este método organiza padrões do histórico,', 'mas NÃO aumenta matematicamente a probabilidade de acerto.');
  return l.join('\n');
}
const csvCel = (v) => /[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
function csvJogos() {
  const cab = ['Jogo', 'Dezenas', 'D1', 'D2', 'D3', 'D4', 'D5', 'Soma', 'Pont. histórica', 'Pont. recente', 'Pont. final', 'Padrões obrigatórios atendidos'];
  const l = R.ranking.map((g) => [g.jogo, Q.fmtDez(g.dezenas), ...g.dezenas, g.soma, nf(g.pHist), nf(g.pRec), nf(g.pFinal), textoAtendidos(g)]);
  return '﻿' + [cab, ...l].map((r) => r.map(csvCel).join(';')).join('\n');
}
function csvRelatorio() { return '﻿' + [['Item', 'Valor'], ...itensRelatorio()].map((r) => r.map(csvCel).join(';')).join('\n'); }

function baixar(nome, texto, tipo) {
  try {
    const url = URL.createObjectURL(new Blob([texto], { type: tipo + ';charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch (e) { /* ambiente sem downloads: use Copiar */ }
}
function copiar(texto, alvo) {
  const fallback = () => { $(alvo).innerHTML = `<p class="muted">Copie manualmente:</p><textarea readonly>${esc(texto)}</textarea>`; };
  try { navigator.clipboard.writeText(texto).then(() => { $(alvo).innerHTML = '<p class="muted">Copiado ✓</p>'; }, fallback); }
  catch (e) { fallback(); }
}

function renderRelatorio() {
  if (!R) return;
  $('#tab-rel').innerHTML = `<h2>Relatório técnico</h2>
    ${tabela(['Item', 'Valor'], itensRelatorio().map(([k, v]) => [esc(k), esc(v)]), { stack: true })}
    <div class="row"><button class="btn sec" type="button" data-r="txt">Baixar TXT</button><button class="btn sec" type="button" data-r="csv">Baixar CSV</button>
    <button class="btn sec" type="button" data-r="copy">Copiar relatório</button></div><div id="copiaRel"></div>
    <p class="muted">Se o download não começar (alguns visualizadores bloqueiam), use Copiar.</p>`;
}
$('#tab-rel').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-r]'); if (!b) return;
  if (b.dataset.r === 'txt') baixar('relatorio_quina.txt', relatorioTxt(), 'text/plain');
  if (b.dataset.r === 'csv') baixar('relatorio_quina.csv', csvRelatorio(), 'text/csv');
  if (b.dataset.r === 'copy') copiar(relatorioTxt(), '#copiaRel');
});

// ------------------------------------------------------------------ início
let cfg0 = Q.cfgPadrao(), pesos0 = Q.pesosPadrao();
try { const s = JSON.parse(store.get(STORE_CFG) || 'null'); if (s) { Object.assign(cfg0, s.cfg); Object.assign(pesos0, s.pesos); } } catch (e) {}
preencher(cfg0, pesos0);
semResultado('Ajuste os parâmetros na aba Configurar e toque em “Executar análise e gerar jogos”.');
$('#tab-rel').innerHTML = '<div class="msg info">O relatório aparece depois da primeira execução.</div>';
try { carregarInicial(); } catch (e) { mostrarMsgs(['Erro ao carregar o histórico: ' + e.message], []); }
try { if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
}
