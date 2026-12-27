// Datas de calendário são sempre texto "AAAA-MM-DD", sem hora nem fuso.
// O fuso só importa para descobrir que dia é hoje.

const FUSO = 'America/Sao_Paulo';
const UM_DIA_MS = 24 * 60 * 60 * 1000;

const partesNoFuso = new Intl.DateTimeFormat('en-US', {
  timeZone: FUSO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function hojeEmSaoPaulo(agora = new Date()) {
  const partes = Object.fromEntries(
    partesNoFuso.formatToParts(agora).map(({ type, value }) => [type, value]),
  );
  return `${partes.year}-${partes.month}-${partes.day}`;
}

export function dataValida(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const data = new Date(`${texto}T00:00:00Z`);
  // O JavaScript aceita 30/02 e avança para março; a comparação recusa isso.
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === texto;
}

export function somarDias(data, dias) {
  const ms = Date.parse(`${data}T00:00:00Z`) + dias * UM_DIA_MS;
  return new Date(ms).toISOString().slice(0, 10);
}

export function formatarData(data) {
  const [ano, mes, dia] = data.split('-');
  return `${dia}/${mes}/${ano}`;
}
