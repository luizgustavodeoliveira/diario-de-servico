// Regras de uso comuns às duas implementações da camada de dados.

import { podeConcluir, ultimaVisita } from '../servicos.js';
import { ErroDeValidacao } from './validacao.js';

export function achar(lista, id) {
  const item = lista.find((candidato) => candidato.id === id);
  if (!item) throw new ErroDeValidacao('Registro não encontrado.');
  return item;
}

export function acharAberto(servicos, id) {
  const servico = achar(servicos, id);
  if (servico.concluidoEm) {
    throw new ErroDeValidacao('Serviço concluído. Use "Reabrir serviço" para corrigir.');
  }
  return servico;
}

export function exigirQuePossaConcluir(servico) {
  if (!podeConcluir(servico)) {
    throw new ErroDeValidacao('Para concluir, registre uma visita e defina o preço.');
  }
}

// Diz se gravar esta visita deve trocar o próximo passo do serviço. Recebe o serviço
// como está antes da gravação. Não troca se a visita não for a mais recente, nem se
// a edição não mexeu nesse campo (ele pode ter sido alterado depois, no serviço).
export function mudaProximoPasso(servico, visita) {
  const anterior = servico.visitas.find(({ id }) => id === visita.id);
  if (anterior?.proximoPasso === visita.proximoPasso) return false;
  const outras = servico.visitas.filter(({ id }) => id !== visita.id);
  return ultimaVisita({ visitas: [...outras, visita] }) === visita;
}
