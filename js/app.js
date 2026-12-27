import { hojeEmSaoPaulo } from './datas.js';
import { dadosDaDemonstracao } from './dados/demonstracao.js';
import { criarDadosEmMemoria } from './dados/memoria.js';
import { ErroDeValidacao } from './dados/validacao.js';
import { configuracao } from './firebase-config.js';
import { fecharDialogos } from './interface/dialogo.js';
import { avisar, botao, el, focar, titulo } from './interface/dom.js';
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

// Lembra que há uma conta em uso. Sem esta marca, o Firebase nem é carregado.
const CHAVE_CONTA = 'diario-de-servico:conta';

const principal = document.getElementById('tela');
let estadoAtual;
let telaAtual;
let rotaAtual;
let rotaAnterior;
let mudandoDeRota = false;
let rolagemDaLista = 0;
let recado = null; // { titulo, texto, sair } no lugar das telas, sem dados para mostrar
let pararDeObservar = () => {};

const contexto = {
  dados: null,
  conta: null,
  entrar: configuracao && entrar,
  estado: () => estadoAtual,
  hoje: hojeEmSaoPaulo,
  irPara,
};

const lerRota = () => location.hash || '#/';

// Depois de salvar ou cancelar, volta no histórico quando possível. Assim o botão
// "voltar" do celular não reabre um formulário já enviado.
function irPara(rota) {
  if (mudandoDeRota || rota === lerRota()) return;
  mudandoDeRota = true; // a troca é assíncrona; um segundo pedido voltaria duas vezes
  if (rota === rotaAnterior) history.back();
  else location.replace(rota);
}

function telaDeRecado({ titulo: nome, texto, sair }) {
  return {
    titulo: nome,
    elemento: el('div', { class: 'tela tela-estreita' },
      titulo(nome),
      el('p', {}, texto),
      sair && el('div', { class: 'acoes' },
        botao('Recarregar', 'primario', () => location.reload()),
        botao('Sair', 'secundario', sair))),
  };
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

function montarTela(rota) {
  if (recado) return telaDeRecado(recado);
  for (const [padrao, montar] of ROTAS) {
    const partes = padrao.exec(rota);
    if (partes) return montar(contexto, ...partes.slice(1)) ?? telaNaoEncontrada();
  }
  return telaNaoEncontrada();
}

function mostrarTela() {
  const primeiraTela = !telaAtual;
  fecharDialogos();
  telaAtual = montarTela(rotaAtual);
  document.title = `${telaAtual.titulo} · Diário de Serviço`;
  principal.replaceChildren(telaAtual.elemento);
  if (!primeiraTela) focar();
}

function abrirRota() {
  mudandoDeRota = false;
  if (rotaAtual === '#/') rolagemDaLista = window.scrollY;
  rotaAnterior = rotaAtual;
  rotaAtual = lerRota();
  if (contexto.conta && rotaAtual === '#/entrar') {
    irPara('#/');
    return;
  }
  mostrarTela();
  window.scrollTo(0, rotaAtual === '#/' ? rolagemDaLista : 0);
}

function atualizarTela() {
  if (!telaAtual?.atualizar || mudandoDeRota) return;
  const focado = document.activeElement;
  const chave = principal.contains(focado) ? focado.dataset.foco : null;
  telaAtual.atualizar();
  if (chave && !document.querySelector('dialog[open]')) focar(chave);
}

function usarDados(dados) {
  pararDeObservar();
  contexto.dados = dados;
  estadoAtual = undefined;
  pararDeObservar = dados.observar((estado) => {
    estadoAtual = estado;
    if (recado) {
      recado = null;
      mostrarTela();
    } else {
      atualizarTela();
    }
  });
}

function mostrarRecado(novo) {
  recado = novo;
  if (rotaAtual) mostrarTela();
}

function iniciarDemonstracao() {
  document.getElementById('faixa').hidden = false;
  recado = null;
  usarDados(criarDadosEmMemoria(dadosDaDemonstracao(hojeEmSaoPaulo())));
}

let conexao;
async function conectar() {
  conexao ??= (await import('./dados/firebase.js')).conectar(configuracao);
  return conexao;
}

async function entrar(email, senha) {
  try {
    await conectar();
  } catch (erro) {
    console.error(erro);
    throw new ErroDeValidacao('Não foi possível conectar. Confira a internet, recarregue a página e tente de novo.');
  }
  abrirConta(await conexao.entrar(email, senha));
  irPara('#/');
}

function abrirConta(usuario) {
  localStorage.setItem(CHAVE_CONTA, 'sim');
  document.getElementById('faixa').hidden = true;
  mostrarRecado({ titulo: 'Carregando', texto: 'Buscando os serviços da equipe…' });

  const dados = conexao.abrirDados(usuario.uid, {
    aoFalhar: (texto) => mostrarRecado({ titulo: 'Sem dados para mostrar', texto, sair }),
    aoRecusar: () => avisar('Uma alteração não foi aceita pelo servidor e foi desfeita. Confira o registro.', 12_000),
  });
  function sair() {
    dados.encerrar();
    conexao.sair();
  }
  contexto.conta = { email: usuario.email, sair };
  usarDados(dados);

  // Saiu, aqui ou em outra aba: recarregar tira os dados da memória.
  conexao.aoMudarUsuario((atual) => {
    if (atual?.uid === usuario.uid) return;
    if (!atual) localStorage.removeItem(CHAVE_CONTA);
    history.replaceState(null, '', '#/');
    location.reload();
  });
}

async function retomarConta() {
  mostrarRecado({ titulo: 'Carregando', texto: 'Buscando os serviços da equipe…' });
  try {
    const usuario = await (await conectar()).usuarioAtual();
    if (usuario) {
      abrirConta(usuario);
      return;
    }
  } catch (erro) {
    console.error(erro);
    mostrarRecado({
      titulo: 'Sem conexão',
      texto: 'Não foi possível abrir sua conta. Confira a internet e recarregue a página.',
    });
    return;
  }
  localStorage.removeItem(CHAVE_CONTA);
  iniciarDemonstracao();
  history.replaceState(null, '', '#/entrar');
  abrirRota();
}

window.addEventListener('hashchange', abrirRota);
// O dia pode ter virado enquanto o site estava aberto em segundo plano.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) atualizarTela();
});

if (configuracao && localStorage.getItem(CHAVE_CONTA)) retomarConta();
else iniciarDemonstracao();
abrirRota();
