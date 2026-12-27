import { novaVisita, novoMaterial, novoServico } from '../js/dados/validacao.js';

let ordem = 0;

export const visita = (campos = {}) => ({
  ...novaVisita({ data: '2026-03-10', meiasDiarias: 2, ...campos }),
  id: `v${++ordem}`,
  criadoEm: ordem,
});

export const usado = (quantidadeMilesimos, valorUnitarioCentavos, extra = false) => ({
  ...novoMaterial({ nome: 'Item', usado: true, quantidadeMilesimos, valorUnitarioCentavos, extra }),
  id: `m${++ordem}`,
  criadoEm: ordem,
});

export const servico = ({
  visitas = [], materiais = [], concluidoEm = null, diariaSalvaCentavos = null, ...campos
} = {}) => ({
  ...novoServico({ cliente: 'Cliente', objetivo: 'Objetivo', ...campos }),
  id: `s${++ordem}`,
  criadoEm: ordem,
  concluidoEm,
  diariaSalvaCentavos,
  visitas,
  materiais,
});
