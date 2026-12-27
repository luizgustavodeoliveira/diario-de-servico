import { hojeEmSaoPaulo } from './datas.js';
import { dadosDaDemonstracao } from './dados/demonstracao.js';
import { criarDadosEmMemoria } from './dados/memoria.js';
import { fecharDialogos } from './interface/dialogo.js';
import { el, focar, titulo } from './interface/dom.js';
import { telaLista } from './interface/tela-lista.js';
import { telaServico } from './interface/tela-servico.js';
import {
  telaConfiguracoes, telaEditarServico, telaEntrar, telaNovoServico, telaVisita,
} from './interface/telas-formulario.js';

const ROTAS = [
  [/^#\/$/, telaLista],
  [/^#\/novo$/, telaNovoServico],
  [/^#\/configuracoes$/, telaConfiguracoes],
  [/^#\/entrar$/, telaEntrar],
  [/^#\/servico\/([\w-]+)$/, telaServico],
  [/^#\/servico\/([\w-]+)\/editar$/, telaEditarServico],
  [/^#\/servico\/([\w-]+)\/visita(?:\/([\w-]+))?$/, telaVisita],
];

const principal = document.getElementById('tela');
const dados = criarDadosEmMemoria(dadosDaDemonstracao(hojeEmSaoPaulo()));
let estadoAtual;
let telaAtual;
let rotaAtual;
let rotaAnterior;
let rolagemDaLista = 0;

const contexto = { dados, estado: () => estadoAtual, hoje: hojeEmSaoPaulo, irPara };

const lerRota = () => location.hash || '#/';

// Depois de salvar ou cancelar, volta no histórico quando possível. Assim o botão
// "voltar" do celular não reabre um formulário já enviado.
function irPara(rota) {
  if (rota === rotaAnterior) history.back();
  else location.replace(rota);
}

function telaNaoEncontrada() {
  return {
    titulo: 'Não encontrado',
    elemento: el('div', { class: 'tela' },
      titulo('Não encontrado'),
      el('p', {}, 'Este registro não existe mais ou não pode ser editado.'),
      el('p', {}, el('a', { class: 'link-toque', href: '#/' }, 'Voltar para Meus serviços'))),
  };
}

function abrirRota() {
  const rota = lerRota();
  fecharDialogos();
  if (rotaAtual === '#/') rolagemDaLista = window.scrollY;
  const primeiraTela = rotaAtual === undefined;
  rotaAnterior = rotaAtual;
  rotaAtual = rota;

  telaAtual = null;
  for (const [padrao, montar] of ROTAS) {
    const partes = padrao.exec(rota);
    if (partes) {
      telaAtual = montar(contexto, ...partes.slice(1));
      break;
    }
  }
  telaAtual ??= telaNaoEncontrada();

  document.title = `${telaAtual.titulo} · Diário de Serviço`;
  principal.replaceChildren(telaAtual.elemento);
  if (primeiraTela) return;
  focar();
  window.scrollTo(0, rota === '#/' ? rolagemDaLista : 0);
}

function atualizarTela() {
  if (!telaAtual?.atualizar) return;
  const focado = document.activeElement;
  const chave = principal.contains(focado) ? focado.dataset.foco : null;
  telaAtual.atualizar();
  if (chave && !document.querySelector('dialog[open]')) focar(chave);
}

dados.observar((estado) => {
  estadoAtual = estado;
  atualizarTela();
});
window.addEventListener('hashchange', abrirRota);
// O dia pode ter virado enquanto o site estava aberto em segundo plano.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) atualizarTela();
});
abrirRota();
