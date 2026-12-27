// Contas do serviço. Tudo é recalculado a partir dos registros e em centavos inteiros.

import { SITUACAO, situacaoDoServico } from './servicos.js';

export const ALERTA = Object.freeze({
  ABAIXO_DO_MINIMO: 'abaixo-do-minimo',
  PREJUIZO: 'prejuizo',
});

export function materialSemValor(material) {
  return material.usado
    && (material.quantidadeMilesimos === null || material.valorUnitarioCentavos === null);
}

export function totalDoMaterial(material) {
  if (!material.usado || materialSemValor(material)) return 0;
  return Math.round((material.quantidadeMilesimos * material.valorUnitarioCentavos) / 1000);
}

export function calcularServico(servico, diariaAtualCentavos) {
  const situacao = situacaoDoServico(servico);
  const diariaCentavos = situacao === SITUACAO.CONCLUIDO
    ? servico.diariaSalvaCentavos
    : diariaAtualCentavos;

  let materiaisDoPreco = 0;
  let extras = 0;
  for (const material of servico.materiais) {
    if (material.extra) extras += totalDoMaterial(material);
    else materiaisDoPreco += totalDoMaterial(material);
  }

  const meiasDiarias = servico.visitas.reduce((soma, visita) => soma + visita.meiasDiarias, 0);
  const maoDeObraMinima = Math.round((meiasDiarias * diariaCentavos) / 2);
  const materiais = materiaisDoPreco + extras;

  const resultado = {
    situacao,
    diariaCentavos,
    diarias: meiasDiarias / 2,
    maoDeObraMinima,
    materiais,
    extras,
    materiaisSemValor: servico.materiais.filter(materialSemValor).length,
    temPreco: servico.precoCentavos !== null,
    cobrarPeloMenos: null,
    sobra: null,
    totalACobrar: null,
    alerta: null,
  };

  if (!resultado.temPreco) {
    resultado.cobrarPeloMenos = materiais + maoDeObraMinima;
    return resultado;
  }

  resultado.sobra = servico.precoCentavos - materiaisDoPreco;
  resultado.totalACobrar = servico.precoCentavos + extras;
  // O prejuízo também está abaixo do mínimo; vale o aviso mais grave.
  if (resultado.sobra < 0) resultado.alerta = ALERTA.PREJUIZO;
  else if (resultado.sobra < maoDeObraMinima) resultado.alerta = ALERTA.ABAIXO_DO_MINIMO;
  return resultado;
}

// Valor em destaque no cartão. "centavos" é null quando não há preço definido.
export function valorPrincipal(servico, diariaAtualCentavos) {
  const calculo = calcularServico(servico, diariaAtualCentavos);
  if (calculo.situacao === SITUACAO.NAO_INICIADO) {
    return calculo.temPreco
      ? { rotulo: 'Preço combinado', centavos: servico.precoCentavos }
      : { rotulo: 'Sem preço definido', centavos: null };
  }
  return calculo.temPreco
    ? { rotulo: 'Total a cobrar', centavos: calculo.totalACobrar }
    : { rotulo: 'Cobrar pelo menos', centavos: calculo.cobrarPeloMenos };
}
