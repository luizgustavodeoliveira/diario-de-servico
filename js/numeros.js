// Dinheiro é guardado em centavos inteiros e quantidade em milésimos inteiros
// (12,5 m = 12500). Assim nenhuma conta depende de número quebrado.

const formatoReais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const formatoQuantidade = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });

export function formatarCentavos(centavos) {
  return formatoReais.format(centavos / 100);
}

export function formatarQuantidade(milesimos) {
  return formatoQuantidade.format(milesimos / 1000);
}

// "1.234,56" -> 123456. Devolve null se o texto não for um valor válido.
export function lerCentavos(texto) {
  return lerDecimal(String(texto).replace(/^\s*R\$/, ''), 2);
}

// "12,5" -> 12500. Devolve null se o texto não for uma quantidade válida.
export function lerQuantidade(texto) {
  return lerDecimal(String(texto), 3);
}

function lerDecimal(texto, casas) {
  let limpo = texto.trim();
  const temMilhar = /^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(limpo);
  if (temMilhar) limpo = limpo.replaceAll('.', '');

  // Fora do milhar, o ponto vale como vírgula: alguns teclados só têm ponto.
  const partes = /^(\d+)(?:[.,](\d+))?$/.exec(limpo);
  if (!partes) return null;

  const [, inteiro, fracao = ''] = partes;
  if (fracao.length > casas) return null;
  const valor = Number(inteiro + fracao.padEnd(casas, '0'));
  return Number.isSafeInteger(valor) ? valor : null;
}
