import { calcularServico, materialSemValor, totalDoMaterial } from '../calculos.js';
import { LIMITES } from '../dados/validacao.js';
import { formatarData } from '../datas.js';
import { formatarCentavos, formatarQuantidade } from '../numeros.js';
import { estaAtrasado, ordenarVisitas, podeConcluir, SITUACAO } from '../servicos.js';
import { confirmar, perguntar } from './dialogo.js';
import { avisar, botao, el, link, titulo } from './dom.js';
import {
  avisoIncompleto, descreverDiaria, etiqueta, nota, notaDeAlerta,
} from './pecas.js';
import { lembrarAba } from './tela-lista.js';

const NOMES = {
  [SITUACAO.NAO_INICIADO]: 'Não iniciado',
  [SITUACAO.EM_ANDAMENTO]: 'Em andamento',
  [SITUACAO.CONCLUIDO]: 'Concluído',
};

export function telaServico({ dados, estado, hoje, irPara }, id) {
  const buscar = () => estado().servicos.find((servico) => servico.id === id);
  if (!buscar()) return null;

  const raiz = el('div', { class: 'tela' });
  // Criado uma vez só: refazer a tela não apaga o que está sendo digitado.
  const formularioLevar = criarFormularioLevar((nome) => dados.adicionarMaterial(id, { nome }));

  function atualizar() {
    const servico = buscar();
    if (!servico) {
      irPara('#/');
      return;
    }
    const calculo = calcularServico(servico, estado().diariaCentavos);
    const concluido = calculo.situacao === SITUACAO.CONCLUIDO;
    const acoes = criarAcoes({ dados, servico, calculo, diariaCentavos: estado().diariaCentavos });
    lembrarAba(calculo.situacao);
    raiz.classList.toggle('tela-com-barra', !concluido);
    raiz.replaceChildren(...[
      cabecalho(servico, calculo.situacao, hoje(), acoes),
      // No celular as colunas se empilham nesta mesma ordem.
      el('div', { class: 'colunas' },
        el('div', { class: 'coluna' },
          concluido ? resumoFinal(calculo) : levar(servico, formularioLevar, acoes),
          !concluido && proximoPasso(servico, acoes),
          !concluido && valores(servico, calculo, acoes)),
        el('div', { class: 'coluna' },
          materiais(servico, concluido, acoes),
          servico.observacoes && secao('Observações', el('p', { class: 'texto-livre' }, servico.observacoes)),
          historico(servico, concluido))),
      encerramento(servico, concluido, acoes),
      !concluido && el('div', { class: 'barra-fixa' },
        link('Registrar visita', 'primario', `#/servico/${id}/visita`, { foco: 'visita' })),
    ].filter(Boolean));
  }

  atualizar();
  return { titulo: buscar().objetivo, elemento: raiz, atualizar };
}

function secao(nome, ...conteudo) {
  return el('section', { class: 'cartao' }, el('h2', {}, nome), ...conteudo);
}

function cabecalho(servico, situacao, hoje, acoes) {
  const atrasado = estaAtrasado(servico, hoje);
  return el('div', { class: 'cabecalho' },
    el('a', { class: 'link-toque', href: '#/' }, 'Voltar para Meus serviços'),
    el('div', {}, titulo(servico.objetivo), el('p', { class: 'suave' }, servico.cliente)),
    el('div', { class: 'acoes' },
      etiqueta(NOMES[situacao]),
      atrasado && etiqueta('Atrasado', 'alerta')),
    servico.dataPrevista && el('p', {}, `Início previsto: ${formatarData(servico.dataPrevista)}`),
    servico.concluidoEm && el('p', {}, `Concluído em: ${formatarData(servico.concluidoEm)}`),
    situacao !== SITUACAO.CONCLUIDO && el('div', { class: 'acoes' },
      atrasado && botao('Remarcar', 'secundario', acoes.remarcar, { foco: 'remarcar' }),
      link('Editar serviço', 'secundario', `#/servico/${servico.id}/editar`, { foco: 'editar' })));
}

