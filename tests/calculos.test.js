import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALERTA, calcularServico, totalDoMaterial, valorPrincipal } from '../js/calculos.js';
import { servico, usado, visita } from './apoio.js';

const DIARIA = 25_000;

test('material aceita quantidade decimal e arredonda por item', () => {
  assert.equal(totalDoMaterial(usado(12_500, 290)), 3_625);
  assert.equal(totalDoMaterial(usado(500, 1)), 1); // 0,5 centavo sobe para 1
  const s = servico({ materiais: [usado(500, 1), usado(500, 1)] });
  assert.equal(calcularServico(s, DIARIA).materiais, 2); // somar antes daria 1
});

test('item só para levar não entra na conta', () => {
  const item = { ...usado(1_000, 5_000), usado: false };
  assert.equal(calcularServico(servico({ materiais: [item] }), DIARIA).materiais, 0);
});

test('meia diária vale metade, inclusive com diária de centavos ímpares', () => {
  const visitas = [visita({ meiasDiarias: 2 }), visita({ meiasDiarias: 1 })];
  const c = calcularServico(servico({ visitas }), DIARIA);
  assert.equal(c.diarias, 1.5);
  assert.equal(c.maoDeObraMinima, 37_500);
  const impar = calcularServico(servico({ visitas: [visita({ meiasDiarias: 1 })] }), 25_001);
  assert.equal(impar.maoDeObraMinima, 12_501);
});

test('sem preço: cobrar pelo menos inclui todos os materiais, também os extras', () => {
  const s = servico({ visitas: [visita()], materiais: [usado(1_000, 4_000), usado(1_000, 1_000, true)] });
  const c = calcularServico(s, DIARIA);
  assert.equal(c.cobrarPeloMenos, 30_000);
  assert.equal(c.sobra, null);
  assert.equal(c.totalACobrar, null);
  assert.equal(c.alerta, null);
});

test('com preço: extra soma no total e não reduz a sobra', () => {
  const s = servico({
    precoCentavos: 100_000,
    visitas: [visita()],
    materiais: [usado(1_000, 20_000), usado(1_000, 7_000, true)],
  });
  const c = calcularServico(s, DIARIA);
  assert.equal(c.sobra, 80_000);
  assert.equal(c.extras, 7_000);
  assert.equal(c.totalACobrar, 107_000);
  assert.equal(c.alerta, null);
});

test('alertas nos limites exatos', () => {
  const alertaComMaterial = (centavos) => calcularServico(servico({
    precoCentavos: 50_000, visitas: [visita()], materiais: [usado(1_000, centavos)],
  }), DIARIA).alerta;
  assert.equal(alertaComMaterial(25_000), null); // sobra igual à mão de obra mínima
  assert.equal(alertaComMaterial(25_001), ALERTA.ABAIXO_DO_MINIMO);
  assert.equal(alertaComMaterial(50_000), ALERTA.ABAIXO_DO_MINIMO); // sobra zero
  assert.equal(alertaComMaterial(50_001), ALERTA.PREJUIZO);
});

test('material usado sem valor marca o cálculo como incompleto', () => {
  const s = servico({ materiais: [usado(2_000, null), usado(null, 500), usado(1_000, 0)] });
  const c = calcularServico(s, DIARIA);
  assert.equal(c.materiaisSemValor, 2); // valor zero é informado, não ausente
  assert.equal(c.materiais, 0);
});

test('concluído usa a diária salva; aberto usa a das configurações', () => {
  const base = { precoCentavos: 90_000, visitas: [visita()] };
  const concluido = servico({ ...base, concluidoEm: '2026-03-10', diariaSalvaCentavos: 20_000 });
  assert.equal(calcularServico(concluido, 99_000).maoDeObraMinima, 20_000);
  assert.equal(calcularServico(servico(base), 99_000).maoDeObraMinima, 99_000);
});

test('valor principal do cartão em cada situação', () => {
  const rotulo = (campos) => valorPrincipal(servico(campos), DIARIA);
  assert.deepEqual(rotulo({}), { rotulo: 'Sem preço definido', centavos: null });
  assert.deepEqual(rotulo({ precoCentavos: 5_000 }), { rotulo: 'Preço combinado', centavos: 5_000 });
  assert.deepEqual(rotulo({ visitas: [visita()] }), { rotulo: 'Cobrar pelo menos', centavos: DIARIA });
  assert.deepEqual(
    rotulo({ precoCentavos: 5_000, visitas: [visita()], materiais: [usado(1_000, 300, true)] }),
    { rotulo: 'Total a cobrar', centavos: 5_300 },
  );
});
