import json, sys
sys.path.insert(0, '/home/claude/gerador_quina')
from modules.data_loader import carregar_json
from modules.validator import validar_registros
from modules.config import Configuracao, Pesos
from modules.generator import executar_analise
v = validar_registros(carregar_json('/home/claude/gerador_quina/quina_resultados(2).json'))
mc = dict(soma='soma_alvo', nHist='n_historicos', nRec='n_recentes', recMin='recorrencia_minima', qtd='quantidade_jogos')
mp = dict(pesoHist='peso_historico', pesoRec='peso_recente', hInd='hist_individual', hPar='hist_pares', hEst='hist_estrutural', rInd='rec_individual', rPar='rec_pares', rEst='rec_estrutural')
out = []
for c in json.load(open('cenarios.json')):
    r = executar_analise(v.validos, Configuracao(**{mc[k]: x for k, x in c['cfg'].items()}), Pesos(**{mp[k]: float(x) for k, x in c['pesos'].items()}))
    out.append(dict(erros=len(r.erros), hist=[x.concurso for x in r.amostra_hist.selecionados] if r.amostra_hist else [],
        padroes={k: list(p.permitidos) for k, p in r.padroes.items()}, total=r.total_combinacoes, aprovadas=r.n_aprovadas,
        etapas=[[e.caracteristica, e.antes, e.depois, e.eliminadas_isoladamente] for e in r.etapas],
        jogos=[[[int(row[f'D{i}']) for i in range(1, 6)], row['_p_final_exata']] for _, row in r.ranking.iterrows()]))
json.dump(out, open('py.json', 'w'))
