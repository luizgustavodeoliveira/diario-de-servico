// Cópia dos dados em JSON, com os mesmos campos e unidades usados pelo site.

import { hojeEmSaoPaulo } from './datas.js';

export function montarExportacao({ diariaCentavos, servicos }, agora = new Date()) {
  return {
    nome: `diario-de-servico-${hojeEmSaoPaulo(agora)}.json`,
    conteudo: JSON.stringify({
      formato: 'diario-de-servico',
      versao: 1,
      exportadoEm: agora.toISOString(),
      diariaCentavos,
      servicos,
    }, null, 2),
  };
}

export function baixar({ nome, conteudo }) {
  const endereco = URL.createObjectURL(new Blob([conteudo], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = endereco;
  link.download = nome;
  document.body.append(link);
  link.click();
  link.remove();
  // Alguns celulares só leem o arquivo depois do clique.
  setTimeout(() => URL.revokeObjectURL(endereco), 60_000);
}