function levar(servico, formulario, acoes) {
  const itens = servico.materiais.filter((material) => !material.usado);
  return el('section', { class: 'cartao destaque' },
    el('h2', {}, 'Levar na próxima visita'),
    itens.length > 0
      ? el('ul', { class: 'itens' }, itens.map((material) => el('li', { class: 'linha' },
        el('div', { class: 'item-texto' }, material.nome, material.extra && el('p', { class: 'ajuda' }, 'Cobrar à parte')),
        el('div', { class: 'acoes' },
          botao('Usei', 'secundario', () => acoes.usarMaterial(material),
            { foco: `usar-${material.id}`, rotulo: `Usei: ${material.nome}` }),
          botao('Editar', 'secundario', () => acoes.editarMaterial(material),
            { foco: `material-${material.id}`, rotulo: `Editar: ${material.nome}` })))))
      : el('p', { class: 'suave' }, 'Nada anotado para levar.'),
    formulario);
}

function criarFormularioLevar(aoAdicionar) {
  const erro = el('p', { class: 'erro', id: 'erro-levar' });
  const campo = el('input', {
    type: 'text', id: 'levar', maxlength: LIMITES.nome, autocomplete: 'off',
    'data-foco': 'levar', 'aria-describedby': 'erro-levar',
  });
  return el('form', {
    class: 'adicionar',
    novalidate: true,
    aosubmit: (evento) => {
      evento.preventDefault();
      const nome = campo.value.trim();
      erro.textContent = nome ? '' : 'Digite o nome do item.';
      campo.setAttribute('aria-invalid', String(!nome));
      if (nome) {
        campo.value = '';
        aoAdicionar(nome);
      }
      campo.focus();
    },
  },
  el('div', { class: 'campo' }, el('label', { for: 'levar' }, 'Novo item'), campo),
  el('button', { type: 'submit', class: 'botao botao-secundario' }, 'Adicionar'),
  erro);
}

function proximoPasso(servico, acoes) {
  return el('section', { class: 'cartao destaque' },
    el('div', { class: 'linha' },
      el('h2', {}, 'Próximo passo'),
      botao('Alterar', 'secundario', acoes.mudarProximoPasso, { foco: 'passo', rotulo: 'Alterar próximo passo' })),
    el('p', { class: servico.proximoPasso ? 'texto-livre' : 'suave' }, servico.proximoPasso || 'Não definido.'));
}

function valores(servico, calculo, acoes) {
  const linhas = calculo.temPreco
    ? [
      conta('Total a cobrar', calculo.totalACobrar, 'principal'),
      conta('Preço combinado', servico.precoCentavos),
      conta('Extras cobrados à parte', calculo.extras),
      conta('Materiais do preço combinado', calculo.materiais - calculo.extras),
      conta('Sobra para a mão de obra', calculo.sobra),
      conta(`Mão de obra mínima (${contarDiarias(calculo.diarias)})`, calculo.maoDeObraMinima),
    ]
    : [
      conta('Cobrar pelo menos', calculo.cobrarPeloMenos, 'principal'),
      conta('Materiais usados', calculo.materiais),
      conta(`Mão de obra mínima (${contarDiarias(calculo.diarias)})`, calculo.maoDeObraMinima),
    ];
  return el('section', { class: 'cartao' },
    el('div', { class: 'linha' },
      el('h2', {}, 'Valores'),
      botao(calculo.temPreco ? 'Alterar preço' : 'Definir preço', 'secundario', acoes.mudarPreco, { foco: 'preco' })),
    !calculo.temPreco && el('p', { class: 'suave' }, 'Sem preço definido.'),
    notaDeAlerta(calculo.alerta),
    calculo.materiaisSemValor > 0 && nota('alerta', avisoIncompleto(calculo.materiaisSemValor)),
    el('dl', { class: 'contas' }, linhas));
}

function resumoFinal(calculo) {
  return secao('Resumo final',
    notaDeAlerta(calculo.alerta),
    calculo.materiaisSemValor > 0 && nota('alerta', avisoIncompleto(calculo.materiaisSemValor)),
    el('dl', { class: 'contas' },
      conta('Total cobrado', calculo.totalACobrar, 'principal'),
      conta('Materiais', calculo.materiais),
      calculo.extras > 0 && conta('Desses, cobrados à parte', calculo.extras),
      el('div', {}, el('dt', {}, 'Diárias'), el('dd', {}, contarDiarias(calculo.diarias))),
      conta('Valor da diária na época', calculo.diariaCentavos),
      conta('Sobrou para a mão de obra', calculo.sobra)));
}

