import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { calcularServico } from '../js/calculos.js';
import { criarDadosEmMemoria } from '../js/dados/memoria.js';
import { SITUACAO, situacaoDoServico } from '../js/servicos.js';

const HOJE = '2026-03-10';
const VISITA = { data: HOJE, meiasDiarias: 2, proximoPasso: 'Voltar' };
let dados;
let atual;

const achar = (id) => atual.servicos.find((s) => s.id === id);
const criar = (campos = {}) => dados.criarServico({ cliente: 'A', objetivo: 'B', ...campos });
const situacao = (id) => situacaoDoServico(achar(id));

beforeEach(() => {
  dados = criarDadosEmMemoria({ diariaCentavos: 25_000, servicos: [] }, { hoje: () => HOJE });
  dados.observar((estado) => { atual = estado; });
});

test('primeira visita inicia o serviço; apagar a única visita o devolve', () => {
  const id = criar({ dataPrevista: '2026-03-01' });
  assert.equal(situacao(id), SITUACAO.NAO_INICIADO);
  const visitaId = dados.registrarVisita(id, VISITA);
  assert.equal(situacao(id), SITUACAO.EM_ANDAMENTO);
  assert.equal(achar(id).dataPrevista, '2026-03-01');
  assert.equal(achar(id).proximoPasso, 'Voltar');
  dados.excluirVisita(id, visitaId);
  assert.equal(situacao(id), SITUACAO.NAO_INICIADO);
});

test('visita antiga lançada depois não troca o próximo passo', () => {
  const id = criar();
  dados.registrarVisita(id, VISITA);
  dados.registrarVisita(id, { ...VISITA, data: '2026-03-01', proximoPasso: 'Antigo' });
  assert.equal(achar(id).proximoPasso, 'Voltar');
});

test('editar a última visita só troca o próximo passo se esse campo mudar', () => {
  const id = criar();
  const visitaId = dados.registrarVisita(id, VISITA);
  dados.atualizarServico(id, { proximoPasso: 'Combinado por telefone' });
  dados.atualizarVisita(id, visitaId, { ...VISITA, feito: 'Texto corrigido' });
  assert.equal(achar(id).proximoPasso, 'Combinado por telefone');
  dados.atualizarVisita(id, visitaId, { ...VISITA, proximoPasso: 'Outro' });
  assert.equal(achar(id).proximoPasso, 'Outro');
});

test('registros de um serviço não afetam outro, mesmo com o mesmo cliente', () => {
  const a = criar({ precoCentavos: 50_000 });
  const b = criar({ precoCentavos: 70_000 });
  const antes = structuredClone(achar(b));
  dados.registrarVisita(a, VISITA);
  const item = dados.adicionarMaterial(a, { nome: 'Cabo' });
  dados.atualizarMaterial(a, item, { usado: true, quantidadeMilesimos: 12_500, valorUnitarioCentavos: 290 });
  dados.atualizarServico(a, { precoCentavos: 60_000 });
  assert.deepEqual(achar(b), antes);
  assert.throws(() => dados.excluirMaterial(b, item), /não encontrado/);
  dados.excluirServico(a);
  assert.deepEqual(atual.servicos, [antes]);
});

test('mudar a diária não altera serviço concluído', () => {
  const concluido = criar({ precoCentavos: 90_000 });
  const aberto = criar({ precoCentavos: 90_000 });
  dados.registrarVisita(concluido, VISITA);
  dados.registrarVisita(aberto, VISITA);
  dados.concluirServico(concluido);
  const antes = calcularServico(achar(concluido), atual.diariaCentavos);
  dados.definirDiaria(40_000);
  assert.deepEqual(calcularServico(achar(concluido), atual.diariaCentavos), antes);
  assert.equal(calcularServico(achar(aberto), atual.diariaCentavos).maoDeObraMinima, 40_000);
});

test('concluído fica em modo de leitura até reabrir', () => {
  const id = criar({ precoCentavos: 90_000 });
  assert.throws(() => dados.concluirServico(id), /registre uma visita/);
  const visitaId = dados.registrarVisita(id, VISITA);
  const item = dados.adicionarMaterial(id, { nome: 'Cabo' });
  dados.concluirServico(id);
  assert.equal(achar(id).concluidoEm, HOJE);
  for (const mudar of [
    () => dados.atualizarServico(id, { precoCentavos: 1 }),
    () => dados.registrarVisita(id, VISITA),
    () => dados.atualizarVisita(id, visitaId, { feito: 'x' }),
    () => dados.excluirVisita(id, visitaId),
    () => dados.adicionarMaterial(id, { nome: 'x' }),
    () => dados.atualizarMaterial(id, item, { nome: 'x' }),
    () => dados.excluirMaterial(id, item),
  ]) assert.throws(mudar, /Reabrir serviço/);
  dados.reabrirServico(id);
  assert.equal(situacao(id), SITUACAO.EM_ANDAMENTO);
  assert.equal(achar(id).diariaSalvaCentavos, null);
});

test('recusa dados inválidos e não guarda nada', () => {
  assert.throws(() => criar({ cliente: '  ' }), /Cliente/);
  assert.throws(() => criar({ precoCentavos: 10.5 }), /Preço/);
  assert.throws(() => criar({ dataPrevista: '2026-02-30' }), /Data prevista/);
  assert.throws(() => criar({ telefone: '1' }), /desconhecido/);
  assert.throws(() => dados.definirDiaria(-1), /diária/);
  assert.deepEqual(atual.servicos, []);
});

test('quem observa recebe cópias e pode cancelar', () => {
  const id = criar();
  achar(id).cliente = 'alterado por fora';
  let avisos = 0;
  const cancelar = dados.observar(() => { avisos += 1; });
  cancelar();
  dados.definirDiaria(1);
  assert.equal(avisos, 1);
  assert.equal(achar(id).cliente, 'A');
});
