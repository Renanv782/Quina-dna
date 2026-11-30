/* Núcleo matemático do Gerador da Quina (porte fiel da versão Python).
 * Sem dependências. Funciona no navegador e no Node (para testes). */
const QuinaCore = (() => {
  'use strict';

  const CARAC_FILTRO = ['pares', 'faixa_1', 'faixa_2', 'faixa_3', 'faixa_4', 'consecutivos', 'finais'];
  const CARAC_INTERV = ['interv_cat_1', 'interv_cat_2', 'interv_cat_3', 'interv_cat_4'];
  const TODAS_CARAC = [...CARAC_FILTRO, ...CARAC_INTERV];
  const CATEGORIAS_INTERVALO = ['1–5', '6–10', '11–20', '21+'];
  const NOMES = {
    pares: 'Quantidade de dezenas pares',
    faixa_1: 'Dezenas na faixa 01–20',
    faixa_2: 'Dezenas na faixa 21–40',
    faixa_3: 'Dezenas na faixa 41–60',
    faixa_4: 'Dezenas na faixa 61–80',
    consecutivos: 'Pares de dezenas consecutivas',
    finais: 'Pares com o mesmo algarismo final',
    interv_cat_1: 'Intervalos de 1 a 5',
    interv_cat_2: 'Intervalos de 6 a 10',
    interv_cat_3: 'Intervalos de 11 a 20',
    interv_cat_4: 'Intervalos de 21 ou mais',
    repeticao: 'Dezenas repetidas do último concurso',
  };
  const ESTRUTURAIS = ['paridade', 'faixas', 'consecutivos', 'finais', 'intervalos'];
  const NOMES_EST = {
    paridade: 'Paridade', faixas: 'Distribuição por faixas', consecutivos: 'Pares consecutivos',
    finais: 'Finais repetidos', intervalos: 'Categorias de intervalos', repeticao: 'Repetição do último concurso',
  };

  // ---------------------------------------------------------------- config
  const cfgPadrao = () => ({ soma: 200, nHist: 10, nRec: 30, recMin: 2, qtd: 10, k: 5, menor: 1, maior: 80 });
  const pesosPadrao = () => ({ pesoHist: 60, pesoRec: 40, hInd: 25, hPar: 15, hEst: 20, rInd: 20, rPar: 10, rEst: 10 });

  const somaMin = (c) => { let s = 0; for (let i = 0; i < c.k; i++) s += c.menor + i; return s; };
  const somaMax = (c) => { let s = 0; for (let i = 0; i < c.k; i++) s += c.maior - i; return s; };

  function validarCfg(c) {
    const e = [];
    const ints = ['soma', 'nHist', 'nRec', 'recMin', 'qtd', 'k', 'menor', 'maior'];
    for (const f of ints) if (!Number.isInteger(c[f])) e.push(`Parâmetro "${f}" deve ser inteiro.`);
    if (e.length) return e;
    if (c.k < 2) e.push('A quantidade de dezenas por jogo deve ser pelo menos 2.');
    if (c.maior - c.menor + 1 < c.k) e.push('O intervalo de dezenas é menor que a quantidade de dezenas por jogo.');
    if (c.menor < 1) e.push('A menor dezena deve ser pelo menos 1.');
    if (!e.length && !(somaMin(c) <= c.soma && c.soma <= somaMax(c)))
      e.push(`A soma ${c.soma} é impossível: o intervalo válido é ${somaMin(c)} a ${somaMax(c)}.`);
    if (c.nHist < 1) e.push('A quantidade de concursos históricos deve ser pelo menos 1.');
    if (c.nRec < 1) e.push('A quantidade de concursos recentes deve ser pelo menos 1.');
    if (c.recMin < 1) e.push('A recorrência mínima deve ser pelo menos 1.');
    if (c.qtd < 1) e.push('A quantidade de jogos deve ser pelo menos 1.');
    return e;
  }

  const fmtN = (x) => (Math.round(x * 1e6) / 1e6).toString().replace('.', ',');

  function validarPesos(p) {
    const e = [];
    const todos = [p.pesoHist, p.pesoRec, p.hInd, p.hPar, p.hEst, p.rInd, p.rPar, p.rEst];
    if (todos.some((x) => typeof x !== 'number' || !Number.isFinite(x))) return ['Todos os pesos devem ser números.'];
    if (todos.some((x) => x < 0)) e.push('Nenhum peso pode ser negativo.');
    if (Math.abs(p.pesoHist + p.pesoRec - 100) > 1e-9)
      e.push(`Os pesos histórico (${fmtN(p.pesoHist)}%) e recente (${fmtN(p.pesoRec)}%) devem totalizar exatamente 100%.`);
    const sh = p.hInd + p.hPar + p.hEst;
    if (Math.abs(sh - p.pesoHist) > 1e-9) e.push(`Os pesos internos históricos somam ${fmtN(sh)}; devem totalizar ${fmtN(p.pesoHist)}.`);
    const sr = p.rInd + p.rPar + p.rEst;
    if (Math.abs(sr - p.pesoRec) > 1e-9) e.push(`Os pesos internos recentes somam ${fmtN(sr)}; devem totalizar ${fmtN(p.pesoRec)}.`);
    return e;
  }

  // ------------------------------------------------------------ validação
  const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
  const pad2 = (n) => String(n).padStart(2, '0');

  function dataValida(s) {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (!m) return false;
    const d = +m[1], mo = +m[2], y = +m[3];
    if (y < 1) return false;
    const dt = new Date(Date.UTC(2000, mo - 1, d));
    dt.setUTCFullYear(y);
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }

  function validarRegistro(reg, k = 5, menor = 1, maior = 80) {
    if (reg === null || typeof reg !== 'object' || Array.isArray(reg))
      return [`Registro não é um objeto JSON (tipo ${Array.isArray(reg) ? 'lista' : reg === null ? 'null' : typeof reg}).`];
    const e = [];
    for (const c of ['concurso', 'data', 'dezenas']) if (!(c in reg)) e.push(`Campo obrigatório ausente: '${c}'.`);
    if ('concurso' in reg) {
      const c = reg.concurso;
      if (!isInt(c)) e.push(`'concurso' deve ser inteiro (recebido: ${JSON.stringify(c)}).`);
      else if (c <= 0) e.push(`'concurso' deve ser positivo (recebido: ${c}).`);
    }
    if ('data' in reg) {
      const d = reg.data;
      if (typeof d !== 'string') e.push(`'data' deve ser texto dd/mm/aaaa (recebido: ${JSON.stringify(d)}).`);
      else if (!dataValida(d)) e.push(`'data' inválida, esperado dd/mm/aaaa (recebido: '${d}').`);
    }
    if ('dezenas' in reg) {
      const dz = reg.dezenas;
      if (!Array.isArray(dz)) e.push("'dezenas' deve ser uma lista.");
      else {
        if (dz.length !== k) e.push(`'dezenas' deve conter exatamente ${k} valores (contém ${dz.length}).`);
        const naoInt = dz.filter((x) => !isInt(x));
        if (naoInt.length) e.push(`Dezenas não inteiras: ${JSON.stringify(naoInt)}.`);
        else {
          const fora = dz.filter((x) => x < menor || x > maior);
          if (fora.length) e.push(`Dezenas fora do intervalo ${pad2(menor)}–${pad2(maior)}: ${JSON.stringify(fora)}.`);
          if (new Set(dz).size !== dz.length) e.push(`Dezenas repetidas no mesmo concurso: ${JSON.stringify(dz)}.`);
        }
      }
    }
    return e;
  }

  /** Valida, detecta duplicatas e devolve os válidos ordenados por concurso. Não altera `registros`. */
  function validarRegistros(registros, k = 5, menor = 1, maior = 80) {
    const res = { total: registros.length, validos: [], invalidos: [], duplicatas: [] };
    const porConc = new Map();
    const validosIdx = new Map();
    registros.forEach((reg, i) => {
      const erros = validarRegistro(reg, k, menor, maior);
      const temNum = reg && typeof reg === 'object' && !Array.isArray(reg) && isInt(reg.concurso);
      if (temNum) {
        if (!porConc.has(reg.concurso)) porConc.set(reg.concurso, []);
        porConc.get(reg.concurso).push(i);
      }
      if (erros.length) { res.invalidos.push({ indice: i, registro: reg, erros }); return; }
      validosIdx.set(i, { concurso: reg.concurso, data: reg.data, dezenas: [...reg.dezenas].sort((a, b) => a - b) });
    });
    const excl = new Set();
    for (const [num, idxs] of porConc) {
      if (idxs.length < 2) continue;
      const todosValidos = idxs.every((i) => validosIdx.has(i));
      const identicas = todosValidos &&
        new Set(idxs.map((i) => validosIdx.get(i).data + '|' + validosIdx.get(i).dezenas.join(','))).size === 1;
      res.duplicatas.push({ concurso: num, indices: idxs, identicas });
      if (identicas) idxs.slice(1).forEach((i) => excl.add(i));
      else idxs.forEach((i) => excl.add(i));
    }
    for (const [i, c] of validosIdx) if (!excl.has(i)) res.validos.push(c);
    res.validos.sort((a, b) => a.concurso - b.concurso);
    res.duplicatas.sort((a, b) => a.concurso - b.concurso);
    return res;
  }

  const tratamentoDuplicata = (d) => d.identicas
    ? 'Registros idênticos: considerado uma única vez.'
    : 'Registros divergentes: concurso EXCLUÍDO dos cálculos até correção do arquivo.';

  // ------------------------------------------------------- características
  function limitesFaixas(menor = 1, maior = 80) {
    const total = maior - menor + 1, lim = [];
    for (let f = 0; f < 4; f++)
      lim.push([menor + Math.floor((f * total + 3) / 4), menor + Math.floor(((f + 1) * total + 3) / 4) - 1]);
    return lim;
  }
  const categoriaIntervalo = (g) => (g > 5 ? 1 : 0) + (g > 10 ? 1 : 0) + (g > 20 ? 1 : 0);
  const soma = (d) => d.reduce((a, b) => a + b, 0);
  const intervalos = (d) => { const s = [...d].sort((a, b) => a - b); const r = []; for (let i = 0; i < s.length - 1; i++) r.push(s[i + 1] - s[i]); return r; };

  /** Características de um jogo (dezenas em ordem crescente). */
  function caracteristicas(d, lim) {
    const k = d.length;
    const f = { pares: 0, faixa_1: 0, faixa_2: 0, faixa_3: 0, faixa_4: 0, consecutivos: 0, finais: 0,
      interv_cat_1: 0, interv_cat_2: 0, interv_cat_3: 0, interv_cat_4: 0 };
    for (let i = 0; i < k; i++) {
      const x = d[i];
      if (x % 2 === 0) f.pares++;
      for (let b = 0; b < 4; b++) if (x >= lim[b][0] && x <= lim[b][1]) f['faixa_' + (b + 1)]++;
      for (let j = i + 1; j < k; j++) if (x % 10 === d[j] % 10) f.finais++;
      if (i < k - 1) {
        const g = d[i + 1] - x;
        if (g === 1) f.consecutivos++;
        f['interv_cat_' + (categoriaIntervalo(g) + 1)]++;
      }
    }
    return f;
  }

  // ------------------------------------------------------------- amostras
  function selecionarHistoricos(concursos, somaAlvo, n) {
    const encontrados = concursos.filter((c) => soma(c.dezenas) === somaAlvo).sort((a, b) => a.concurso - b.concurso);
    const selecionados = n > 0 ? encontrados.slice(-n) : [];
    return { somaAlvo, solicitados: n, encontrados, selecionados,
      insuficiente: encontrados.length < n, vazia: selecionados.length === 0 };
  }
  function avisoHistorico(a) {
    if (a.vazia) return `Nenhum concurso válido do histórico tem soma ${a.somaAlvo}. Não é possível identificar o DNA histórico para essa soma.`;
    if (a.insuficiente) return `Foram solicitados ${a.solicitados} concursos históricos com soma ${a.somaAlvo}, mas o histórico possui apenas ${a.encontrados.length}. A amostra NÃO foi completada com concursos de outras somas.`;
    return null;
  }
  const selecionarRecentes = (concursos, n) =>
    n > 0 ? [...concursos].sort((a, b) => a.concurso - b.concurso).slice(-n) : [];

  function construirPerfil(concursos, menor = 1, maior = 80) {
    const N = maior + 1;
    const freq = new Int32Array(N), pares = new Int32Array(N * N);
    const lim = limitesFaixas(menor, maior);
    const dist = {}; TODAS_CARAC.forEach((c) => (dist[c] = {}));
    const feats = [];
    for (const c of concursos) {
      const d = c.dezenas;
      for (let i = 0; i < d.length; i++) {
        freq[d[i]]++;
        for (let j = i + 1; j < d.length; j++) { pares[d[i] * N + d[j]]++; pares[d[j] * N + d[i]]++; }
      }
      const f = caracteristicas(d, lim);
      feats.push(f);
      for (const k of TODAS_CARAC) dist[k][f[k]] = (dist[k][f[k]] || 0) + 1;
    }
    let maxF = 0, maxP = 0;
    for (let i = 0; i < N; i++) if (freq[i] > maxF) maxF = freq[i];
    for (let i = 0; i < pares.length; i++) if (pares[i] > maxP) maxP = pares[i];
    return { concursos, n: concursos.length, menor, maior, N, lim, freq, pares, feats, dist, maxF, maxP };
  }

  function paresOrdenados(p) {
    const r = [];
    for (let a = 1; a < p.N; a++) for (let b = a + 1; b < p.N; b++) { const v = p.pares[a * p.N + b]; if (v > 0) r.push([a, b, v]); }
    r.sort((x, y) => y[2] - x[2] || x[0] - y[0] || x[1] - y[1]);
    return r;
  }

  function identificarPadroes(perfil, recMin) {
    const out = {};
    for (const c of CARAC_FILTRO) {
      const cont = Object.entries(perfil.dist[c]).map(([v, q]) => [+v, q]).sort((a, b) => a[0] - b[0]);
      const permitidos = cont.filter(([, q]) => q >= recMin).map(([v]) => v);
      out[c] = { caracteristica: c, nome: NOMES[c], contagens: cont, permitidos, ativo: permitidos.length > 0, recMin };
    }
    return out;
  }

  function analisarRepeticoes(recentes) {
    const trans = [], dist = {};
    for (let i = 0; i < recentes.length - 1; i++) {
      const a = recentes[i], b = recentes[i + 1];
      if (b.concurso !== a.concurso + 1) continue;
      const sa = new Set(a.dezenas);
      const rep = b.dezenas.filter((x) => sa.has(x));
      trans.push({ de: a.concurso, para: b.concurso, repetidas: rep.length, dezenas: rep });
      dist[rep.length] = (dist[rep.length] || 0) + 1;
    }
    return { transicoes: trans, dist, nTrans: trans.length, ultimo: recentes.length ? recentes[recentes.length - 1] : null };
  }

  // ------------------------------------------------------------ enumeração
  /** Todas as combinações de k dezenas distintas com soma exata (DFS com poda), em ordem lexicográfica. */
  function enumerar(somaAlvo, k = 5, menor = 1, maior = 80) {
    const out = [];
    const atual = new Array(k);
    const minSoma = (ini, r) => r * ini + (r * (r - 1)) / 2;
    const maxSoma = (r) => r * maior - (r * (r - 1)) / 2;
    function busca(pos, ini, r, resto) {
      if (r === 1) {
        if (resto >= ini && resto <= maior) { atual[pos] = resto; out.push(...atual); }
        return;
      }
      for (let d = ini; d <= maior; d++) {
        const rest = resto - d;
        if (rest < minSoma(d + 1, r - 1)) break;
        if (rest > maxSoma(r - 1)) continue;
        atual[pos] = d;
        busca(pos + 1, d + 1, r - 1, rest);
      }
    }
    if (k >= 1) busca(0, menor, k, somaAlvo);
    return Int16Array.from(out); // k valores por combinação
  }

  function contarCombinacoes(somaAlvo, k = 5, menor = 1, maior = 80) {
    const dp = Array.from({ length: k + 1 }, () => new Float64Array(somaAlvo + 1));
    dp[0][0] = 1;
    for (let d = menor; d <= maior; d++)
      for (let j = k; j >= 1; j--) for (let s = somaAlvo; s >= d; s--) dp[j][s] += dp[j - 1][s - d];
    return dp[k][somaAlvo];
  }

  const _cacheCand = new Map();
  function prepararCandidatos(somaAlvo, k = 5, menor = 1, maior = 80) {
    const chave = [somaAlvo, k, menor, maior].join('|');
    if (_cacheCand.has(chave)) return _cacheCand.get(chave);
    const comb = enumerar(somaAlvo, k, menor, maior);
    const n = comb.length / k;
    const lim = limitesFaixas(menor, maior);
    const feats = {}; TODAS_CARAC.forEach((c) => (feats[c] = new Int8Array(n)));
    const d = new Array(k);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < k; j++) d[j] = comb[i * k + j];
      const f = caracteristicas(d, lim);
      for (const c of TODAS_CARAC) feats[c][i] = f[c];
    }
    const cand = { comb, n, k, feats };
    if (_cacheCand.size > 6) _cacheCand.clear();
    _cacheCand.set(chave, cand);
    return cand;
  }

  // ------------------------------------------------------------ pontuação
  const pontosValor = (v, dist, denom) => (denom > 0 ? ((dist[v] || 0) / denom) * 100 : 0);

  function pontuacaoIndividual(d, p) {
    if (!p.maxF) return 0;
    let s = 0; for (const x of d) s += p.freq[x] / p.maxF * 100;
    return s / d.length;
  }
  function pontuacaoPares(d, p) {
    if (!p.maxP) return 0;
    let s = 0, n = 0;
    for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) { s += p.pares[d[i] * p.N + d[j]]; n++; }
    return s / n / p.maxP * 100;
  }
  /** Compatibilidade estrutural (mesmas definições da versão Python). */
  function estrutural(f, p, rep) {
    const n = p.n, dd = p.dist;
    const e = {
      paridade: pontosValor(f.pares, dd.pares, n),
      faixas: [1, 2, 3, 4].reduce((a, i) => a + pontosValor(f['faixa_' + i], dd['faixa_' + i], n), 0) / 4,
      consecutivos: pontosValor(f.consecutivos, dd.consecutivos, n),
      finais: pontosValor(f.finais, dd.finais, n),
      intervalos: [1, 2, 3, 4].reduce((a, i) => a + pontosValor(f['interv_cat_' + i], dd['interv_cat_' + i], n), 0) / 4,
    };
    if (rep && rep.nTrans > 0) e.repeticao = pontosValor(rep.valor, rep.dist, rep.nTrans);
    const ks = Object.keys(e);
    e.total = ks.reduce((a, k) => a + e[k], 0) / ks.length;
    return e;
  }
  const mediaPonderada = (vals, ws) => { const t = ws.reduce((a, b) => a + b, 0); return t === 0 ? 0 : vals.reduce((a, v, i) => a + v * ws[i], 0) / t; };

  function repeticoesUltimo(d, ultimoSet) { if (!ultimoSet) return 0; let r = 0; for (const x of d) if (ultimoSet.has(x)) r++; return r; }

  function pontuarJogo(d, f, ctx) {
    const { ph, pr, pesos, rep, ultimoSet } = ctx;
    const fih = pontuacaoIndividual(d, ph), fph = pontuacaoPares(d, ph), eh = estrutural(f, ph, null);
    const pHist = mediaPonderada([fih, fph, eh.total], [pesos.hInd, pesos.hPar, pesos.hEst]);
    const fir = pontuacaoIndividual(d, pr), fpr = pontuacaoPares(d, pr);
    const r = rep && rep.nTrans > 0 && ultimoSet ? { valor: repeticoesUltimo(d, ultimoSet), dist: rep.dist, nTrans: rep.nTrans } : null;
    const er = estrutural(f, pr, r);
    const pRec = mediaPonderada([fir, fpr, er.total], [pesos.rInd, pesos.rPar, pesos.rEst]);
    const pFinal = pHist * (pesos.pesoHist / 100) + pRec * (pesos.pesoRec / 100);
    return { fih, fph, eh, pHist, fir, fpr, er, pRec, pFinal };
  }

  // ---------------------------------------------------------------- filtros
  function aplicarFiltros(cand, padroes) {
    const n = cand.n;
    const ok = new Uint8Array(n).fill(1);
    let vivos = n;
    const etapas = [];
    for (const c of CARAC_FILTRO) {
      const p = padroes[c];
      if (!p.ativo) continue;
      const perm = new Set(p.permitidos);
      const col = cand.feats[c];
      const antes = vivos;
      let isol = 0;
      for (let i = 0; i < n; i++) {
        const passa = perm.has(col[i]);
        if (!passa) { isol++; if (ok[i]) { ok[i] = 0; vivos--; } }
      }
      etapas.push({ caracteristica: c, nome: NOMES[c], permitidos: p.permitidos, antes, depois: vivos, eliminadas: antes - vivos, isoladamente: isol });
    }
    return { ok, aprovadas: vivos, etapas };
  }

  function validarJogo(d, cfg) {
    if (d.length !== cfg.k) throw new Error(`Jogo ${d} não tem ${cfg.k} dezenas.`);
    if (new Set(d).size !== d.length) throw new Error(`Jogo ${d} tem dezenas repetidas.`);
    if (d.some((x) => x < cfg.menor || x > cfg.maior)) throw new Error(`Jogo ${d} tem dezenas fora do intervalo.`);
    if (soma(d) !== cfg.soma) throw new Error(`Jogo ${d} tem soma ${soma(d)} ≠ ${cfg.soma}.`);
  }

  const r9 = (x) => Math.round(x * 1e9) / 1e9;

  // --------------------------------------------------------------- pipeline
  function executar(validos, cfg, pesos) {
    const R = { cfg, pesos, erros: [], avisos: [], hist: null, recentes: [], ph: null, pr: null, padroes: {},
      rep: null, total: 0, etapas: [], aprovadas: 0, ranking: [] };
    R.erros.push(...validarCfg(cfg), ...validarPesos(pesos));
    if (!validos.length) R.erros.push('Não há concursos válidos para análise.');
    if (R.erros.length) return R;

    R.hist = selecionarHistoricos(validos, cfg.soma, cfg.nHist);
    const av = avisoHistorico(R.hist);
    if (R.hist.vazia) { R.erros.push(av); return R; }
    if (av) R.avisos.push(av);
    R.ph = construirPerfil(R.hist.selecionados, cfg.menor, cfg.maior);
    R.padroes = identificarPadroes(R.ph, cfg.recMin);
    for (const p of Object.values(R.padroes)) if (!p.ativo)
      R.avisos.push(`'${p.nome}' não possui valor recorrente (mínimo ${p.recMin} ocorrências): nenhum filtro obrigatório aplicado a essa característica.`);

    R.recentes = selecionarRecentes(validos, cfg.nRec);
    if (R.recentes.length < cfg.nRec) R.avisos.push(`Foram solicitados ${cfg.nRec} concursos recentes, mas há apenas ${R.recentes.length} válidos.`);
    R.pr = construirPerfil(R.recentes, cfg.menor, cfg.maior);
    R.rep = analisarRepeticoes(R.recentes);
    const esp = Math.max(R.recentes.length - 1, 0);
    if (R.rep.nTrans < esp) R.avisos.push(`A amostra recente tem lacunas de numeração: ${R.rep.nTrans} transições consecutivas analisadas (de ${esp} possíveis).`);
    if (R.rep.nTrans === 0) R.avisos.push('Sem transições consecutivas: o critério de repetição não foi usado na pontuação.');

    const cand = prepararCandidatos(cfg.soma, cfg.k, cfg.menor, cfg.maior);
    R.total = cand.n;
    if (!cand.n) return R;
    const flt = aplicarFiltros(cand, R.padroes);
    R.etapas = flt.etapas; R.aprovadas = flt.aprovadas;
    if (!flt.aprovadas) return R;

    const ctx = { ph: R.ph, pr: R.pr, pesos, rep: R.rep, ultimoSet: R.rep.ultimo ? new Set(R.rep.ultimo.dezenas) : null };
    const k = cand.k;
    const idx = new Int32Array(flt.aprovadas);
    const pf = new Float64Array(flt.aprovadas), phs = new Float64Array(flt.aprovadas), prs = new Float64Array(flt.aprovadas);
    const d = new Array(k), f = {};
    let m = 0;
    for (let i = 0; i < cand.n; i++) {
      if (!flt.ok[i]) continue;
      for (let j = 0; j < k; j++) d[j] = cand.comb[i * k + j];
      for (const c of TODAS_CARAC) f[c] = cand.feats[c][i];
      const s = pontuarJogo(d, f, ctx);
      idx[m] = i; pf[m] = r9(s.pFinal); phs[m] = r9(s.pHist); prs[m] = r9(s.pRec); m++;
    }
    const ordem = Array.from({ length: m }, (_, i) => i);
    ordem.sort((a, b) => {
      if (pf[b] !== pf[a]) return pf[b] - pf[a];
      if (phs[b] !== phs[a]) return phs[b] - phs[a];
      if (prs[b] !== prs[a]) return prs[b] - prs[a];
      const ia = idx[a] * k, ib = idx[b] * k;
      for (let j = 0; j < k; j++) { const x = cand.comb[ia + j] - cand.comb[ib + j]; if (x) return x; }
      return 0;
    });
    if (m < cfg.qtd) R.avisos.push(`Foram solicitados ${cfg.qtd} jogos, mas apenas ${m} combinações atendem aos filtros obrigatórios. Todos os jogos aprovados foram exibidos.`);
    const vistos = new Set();
    const ativos = Object.values(R.padroes).filter((p) => p.ativo);
    for (let pos = 0; pos < Math.min(cfg.qtd, m); pos++) {
      const i = idx[ordem[pos]];
      const dz = Array.from(cand.comb.subarray(i * k, i * k + k));
      validarJogo(dz, cfg);
      const key = dz.join(',');
      if (vistos.has(key)) throw new Error('Jogo duplicado: ' + key);
      vistos.add(key);
      const ff = {}; for (const c of TODAS_CARAC) ff[c] = cand.feats[c][i];
      const s = pontuarJogo(dz, ff, ctx);
      R.ranking.push({
        jogo: pos + 1, dezenas: dz, soma: soma(dz), pHist: s.pHist, pRec: s.pRec, pFinal: s.pFinal,
        atendidos: ativos.map((p) => ({ c: p.caracteristica, v: ff[p.caracteristica] })),
      });
    }
    return R;
  }

  function motivoSemJogos(R) {
    if (R.erros.length || R.aprovadas > 0) return null;
    if (R.total === 0) return `Não existe nenhuma combinação com soma ${R.cfg.soma}.`;
    const fmt = (x) => x.toLocaleString('pt-BR');
    const l = ['Nenhuma combinação atende simultaneamente a todos os filtros obrigatórios. Os filtros NÃO foram relaxados. Etapas:'];
    for (const e of R.etapas) l.push(`• ${e.nome} ∈ [${e.permitidos.join(', ')}]: ${fmt(e.antes)} → ${fmt(e.depois)} (${fmt(e.eliminadas)} eliminadas; sozinho eliminaria ${fmt(e.isoladamente)})`);
    const z = R.etapas.find((e) => e.depois === 0);
    if (z) l.push(`O conjunto ficou vazio ao aplicar: ${z.nome}.`);
    l.push('Ajuste manualmente a recorrência mínima, a soma ou a quantidade de concursos históricos.');
    return l.join('\n');
  }

  // --------------------------------------------------------------- explicação
  function explicar(R, dezenas) {
    const { cfg, pesos, ph, pr } = R;
    const d = [...dezenas].sort((a, b) => a - b);
    const f = caracteristicas(d, ph.lim);
    const ultimoSet = R.rep.ultimo ? new Set(R.rep.ultimo.dezenas) : null;
    const s = pontuarJogo(d, f, { ph, pr, pesos, rep: R.rep, ultimoSet });
    const dezTab = d.map((x) => ({
      dezena: x, fh: ph.freq[x], ph: ph.maxF ? ph.freq[x] / ph.maxF * 100 : 0,
      fr: pr.freq[x], pr: pr.maxF ? pr.freq[x] / pr.maxF * 100 : 0, noUltimo: !!(ultimoSet && ultimoSet.has(x)),
    }));
    const parTab = [];
    for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) {
      const a = d[i], b = d[j];
      const fh = ph.pares[a * ph.N + b], fr = pr.pares[a * pr.N + b];
      parTab.push({ a, b, fh, ph: ph.maxP ? fh / ph.maxP * 100 : 0, fr, pr: pr.maxP ? fr / pr.maxP * 100 : 0 });
    }
    const valores = {
      paridade: `${f.pares} pares / ${cfg.k - f.pares} ímpares`,
      faixas: [1, 2, 3, 4].map((i) => f['faixa_' + i]).join(' / '),
      consecutivos: String(f.consecutivos), finais: String(f.finais),
      intervalos: intervalos(d).join(', ') + '  (cat.: ' + [1, 2, 3, 4].map((i) => f['interv_cat_' + i]).join('/') + ')',
      repeticao: ultimoSet ? String(repeticoesUltimo(d, ultimoSet)) : '—',
    };
    const comps = Object.keys(s.er).filter((c) => c !== 'total');
    const estTab = comps.map((c) => ({ nome: NOMES_EST[c], valor: valores[c], h: c in s.eh ? s.eh[c] : null, r: s.er[c] }));
    const filtTab = Object.values(R.padroes).map((p) => ({
      nome: p.nome, valor: f[p.caracteristica], permitidos: p.ativo ? p.permitidos.join(', ') : 'sem padrão recorrente (sem filtro)',
      atendido: p.ativo ? (p.permitidos.includes(f[p.caracteristica]) ? 'Sim' : 'NÃO') : '—',
    }));
    const sh = pesos.hInd + pesos.hPar + pesos.hEst, sr = pesos.rInd + pesos.rPar + pesos.rEst;
    const fh = pesos.pesoHist / 100, fr = pesos.pesoRec / 100;
    const contrib = [
      ['Histórica', 'Frequência individual', pesos.hInd, s.fih, sh, fh],
      ['Histórica', 'Frequência dos pares', pesos.hPar, s.fph, sh, fh],
      ['Histórica', 'Compatibilidade estrutural', pesos.hEst, s.eh.total, sh, fh],
      ['Recente', 'Frequência individual', pesos.rInd, s.fir, sr, fr],
      ['Recente', 'Frequência dos pares', pesos.rPar, s.fpr, sr, fr],
      ['Recente', 'Compatibilidade estrutural', pesos.rEst, s.er.total, sr, fr],
    ].map(([base, comp, w, v, tot, fat]) => ({ base, comp, peso: w, valor: v, contrib: tot ? w * v / tot * fat : 0, max: tot ? w / tot * fat * 100 : 0 }));
    return { dezenas: d, pHist: s.pHist, pRec: s.pRec, pFinal: s.pFinal, estH: s.eh.total, estR: s.er.total, dezTab, parTab, estTab, filtTab, contrib };
  }

  const fmtDez = (d) => [...d].sort((a, b) => a - b).map(pad2).join(' - ');

  return {
    CARAC_FILTRO, CARAC_INTERV, TODAS_CARAC, CATEGORIAS_INTERVALO, NOMES, NOMES_EST, ESTRUTURAIS,
    cfgPadrao, pesosPadrao, validarCfg, validarPesos, validarRegistro, validarRegistros, tratamentoDuplicata,
    limitesFaixas, caracteristicas, intervalos, soma, selecionarHistoricos, selecionarRecentes, construirPerfil,
    paresOrdenados, identificarPadroes, analisarRepeticoes, enumerar, contarCombinacoes, prepararCandidatos,
    aplicarFiltros, pontuarJogo, executar, motivoSemJogos, explicar, fmtDez, pad2,
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = QuinaCore;
