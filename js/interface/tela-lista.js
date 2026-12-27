import { calcularServico, valorPrincipal } from '../calculos.js';
import { formatarData } from '../datas.js';
import { formatarCentavos } from '../numeros.js';
import { agruparServicos, estaAtrasado, SITUACAO, ultimaVisita } from '../servicos.js';
import { el, link, titulo } from './dom.js';
import { etiqueta, etiquetaDeAlerta } from './pecas.js';

const ABAS = [
  { situacao: SITUACAO.NAO_INICIADO, nome: 'Não iniciados' },
  { situacao: SITUACAO.EM_ANDAMENTO, nome: 'Em andamento' },
  { situacao: SITUACAO.CONCLUIDO, nome: 'Concluídos' },
];

// Ficam fora da tela para a lista voltar como estava.
let abaAtual = SITUACAO.EM_ANDAMENTO;
let busca = '';

export function lembrarAba(situacao) {
  abaAtual = situacao;
}

export function telaLista({ estado, hoje }) {
  const campoBusca = el('input', {
    type: 'search', id: 'busca', autocomplete: 'off',
    aoinput: () => { busca = campoBusca.value; atualizar(); },
  });
  campoBusca.value = busca;

  const botoes = ABAS.map(({ situacao, nome }, indice) => {
    const quantidade = el('span');
    const elemento = el('button', {
      type: 'button', role: 'tab', class: 'aba', id: `aba-${situacao}`, 'aria-controls': 'painel',
      aoclick: () => escolher(indice),
      aokeydown: (evento) => {
        const destino = {
          ArrowLeft: indice - 1, ArrowRight: indice + 1, Home: 0, End: ABAS.length - 1,
        }[evento.key];
        if (destino === undefined) return;
        evento.preventDefault();
        escolher((destino + ABAS.length) % ABAS.length);
      },
    }, el('span', {}, nome), quantidade);
    return { elemento, quantidade };
  });
  const painel = el('div', { role: 'tabpanel', id: 'painel' });

  function escolher(indice) {
    abaAtual = ABAS[indice].situacao;
    atualizar();
    botoes[indice].elemento.focus();
  }

  function atualizar() {
    const { servicos, diariaCentavos } = estado();
    const grupos = agruparServicos(servicos, busca);
    ABAS.forEach(({ situacao }, indice) => {
      const { elemento, quantidade } = botoes[indice];
      const ativa = situacao === abaAtual;
      quantidade.textContent = grupos[situacao].length;
      elemento.setAttribute('aria-selected', String(ativa));
      elemento.tabIndex = ativa ? 0 : -1;
    });
    painel.setAttribute('aria-labelledby', `aba-${abaAtual}`);
    const lista = grupos[abaAtual];
    painel.replaceChildren(lista.length > 0
      ? el('ul', { class: 'lista' }, lista.map((s) => el('li', {}, cartao(s, diariaCentavos, hoje()))))
      : el('p', { class: 'vazio' }, busca.trim()
        ? 'Nenhum serviço encontrado nesta aba.'
        : 'Nenhum serviço nesta aba.'));
  }

  atualizar();
  return {
    titulo: 'Meus serviços',
    elemento: el('div', { class: 'tela' },
      el('div', { class: 'linha' },
        titulo('Meus serviços'),
        link('Novo serviço', 'primario', '#/novo')),
      el('div', { class: 'campo campo-busca' },
        el('label', { for: 'busca' }, 'Buscar por cliente ou objetivo'), campoBusca),
      el('div', { class: 'abas', role: 'tablist', 'aria-label': 'Situação dos serviços' },
        botoes.map(({ elemento }) => elemento)),
      painel),
    atualizar,
  };
}

function cartao(servico, diariaCentavos, hoje) {
  const { alerta, situacao } = calcularServico(servico, diariaCentavos);
  const valor = valorPrincipal(servico, diariaCentavos);
  const atrasado = estaAtrasado(servico, hoje);
  const visita = ultimaVisita(servico);
  const data = situacao === SITUACAO.NAO_INICIADO
    ? ['Data prevista', servico.dataPrevista]
    : ['Última visita', visita?.data];

  return el('article', { class: 'cartao cartao-servico' },
    el('div', {},
      el('p', { class: 'suave' }, servico.cliente),
      el('h2', {}, el('a', { href: `#/servico/${servico.id}`, 'data-foco': servico.id }, servico.objetivo))),
    (atrasado || alerta) && el('div', { class: 'acoes' },
      atrasado && etiqueta('Atrasado', 'alerta'),
      etiquetaDeAlerta(alerta)),
    situacao !== SITUACAO.CONCLUIDO && el('dl', { class: 'par' },
      el('dt', {}, 'Próximo passo'),
      el('dd', {}, servico.proximoPasso || 'Não definido')),
    el('dl', { class: 'cartao-rodape' },
      par(data[0], data[1] ? formatarData(data[1]) : 'Sem data'),
      valor.centavos === null
        ? par('Preço combinado', valor.rotulo)
        : par(situacao === SITUACAO.CONCLUIDO ? 'Total cobrado' : valor.rotulo, formatarCentavos(valor.centavos))));
}

const par = (rotulo, valor) => el('div', { class: 'par' }, el('dt', {}, rotulo), el('dd', {}, valor));
