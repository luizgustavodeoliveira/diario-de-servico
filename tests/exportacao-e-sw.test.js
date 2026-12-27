import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { dadosDaDemonstracao } from '../js/dados/demonstracao.js';
import { montarExportacao } from '../js/exportacao.js';

const raiz = new URL('../', import.meta.url);

test('exportação leva todos os dados e usa a data de São Paulo no nome', () => {
  const estado = dadosDaDemonstracao('2026-03-10');
  const { nome, conteudo } = montarExportacao(estado, new Date('2026-03-11T01:00:00Z'));
  const lido = JSON.parse(conteudo);
  assert.equal(nome, 'diario-de-servico-2026-03-10.json');
  assert.equal(lido.versao, 1);
  assert.equal(lido.diariaCentavos, estado.diariaCentavos);
  assert.deepEqual(lido.servicos, estado.servicos);
});

test('o service worker guarda todos os arquivos do site', async () => {
  const codigo = await readFile(new URL('sw.js', raiz), 'utf8');
  const lista = [.../ARQUIVOS = \[([\s\S]*?)\]/.exec(codigo)[1].matchAll(/'(.+?)'/g)].map(([, item]) => item);
  const noDisco = ['./', 'icone.svg'];
  for (const [pasta, final] of [['css', '.css'], ['fontes', '.woff2'], ['js', '.js']]) {
    for (const arquivo of await readdir(new URL(pasta, raiz), { recursive: true })) {
      if (arquivo.endsWith(final)) noDisco.push(`${pasta}/${arquivo}`);
    }
  }
  assert.deepEqual([...lista].sort(), noDisco.sort());
});
