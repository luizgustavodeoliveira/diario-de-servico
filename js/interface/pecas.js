// Pequenas peças usadas por mais de uma tela.

import { ALERTA } from '../calculos.js';
import { el, iconeDeAviso } from './dom.js';

const ALERTAS = {
  [ALERTA.PREJUIZO]: {
    classe: 'prejuizo',
    curto: 'Prejuízo',
    completo: 'Prejuízo: os materiais já custam mais que o preço combinado.',
  },
  [ALERTA.ABAIXO_DO_MINIMO]: {
    classe: 'alerta',
    curto: 'Abaixo do mínimo',
    completo: 'Abaixo do mínimo: a sobra não paga as diárias registradas.',
  },
};

export function nota(classe, texto) {
  return el('p', { class: `nota ${classe}` }, iconeDeAviso(), el('span', {}, texto));
}

export function etiqueta(texto, classe) {
  return el('span', { class: `etiqueta ${classe ?? ''}` }, classe && iconeDeAviso(), texto);
}

export const etiquetaDeAlerta = (alerta) =>
  (alerta ? etiqueta(ALERTAS[alerta].curto, ALERTAS[alerta].classe) : null);

export const notaDeAlerta = (alerta) =>
  (alerta ? nota(ALERTAS[alerta].classe, ALERTAS[alerta].completo) : null);

export const descreverDiaria = (meiasDiarias) => (meiasDiarias === 1 ? 'Meia diária' : 'Diária inteira');

export const avisoIncompleto = (quantidade) => (quantidade === 1
  ? 'Cálculo incompleto: 1 material usado está sem quantidade ou valor.'
  : `Cálculo incompleto: ${quantidade} materiais usados estão sem quantidade ou valor.`);