function materiais(servico, concluido, acoes) {
  const usados = servico.materiais.filter((material) => material.usado);
  const naoUsados = servico.materiais.filter((material) => !material.usado);
  return secao('Materiais usados',
    usados.length > 0
      ? el('ul', { class: 'itens' }, usados.map((material) => el('li', { class: 'linha' },
        el('div', { class: 'item-texto' },
          el('p', {}, material.nome),
          el('p', { class: 'suave' }, descreverMaterial(material)),
          material.extra && el('p', { class: 'ajuda' }, 'Cobrar à parte')),
        !concluido && botao('Editar', 'secundario', () => acoes.editarMaterial(material),
          { foco: `material-${material.id}`, rotulo: `Editar: ${material.nome}` }))))
      : el('p', { class: 'suave' }, 'Nenhum material usado ainda.'),
    concluido && naoUsados.length > 0
      && el('p', { class: 'suave' }, `Anotados e não usados: ${naoUsados.map(({ nome }) => nome).join(', ')}`));
}

function descreverMaterial(material) {
  const quantidade = material.quantidadeMilesimos === null
    ? 'Sem quantidade' : formatarQuantidade(material.quantidadeMilesimos);
  const unitario = material.valorUnitarioCentavos === null
    ? 'sem valor' : formatarCentavos(material.valorUnitarioCentavos);
  const conta = `${quantidade} x ${unitario}`;
  return materialSemValor(material) ? conta : `${conta} = ${formatarCentavos(totalDoMaterial(material))}`;
}

function historico(servico, concluido) {
  const visitas = ordenarVisitas(servico.visitas);
  return secao('Histórico',
    visitas.length > 0
      ? el('ul', { class: 'itens' }, visitas.map((visita) => el('li', {},
        el('div', { class: 'linha' },
          el('h3', {}, `${formatarData(visita.data)} · ${descreverDiaria(visita.meiasDiarias)}`),
          !concluido && link('Editar', 'secundario', `#/servico/${servico.id}/visita/${visita.id}`, {
            foco: `visita-${visita.id}`, rotulo: `Editar visita de ${formatarData(visita.data)}`,
          })),
        trecho('O que foi feito', visita.feito),
        trecho('Onde parou', visita.parou),
        trecho('Próximo passo', visita.proximoPasso))))
      : el('p', { class: 'suave' }, 'Nenhuma visita registrada.'));
}

const trecho = (rotulo, texto) => texto && el('div', {},
  el('p', { class: 'ajuda' }, rotulo), el('p', { class: 'texto-livre' }, texto));

function encerramento(servico, concluido, acoes) {
  const falta = servico.visitas.length === 0
    ? 'Para concluir, registre uma visita e defina o preço.'
    : 'Para concluir, defina o preço.';
  return el('div', { class: 'cabecalho' },
    !concluido && !podeConcluir(servico) && el('p', { class: 'suave' }, falta),
    el('div', { class: 'acoes' },
      concluido && botao('Reabrir serviço', 'secundario', acoes.reabrir, { foco: 'reabrir' }),
      podeConcluir(servico) && botao('Concluir serviço', 'secundario', acoes.concluir, { foco: 'concluir' }),
      botao('Excluir serviço', 'perigo', acoes.excluir, { foco: 'excluir' })));
}

function conta(rotulo, centavos, classe) {
  return el('div', { class: classe }, el('dt', {}, rotulo), el('dd', {}, formatarCentavos(centavos)));
}

function contarDiarias(diarias) {
  return `${formatarQuantidade(diarias * 1000)} ${diarias > 1 ? 'diárias' : 'diária'}`;
}

