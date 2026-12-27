import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALERTA, calcularServico } from '../js/calculos.js';
import { dadosDaDemonstracao } from '../js/dados/demonstracao.js';
import { agruparServicos, estaAtrasado, SITUACAO } from '../js/servicos.js';

const HOJE = '2026-03-10';
const { servicos, diariaCentavos } = dadosDaDemonstracao(HOJE);
const calculo = (id) => calcularServico(servicos.find((s) => s.id === id), diariaCentavos);

test('cinco serviços, um em cada situação pedida', () => {
  const grupos = agruparServicos(servicos);
  assert.equal(grupos[SITUACAO.NAO_INICIADO].length, 1);
  assert.equal(grupos[SITUACAO.EM_ANDAMENTO].length, 3);
  assert.equal(grupos[SITUACAO.CONCLUIDO].length, 1);

  const saudavel = calculo('demo-saudavel');
  assert.equal(saudavel.alerta, null);
  assert.equal(saudavel.materiaisSemValor, 0);
  assert.equal(calculo('demo-sem-preco').temPreco, false);
  assert.equal(calculo('demo-sem-preco').materiaisSemValor, 1);
  assert.equal(calculo('demo-prejuizo').alerta, ALERTA.PREJUIZO);
  assert.equal(calculo('demo-concluido').alerta, null);
  assert.notEqual(calculo('demo-concluido').diariaCentavos, diariaCentavos);
});

test('as datas acompanham o dia atual', () => {
  for (const hoje of [HOJE, '2031-01-01']) {
    const demo = dadosDaDemonstracao(hoje);
    assert.equal(demo.servicos.some((s) => estaAtrasado(s, hoje)), false);
    for (const visita of demo.servicos.flatMap((s) => s.visitas)) assert.ok(visita.data < hoje);
  }
});

test('identificadores não se repetem', () => {
  const ids = servicos.flatMap((s) => [s, ...s.visitas, ...s.materiais]).map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
});
