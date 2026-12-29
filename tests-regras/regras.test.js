// Testes de segurança das regras, no emulador: npm run test:regras
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, query, setDoc, setLogLevel,
  updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { novaVisita, novoMaterial, novoServico } from '../js/dados/validacao.js';

const SERVICO = {
  ...novoServico({ cliente: 'Cliente', objetivo: 'Objetivo' }),
  criadoEm: 1, concluidoEm: null, diariaSalvaCentavos: null,
};
const VISITA = { ...novaVisita({ data: '2026-03-10', meiasDiarias: 1 }), criadoEm: 1 };
const MATERIAL = { ...novoMaterial({ nome: 'Cabo' }), criadoEm: 1 };
const EQUIPE = 'equipes/e1';
const S1 = `${EQUIPE}/servicos/s1`;

let ambiente;
let visitante;
let deFora;
let semEquipe;
let membro;

before(async () => {
  setLogLevel('silent'); // as recusas esperadas encheriam a saída
  ambiente = await initializeTestEnvironment({
    projectId: 'demo-diario',
    firestore: { rules: await readFile(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
after(() => ambiente.cleanup());

beforeEach(async () => {
  await ambiente.clearFirestore();
  await ambiente.withSecurityRulesDisabled(async (contexto) => {
    const banco = contexto.firestore();
    await Promise.all([
      setDoc(doc(banco, EQUIPE), { membros: ['ana', 'beto'], diariaCentavos: 25_000 }),
      setDoc(doc(banco, 'equipes/e2'), { membros: ['fora'], diariaCentavos: 1 }),
      setDoc(doc(banco, S1), SERVICO),
      setDoc(doc(banco, `${S1}/visitas/v1`), VISITA),
      setDoc(doc(banco, `${S1}/materiais/m1`), MATERIAL),
    ]);
  });
  visitante = ambiente.unauthenticatedContext().firestore();
  deFora = ambiente.authenticatedContext('fora').firestore();
  semEquipe = ambiente.authenticatedContext('sozinho').firestore();
  membro = ambiente.authenticatedContext('ana').firestore();
});

for (const [quem, obter] of [
  ['visitante', () => visitante],
  ['usuário de outra equipe', () => deFora],
  ['usuário sem equipe', () => semEquipe],
]) {
  test(`${quem} não lê nem grava nada`, async () => {
    const banco = obter();
    for (const caminho of [EQUIPE, S1, `${S1}/visitas/v1`, `${S1}/materiais/m1`]) {
      await assertFails(getDoc(doc(banco, caminho)));
      await assertFails(deleteDoc(doc(banco, caminho)));
    }
    for (const caminho of ['equipes', `${EQUIPE}/servicos`, `${S1}/visitas`, `${S1}/materiais`]) {
      await assertFails(getDocs(collection(banco, caminho)));
    }
    for (const nome of ['servicos', 'visitas', 'materiais']) {
      await assertFails(getDocs(collectionGroup(banco, nome)));
    }
    await assertFails(getDocs(query(collection(banco, 'equipes'), where('membros', 'array-contains', 'ana'))));
    await assertFails(setDoc(doc(banco, `${EQUIPE}/servicos/novo`), SERVICO));
    await assertFails(updateDoc(doc(banco, S1), { cliente: 'x' }));
    await assertFails(setDoc(doc(banco, `${S1}/visitas/nova`), VISITA));
    await assertFails(updateDoc(doc(banco, `${S1}/visitas/v1`), { feito: 'x' }));
    await assertFails(setDoc(doc(banco, `${S1}/materiais/novo`), MATERIAL));
    await assertFails(updateDoc(doc(banco, `${S1}/materiais/m1`), { nome: 'x' }));
    await assertFails(updateDoc(doc(banco, EQUIPE), { diariaCentavos: 1 }));
    await assertFails(updateDoc(doc(banco, EQUIPE), { membros: ['fora'] }));
    await assertFails(setDoc(doc(banco, 'equipes/minha'), { membros: ['fora'], diariaCentavos: 1 }));
    await assertFails(setDoc(doc(banco, 'outra/coisa'), { a: 1 }));
  });
}

test('membro lê e grava os dados da própria equipe', async () => {
  const minhas = await assertSucceeds(
    getDocs(query(collection(membro, 'equipes'), where('membros', 'array-contains', 'ana'))),
  );
  assert.deepEqual(minhas.docs.map(({ id }) => id), ['e1']);
  await assertSucceeds(getDocs(collection(membro, `${EQUIPE}/servicos`)));
  await assertSucceeds(getDocs(collection(membro, `${S1}/visitas`)));
  await assertSucceeds(getDocs(collection(membro, `${S1}/materiais`)));
  await assertSucceeds(setDoc(doc(membro, `${EQUIPE}/servicos/s2`), SERVICO));
  // Mesmos dados que são recusados aos outros: a recusa vem de quem grava, não do formato.
  await assertSucceeds(setDoc(doc(membro, `${S1}/visitas/nova`), VISITA));
  await assertSucceeds(setDoc(doc(membro, `${S1}/materiais/novo`), MATERIAL));
  await assertSucceeds(updateDoc(doc(membro, S1), { precoCentavos: 5_000, dataPrevista: '2026-12-31' }));
  await assertSucceeds(updateDoc(doc(membro, S1), { concluidoEm: '2026-03-10', diariaSalvaCentavos: 25_000 }));
  await assertSucceeds(updateDoc(doc(membro, S1), { concluidoEm: null, diariaSalvaCentavos: null }));
  await assertSucceeds(updateDoc(doc(membro, `${S1}/visitas/v1`), { meiasDiarias: 2 }));
  await assertSucceeds(updateDoc(doc(membro, `${S1}/materiais/m1`), {
    usado: true, quantidadeMilesimos: 12_500, valorUnitarioCentavos: 290, extra: true,
  }));
  await assertSucceeds(deleteDoc(doc(membro, `${S1}/visitas/v1`)));
  await assertSucceeds(deleteDoc(doc(membro, `${S1}/materiais/m1`)));
});

test('membro não acessa outra equipe', async () => {
  await assertFails(getDoc(doc(membro, 'equipes/e2')));
  await assertFails(setDoc(doc(membro, 'equipes/e2/servicos/s'), SERVICO));
});

test('na equipe, membro só muda a diária', async () => {
  const equipe = doc(membro, EQUIPE);
  await assertSucceeds(updateDoc(equipe, { diariaCentavos: 30_000 }));
  for (const mudanca of [
    { membros: ['ana'] },
    { membros: ['ana', 'beto', 'fora'], diariaCentavos: 1 },
    { nome: 'x' },
    { diariaCentavos: -1 },
    { diariaCentavos: 10.5 },
    { diariaCentavos: '300' },
    { diariaCentavos: null },
  ]) await assertFails(updateDoc(equipe, mudanca));
  await assertFails(deleteDoc(equipe));
  await assertFails(setDoc(doc(membro, 'equipes/nova'), { membros: ['ana'], diariaCentavos: 1 }));
});

test('recusa tipos, tamanhos e campos inválidos', async () => {
  const casos = {
    [S1]: [
      { cliente: '' }, { cliente: 'x'.repeat(121) }, { cliente: 1 }, { objetivo: null },
      { precoCentavos: 1.5 }, { precoCentavos: 100_000_001 }, { dataPrevista: '10/03/2026' },
      { observacoes: 'x'.repeat(2001) }, { telefone: '1' }, { criadoEm: 2 },
      { concluidoEm: '2026-03-10' }, // sem a diária salva
      { concluidoEm: '2026-03-10', diariaSalvaCentavos: 1 }, // sem preço
    ],
    [`${S1}/visitas/v1`]: [
      { data: '' }, { meiasDiarias: 3 }, { meiasDiarias: 1.5 }, { feito: 'x'.repeat(2001) }, { foto: 'x' },
    ],
    [`${S1}/materiais/m1`]: [
      { nome: '' }, { usado: 'sim' }, { quantidadeMilesimos: 0 }, { valorUnitarioCentavos: -1 },
      { extra: null }, { total: 1 },
    ],
  };
  for (const [caminho, mudancas] of Object.entries(casos)) {
    for (const mudanca of mudancas) await assertFails(updateDoc(doc(membro, caminho), mudanca));
  }
  const { cliente, ...incompleto } = SERVICO;
  await assertFails(setDoc(doc(membro, `${EQUIPE}/servicos/s3`), incompleto));
});

test('não aceita visita nem material sem serviço', async () => {
  await assertFails(setDoc(doc(membro, `${EQUIPE}/servicos/nada/visitas/v`), VISITA));
  await assertFails(setDoc(doc(membro, `${EQUIPE}/servicos/nada/materiais/m`), MATERIAL));
});

test('apaga de uma vez um serviço com 200 visitas e 200 materiais', async () => {
  await ambiente.withSecurityRulesDisabled(async (contexto) => {
    const lote = writeBatch(contexto.firestore());
    for (let i = 0; i < 200; i += 1) {
      lote.set(doc(contexto.firestore(), `${S1}/visitas/x${i}`), VISITA);
      lote.set(doc(contexto.firestore(), `${S1}/materiais/x${i}`), MATERIAL);
    }
    await lote.commit();
  });
  const lote = writeBatch(membro);
  for (const nome of ['visitas', 'materiais']) {
    const { docs } = await getDocs(collection(membro, `${S1}/${nome}`));
    for (const { ref } of docs) lote.delete(ref);
  }
  lote.delete(doc(membro, S1));
  await assertSucceeds(lote.commit());
});