function criarAcoes({ dados, servico, calculo, diariaCentavos }) {
  const { id } = servico;
  const campoQuantidade = (valor) => ({ nome: 'quantidadeMilesimos', tipo: 'quantidade', rotulo: 'Quantidade', valor });
  const campoValor = (valor) => ({ nome: 'valorUnitarioCentavos', tipo: 'dinheiro', rotulo: 'Valor unitário (R$)', valor });
  const campoExtra = (valor) => ({
    nome: 'extra', tipo: 'marcar', rotulo: 'Cobrar à parte', valor, ajuda: 'Para extras fora do preço combinado.',
  });

  return {
    remarcar: () => perguntar({
      titulo: 'Remarcar início',
      campos: [{
        nome: 'dataPrevista', tipo: 'data', rotulo: 'Nova data prevista', valor: servico.dataPrevista, obrigatorio: true,
      }],
      aoSalvar: (valores) => dados.atualizarServico(id, valores),
    }),

    mudarProximoPasso: () => perguntar({
      titulo: 'Próximo passo',
      campos: [{ nome: 'proximoPasso', tipo: 'area', rotulo: 'Próximo passo', valor: servico.proximoPasso }],
      aoSalvar: (valores) => dados.atualizarServico(id, valores),
    }),

    mudarPreco: () => perguntar({
      titulo: 'Preço combinado',
      campos: [{
        nome: 'precoCentavos', tipo: 'dinheiro', rotulo: 'Preço combinado (R$)', valor: servico.precoCentavos,
        ajuda: 'Deixe vazio se ainda não combinou.',
      }],
      aoSalvar: (valores) => dados.atualizarServico(id, valores),
    }),

    usarMaterial: (material) => perguntar({
      titulo: `Usei: ${material.nome}`,
      campos: [
        { ...campoQuantidade(material.quantidadeMilesimos), obrigatorio: true },
        { ...campoValor(material.valorUnitarioCentavos), ajuda: 'Se não souber agora, deixe vazio e complete depois.' },
        campoExtra(material.extra),
      ],
      aoSalvar: (valores) => dados.atualizarMaterial(id, material.id, { ...valores, usado: true }),
    }),

    editarMaterial: (material) => perguntar({
      titulo: 'Editar material',
      campos: [
        { nome: 'nome', tipo: 'texto', rotulo: 'Nome', valor: material.nome, obrigatorio: true, maximo: LIMITES.nome },
        ...(material.usado
          ? [campoQuantidade(material.quantidadeMilesimos), campoValor(material.valorUnitarioCentavos)]
          : []),
        campoExtra(material.extra),
      ],
      aoSalvar: (valores) => dados.atualizarMaterial(id, material.id, valores),
      outras: [
        ...(material.usado ? [{
          texto: 'Não usei: voltar para levar',
          estilo: 'secundario',
          aoClicar: () => dados.atualizarMaterial(id, material.id, {
            usado: false, quantidadeMilesimos: null, valorUnitarioCentavos: null,
          }),
        }] : []),
        {
          texto: 'Excluir material',
          estilo: 'perigo',
          aoClicar: async () => {
            const sim = await confirmar({
              titulo: 'Excluir material?',
              mensagens: [`"${material.nome}" será apagado deste serviço. Não dá para desfazer.`],
              acao: 'Excluir',
              perigo: true,
            });
            if (sim) dados.excluirMaterial(id, material.id);
          },
        },
      ],
    }),

    concluir: async () => {
      const sim = await confirmar({
        titulo: 'Concluir serviço?',
        mensagens: [
          `Total cobrado: ${formatarCentavos(calculo.totalACobrar)}.`,
          ...(calculo.materiaisSemValor > 0 ? [avisoIncompleto(calculo.materiaisSemValor)] : []),
          `O valor da diária (${formatarCentavos(diariaCentavos)}) fica salvo neste serviço. Para corrigir algo depois, será preciso reabrir.`,
        ],
        acao: 'Concluir',
      });
      if (!sim) return;
      dados.concluirServico(id);
      avisar('Serviço concluído.');
    },

    reabrir: async () => {
      const sim = await confirmar({
        titulo: 'Reabrir serviço?',
        mensagens: [
          'Ele volta para "Em andamento" e perde a data de conclusão.',
          `A diária salva (${formatarCentavos(calculo.diariaCentavos)}) deixa de valer. Os cálculos passam a usar a diária das configurações, hoje ${formatarCentavos(diariaCentavos)}.`,
        ],
        acao: 'Reabrir',
      });
      if (!sim) return;
      dados.reabrirServico(id);
      avisar('Serviço reaberto.');
    },

    excluir: async () => {
      const sim = await confirmar({
        titulo: 'Excluir serviço?',
        mensagens: [
          `"${servico.objetivo}", de ${servico.cliente}, será apagado com todas as visitas e materiais.`,
          'Não dá para desfazer.',
        ],
        acao: 'Excluir',
        perigo: true,
      });
      if (!sim) return;
      // A tela volta para a lista sozinha quando o serviço some (veja "atualizar").
      dados.excluirServico(id);
      avisar('Serviço excluído.');
    },
  };
}
