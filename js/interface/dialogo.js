import { botao, el, focar } from './dom.js';
import { criarFormulario } from './formulario.js';

// A promessa só termina depois que o diálogo fechou e o foco voltou à tela.
function abrirDialogo(titulo, montar) {
  return new Promise((resolver) => {
    const focoAnterior = document.activeElement?.dataset.foco;
    let resultado;
    const fechar = (valor) => {
      resultado = valor;
      dialogo.close();
    };
    const dialogo = el('dialog', {
      'aria-labelledby': 'titulo-dialogo',
      aoclose: () => {
        dialogo.remove();
        focar(focoAnterior);
        resolver(resultado);
      },
    }, el('div', { class: 'dialogo-conteudo' },
      el('h2', { id: 'titulo-dialogo' }, titulo),
      montar(fechar)));
    document.body.append(dialogo);
    dialogo.showModal();
  });
}

export function fecharDialogos() {
  for (const dialogo of document.querySelectorAll('dialog[open]')) dialogo.close();
}

export function confirmar({ titulo, mensagens, acao, perigo = false }) {
  return abrirDialogo(titulo, (fechar) => el('div', { class: 'dialogo-conteudo' },
    mensagens.map((mensagem) => el('p', {}, mensagem)),
    el('div', { class: 'acoes' },
      // Cancelar vem primeiro para receber o foco inicial.
      botao('Cancelar', 'secundario', () => fechar(false)),
      botao(acao, perigo ? 'perigo' : 'primario', () => fechar(true)))));
}

// "outras" são ações além de salvar: { texto, estilo, aoClicar }, executadas após fechar.
export async function perguntar({ titulo, campos, salvar, aoSalvar, outras = [] }) {
  const escolhida = await abrirDialogo(titulo, (fechar) => el('div', { class: 'dialogo-conteudo' },
    criarFormulario({
      campos,
      salvar,
      aoSalvar: (valores) => { aoSalvar(valores); fechar(); },
      aoCancelar: () => fechar(),
    }),
    outras.length > 0 && el('div', { class: 'acoes' },
      outras.map((outra) => botao(outra.texto, outra.estilo, () => fechar(outra))))));
  escolhida?.aoClicar();
}
