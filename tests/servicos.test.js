import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agruparServicos, estaAtrasado, podeConcluir, SITUACAO, ultimaVisita } from '../js/servicos.js';
import { servico, visita } from './apoio.js';

const clientes = (lista) => lista.map((s) => s.cliente);

test('atrasado só no dia seguinte à data prevista e só se não iniciado', () => {
  const s = servico({ dataPrevista: '2026-03-10' });
  assert.equal(estaAtrasado(s, '2026-03-10'), false);
  assert.equal(estaAtrasado(s, '2026-03-11'), true);
  assert.equal(estaAtrasado(servico(), '2026-03-11'), false);
  assert.equal(estaAtrasado(servico({ dataPrevista: '2026-03-10', visitas: [visita()] }), '2026-03-11'), false);
});

test('ordem de cada aba', () => {
  const concluido = (cliente, concluidoEm) =>
    servico({ cliente, concluidoEm, diariaSalvaCentavos: 1, precoCentavos: 1, visitas: [visita()] });
  const grupos = agruparServicos([
    servico({ cliente: 'sem data' }),
    servico({ cliente: 'longe', dataPrevista: '2026-05-01' }),
    servico({ cliente: 'perto', dataPrevista: '2026-04-01' }),
    servico({ cliente: 'recente', visitas: [visita({ data: '2026-01-01' }), visita({ data: '2026-03-09' })] }),
    servico({ cliente: 'parado', visitas: [visita({ data: '2026-02-01' })] }),
    concluido('antigo', '2026-01-10'),
    concluido('novo', '2026-02-10'),
  ]);
  assert.deepEqual(clientes(grupos[SITUACAO.NAO_INICIADO]), ['perto', 'longe', 'sem data']);
  assert.deepEqual(clientes(grupos[SITUACAO.EM_ANDAMENTO]), ['parado', 'recente']);
  assert.deepEqual(clientes(grupos[SITUACAO.CONCLUIDO]), ['novo', 'antigo']);
});

test('busca por cliente ou objetivo, sem depender de acento ou maiúscula', () => {
  const lista = [
    servico({ cliente: 'João', objetivo: 'Portão' }),
    servico({ cliente: 'Ana', objetivo: 'Câmeras', visitas: [visita()] }),
  ];
  const achados = (busca) => clientes(Object.values(agruparServicos(lista, busca)).flat());
  assert.deepEqual(achados('joao'), ['João']);
  assert.deepEqual(achados(' CAMERA '), ['Ana']);
  assert.deepEqual(achados(''), ['João', 'Ana']);
  assert.deepEqual(achados('xyz'), []);
});

test('duas visitas no mesmo dia: vale a registrada por último', () => {
  const primeira = visita();
  const segunda = visita();
  assert.equal(ultimaVisita(servico({ visitas: [segunda, primeira] })).id, segunda.id);
});

test('só conclui em andamento e com preço', () => {
  assert.equal(podeConcluir(servico({ precoCentavos: 100 })), false);
  assert.equal(podeConcluir(servico({ visitas: [visita()] })), false);
  assert.equal(podeConcluir(servico({ precoCentavos: 100, visitas: [visita()] })), true);
});
