// Situação, ordem e busca dos serviços. Funções puras: não acessam tela nem banco.
// Um serviço aqui já vem completo, com as listas "visitas" e "materiais".

export const SITUACAO = Object.freeze({
  NAO_INICIADO: 'nao-iniciado',
  EM_ANDAMENTO: 'em-andamento',
  CONCLUIDO: 'concluido',
});

// A situação é deduzida dos registros e nunca gravada. A primeira visita inicia
// o serviço e apagar a única visita o devolve, sem nada para sincronizar.
export function situacaoDoServico(servico) {
  if (servico.concluidoEm) return SITUACAO.CONCLUIDO;
  return servico.visitas.length > 0 ? SITUACAO.EM_ANDAMENTO : SITUACAO.NAO_INICIADO;
}

// Só fica atrasado no dia seguinte à data prevista.
export function estaAtrasado(servico, hoje) {
  return situacaoDoServico(servico) === SITUACAO.NAO_INICIADO
    && Boolean(servico.dataPrevista)
    && servico.dataPrevista < hoje;
}

export function podeConcluir(servico) {
  return situacaoDoServico(servico) === SITUACAO.EM_ANDAMENTO && servico.precoCentavos !== null;
}

export function ordenarVisitas(visitas) {
  return [...visitas].sort((a, b) => comparar(b.data, a.data) || b.criadoEm - a.criadoEm);
}

export function ultimaVisita(servico) {
  return ordenarVisitas(servico.visitas)[0] ?? null;
}

export function corresponde(servico, busca) {
  const termo = normalizar(busca);
  return normalizar(servico.cliente).includes(termo)
    || normalizar(servico.objetivo).includes(termo);
}

// Devolve as três listas já filtradas e na ordem de cada aba.
export function agruparServicos(servicos, busca = '') {
  const grupos = {
    [SITUACAO.NAO_INICIADO]: [],
    [SITUACAO.EM_ANDAMENTO]: [],
    [SITUACAO.CONCLUIDO]: [],
  };
  for (const servico of servicos) {
    if (corresponde(servico, busca)) grupos[situacaoDoServico(servico)].push(servico);
  }

  const semDataNoFim = (servico) => servico.dataPrevista ?? '9999-12-31';
  grupos[SITUACAO.NAO_INICIADO].sort((a, b) =>
    comparar(semDataNoFim(a), semDataNoFim(b)) || a.criadoEm - b.criadoEm);
  grupos[SITUACAO.EM_ANDAMENTO].sort((a, b) =>
    comparar(ultimaVisita(a).data, ultimaVisita(b).data) || a.criadoEm - b.criadoEm);
  grupos[SITUACAO.CONCLUIDO].sort((a, b) =>
    comparar(b.concluidoEm, a.concluidoEm) || b.criadoEm - a.criadoEm);
  return grupos;
}

function comparar(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function normalizar(texto) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}
