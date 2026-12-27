// Validação usada pelas duas implementações da camada de dados.
// As regras do Firestore (etapa 3) devem repetir estes tipos e limites.

import { dataValida } from '../datas.js';

export const LIMITES = Object.freeze({
  nome: 120,
  texto: 2000,
  centavos: 100_000_000, // R$ 1 milhão
  quantidadeMilesimos: 100_000_000, // 100 mil unidades
});

export class ErroDeValidacao extends Error {
  name = 'ErroDeValidacao';
}

const nome = (rotulo) => (valor) => {
  const limpo = lerTexto(valor, rotulo, LIMITES.nome);
  if (!limpo) throw new ErroDeValidacao(`${rotulo}: preencha este campo.`);
  return limpo;
};
const texto = (rotulo) => (valor) => lerTexto(valor, rotulo, LIMITES.texto);
const data = (rotulo) => (valor) => {
  if (!dataValida(valor)) throw new ErroDeValidacao(`${rotulo}: data inválida.`);
  return valor;
};
const inteiro = (rotulo, minimo, maximo) => (valor) => {
  if (!Number.isInteger(valor) || valor < minimo || valor > maximo) {
    throw new ErroDeValidacao(`${rotulo}: valor inválido.`);
  }
  return valor;
};
const booleano = (rotulo) => (valor) => {
  if (typeof valor !== 'boolean') throw new ErroDeValidacao(`${rotulo}: valor inválido.`);
  return valor;
};
const opcional = (validar) => (valor) => (valor === null ? null : validar(valor));

// Cada campo tem [valor padrão, validador]. Sem padrão (undefined), é obrigatório.
const CAMPOS_SERVICO = {
  cliente: [undefined, nome('Cliente')],
  objetivo: [undefined, nome('Objetivo')],
  dataPrevista: [null, opcional(data('Data prevista'))],
  precoCentavos: [null, opcional(inteiro('Preço combinado', 0, LIMITES.centavos))],
  proximoPasso: ['', texto('Próximo passo')],
  observacoes: ['', texto('Observações')],
};
const CAMPOS_VISITA = {
  data: [undefined, data('Data da visita')],
  meiasDiarias: [undefined, inteiro('Diária', 1, 2)],
  feito: ['', texto('O que foi feito')],
  parou: ['', texto('Onde parou')],
  proximoPasso: ['', texto('Próximo passo')],
};
const CAMPOS_MATERIAL = {
  nome: [undefined, nome('Material')],
  usado: [false, booleano('Usado')],
  quantidadeMilesimos: [null, opcional(inteiro('Quantidade', 1, LIMITES.quantidadeMilesimos))],
  valorUnitarioCentavos: [null, opcional(inteiro('Valor unitário', 0, LIMITES.centavos))],
  extra: [false, booleano('Cobrar à parte')],
};

export const novoServico = (campos) => completar(campos, CAMPOS_SERVICO);
export const novaVisita = (campos) => completar(campos, CAMPOS_VISITA);
export const novoMaterial = (campos) => completar(campos, CAMPOS_MATERIAL);
export const mudancasServico = (campos) => validarPresentes(campos, CAMPOS_SERVICO);
export const mudancasVisita = (campos) => validarPresentes(campos, CAMPOS_VISITA);
export const mudancasMaterial = (campos) => validarPresentes(campos, CAMPOS_MATERIAL);
export const validarDiaria = inteiro('Valor da diária', 0, LIMITES.centavos);

function completar(campos, esquema) {
  const padroes = Object.fromEntries(
    Object.entries(esquema).map(([chave, [padrao]]) => [chave, padrao]),
  );
  return validarPresentes({ ...padroes, ...campos }, esquema);
}

function validarPresentes(campos, esquema) {
  return Object.fromEntries(Object.entries(campos).map(([chave, valor]) => {
    if (!Object.hasOwn(esquema, chave)) throw new ErroDeValidacao(`Campo desconhecido: ${chave}.`);
    return [chave, esquema[chave][1](valor)];
  }));
}

function lerTexto(valor, rotulo, maximo) {
  if (typeof valor !== 'string') throw new ErroDeValidacao(`${rotulo}: preencha este campo.`);
  const limpo = valor.trim();
  if (limpo.length > maximo) {
    throw new ErroDeValidacao(`${rotulo}: use no máximo ${maximo} caracteres.`);
  }
  return limpo;
}
