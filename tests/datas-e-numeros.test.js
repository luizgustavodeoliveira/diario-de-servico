import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dataValida, formatarData, hojeEmSaoPaulo, somarDias } from '../js/datas.js';
import { formatarCentavos, formatarQuantidade, lerCentavos, lerQuantidade } from '../js/numeros.js';

test('hoje segue o fuso de São Paulo, não o do aparelho', () => {
  assert.equal(hojeEmSaoPaulo(new Date('2026-03-11T02:59:59Z')), '2026-03-10');
  assert.equal(hojeEmSaoPaulo(new Date('2026-03-11T03:00:00Z')), '2026-03-11');
});

test('datas: validação, soma e formato', () => {
  assert.equal(dataValida('2028-02-29'), true);
  for (const ruim of ['2026-02-29', '2026-13-01', '10/03/2026', '', null]) {
    assert.equal(dataValida(ruim), false);
  }
  assert.equal(somarDias('2026-12-30', 3), '2027-01-02');
  assert.equal(somarDias('2026-03-01', -1), '2026-02-28');
  assert.equal(formatarData('2026-03-09'), '09/03/2026');
});

test('leitura de dinheiro', () => {
  const casos = {
    '1.234,56': 123_456, '1234,5': 123_450, '12.50': 1_250, 'R$ 80': 8_000,
    '1.500': 150_000, '19,99': 1_999, 0: 0,
  };
  for (const [texto, centavos] of Object.entries(casos)) assert.equal(lerCentavos(texto), centavos, texto);
  for (const ruim of ['', 'abc', '-5', '1,234', '1.2.3', '12,']) assert.equal(lerCentavos(ruim), null, ruim);
});

test('leitura de quantidade', () => {
  assert.equal(lerQuantidade('12,5'), 12_500);
  assert.equal(lerQuantidade('0.125'), 125);
  assert.equal(lerQuantidade('3'), 3_000);
  assert.equal(lerQuantidade('1,2345'), null);
});

test('formatos em português', () => {
  assert.equal(formatarCentavos(123_456).replace(/\s/g, ' '), 'R$ 1.234,56');
  assert.equal(formatarQuantidade(12_500), '12,5');
});
