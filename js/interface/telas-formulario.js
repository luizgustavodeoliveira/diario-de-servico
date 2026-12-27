// Telas de preenchimento. Não têm "atualizar": uma mudança vinda de outro
// celular não pode apagar o que está sendo digitado.

import { LIMITES } from '../dados/validacao.js';
import { formatarData } from '../datas.js';
import { baixar, montarExportacao } from '../exportacao.js';
import { SITUACAO, situacaoDoServico } from '../servicos.js';
import { confirmar } from './dialogo.js';
import { avisar, botao, el, titulo } from './dom.js';
import { criarFormulario } from './formulario.js';

const tela = (nome, ...conteudo) => ({
  titulo: nome,
  elemento: el('div', { class: 'tela tela-estreita' }, titulo(nome), ...conteudo),
});

const acharAberto = (estado, id) => estado().servicos.find((servico) =>
  servico.id === id && situacaoDoServico(servico) !== SITUACAO.CONCLUIDO);

const camposDoServico = (servico = {}) => [
  { nome: 'cliente', tipo: 'texto', rotulo: 'Cliente', valor: servico.cliente, obrigatorio: true, maximo: LIMITES.nome },
  { nome: 'objetivo', tipo: 'texto', rotulo: 'Objetivo', valor: servico.objetivo, obrigatorio: true, maximo: LIMITES.nome },
  { nome: 'dataPrevista', tipo: 'data', rotulo: 'Data prevista de início', valor: servico.dataPrevista },
  { nome: 'precoCentavos', tipo: 'dinheiro', rotulo: 'Preço combinado (R$)', valor: servico.precoCentavos },
  { nome: 'proximoPasso', tipo: 'area', rotulo: 'Próximo passo', valor: servico.proximoPasso },
  { nome: 'observacoes', tipo: 'area', rotulo: 'Observações', valor: servico.observacoes },
];

export function telaNovoServico({ dados, irPara }) {
  return tela('Novo serviço', criarFormulario({
    campos: camposDoServico(),
    salvar: 'Criar serviço',
    aoSalvar: (valores) => {
      irPara(`#/servico/${dados.criarServico(valores)}`);
      avisar('Serviço criado.');
    },
    aoCancelar: () => irPara('#/'),
  }));
}

export function telaEditarServico({ dados, estado, irPara }, id) {
  const servico = acharAberto(estado, id);
  if (!servico) return null;
  return tela('Editar serviço', criarFormulario({
    campos: camposDoServico(servico),
    aoSalvar: (valores) => {
      dados.atualizarServico(id, valores);
      irPara(`#/servico/${id}`);
      avisar('Serviço salvo.');
    },
    aoCancelar: () => irPara(`#/servico/${id}`),
  }));
}

export function telaVisita({ dados, estado, hoje, irPara }, servicoId, visitaId) {
  const servico = acharAberto(estado, servicoId);
  const visita = servico?.visitas.find(({ id }) => id === visitaId);
  if (!servico || (visitaId && !visita)) return null;

  const voltar = () => irPara(`#/servico/${servicoId}`);
  const passoAtual = !visita && servico.proximoPasso;
  const formulario = criarFormulario({
    campos: [
      { nome: 'data', tipo: 'data', rotulo: 'Data', valor: visita?.data ?? hoje(), obrigatorio: true },
      {
        nome: 'meiasDiarias', tipo: 'escolha', rotulo: 'Tempo', valor: visita?.meiasDiarias, obrigatorio: true,
        opcoes: [{ valor: 1, rotulo: 'Meia diária' }, { valor: 2, rotulo: 'Diária inteira' }],
      },
      { nome: 'feito', tipo: 'area', rotulo: 'O que foi feito', valor: visita?.feito, obrigatorio: true },
      { nome: 'parou', tipo: 'area', rotulo: 'Onde parou', valor: visita?.parou },
      {
        nome: 'proximoPasso', tipo: 'area', rotulo: 'Próximo passo', valor: visita?.proximoPasso,
        ajuda: passoAtual && `O próximo passo anterior será substituído: ${passoAtual}`,
      },
    ],
    salvar: 'Salvar visita',
    aoSalvar: (valores) => {
      if (visita) dados.atualizarVisita(servicoId, visitaId, valores);
      else dados.registrarVisita(servicoId, valores);
      voltar();
      avisar(visita ? 'Visita salva.' : 'Visita registrada.');
    },
    aoCancelar: voltar,
  });

  async function excluir() {
    const unica = servico.visitas.length === 1;
    const sim = await confirmar({
      titulo: 'Excluir visita?',
      mensagens: [
        `A visita de ${formatarData(visita.data)} será apagada. Não dá para desfazer.`,
        ...(unica ? ['É a única visita: o serviço volta para "Não iniciados".'] : []),
      ],
      acao: 'Excluir',
      perigo: true,
    });
    if (!sim) return;
    dados.excluirVisita(servicoId, visitaId);
    voltar();
    avisar('Visita excluída.');
  }

  return tela(visita ? 'Editar visita' : 'Registrar visita',
    el('p', { class: 'suave' }, `${servico.objetivo}, ${servico.cliente}`),
    formulario,
    visita && el('div', { class: 'acoes' }, botao('Excluir visita', 'perigo', excluir, { foco: 'excluir' })));
}

export function telaConfiguracoes({ dados, estado, conta }) {
  return tela('Configurações',
    el('section', { class: 'cartao' }, criarFormulario({
      campos: [{
        nome: 'diaria', tipo: 'dinheiro', rotulo: 'Valor da diária da equipe (R$)',
        valor: estado().diariaCentavos, obrigatorio: true,
        ajuda: 'Vale para os serviços abertos. Os concluídos mantêm a diária da época.',
      }],
      aoSalvar: ({ diaria }) => {
        dados.definirDiaria(diaria);
        avisar('Diária salva.');
      },
    })),
    el('section', { class: 'cartao' },
      el('h2', {}, 'Exportar dados'),
      el('p', {}, 'Baixa um arquivo JSON com todos os serviços, visitas e materiais. Ele contém dados dos clientes: guarde em lugar seguro.'),
      el('div', { class: 'acoes' }, botao('Exportar dados', 'secundario', () => {
        baixar(montarExportacao(estado()));
        avisar('Arquivo gerado.');
      }))),
    conta && el('section', { class: 'cartao' },
      el('h2', {}, 'Conta'),
      el('p', {}, conta.email),
      el('div', { class: 'acoes' }, botao('Sair', 'secundario', conta.sair))));
}

export function telaEntrar({ entrar }) {
  if (!entrar) {
    return tela('Entrar',
      el('p', {}, 'O acesso com conta ainda não foi configurado. Por enquanto, use a demonstração.'),
      el('p', {}, el('a', { class: 'link-toque', href: '#/' }, 'Voltar para a demonstração')));
  }
  return tela('Entrar',
    el('p', { class: 'suave' }, 'Acesso só para a equipe. As contas são criadas por quem administra.'),
    criarFormulario({
      campos: [
        { nome: 'email', tipo: 'email', rotulo: 'E-mail', obrigatorio: true, maximo: 254 },
        { nome: 'senha', tipo: 'senha', rotulo: 'Senha', obrigatorio: true },
      ],
      salvar: 'Entrar',
      aoSalvar: ({ email, senha }) => entrar(email, senha),
    }),
    el('div', {},
      el('p', {}, el('a', { class: 'link-toque', href: '#/senha' }, 'Esqueci minha senha')),
      el('p', {}, el('a', { class: 'link-toque', href: '#/' }, 'Voltar para a demonstração'))));
}

export function telaSenha({ redefinirSenha, irPara }) {
  if (!redefinirSenha) return null;
  const resposta = el('p', { role: 'status' });
  return tela('Esqueci minha senha',
    el('p', {}, 'Enviaremos um link para você escolher uma senha nova.'),
    criarFormulario({
      campos: [{ nome: 'email', tipo: 'email', rotulo: 'E-mail da conta', obrigatorio: true, maximo: 254 }],
      salvar: 'Enviar link',
      aoSalvar: async ({ email }) => {
        resposta.textContent = '';
        await redefinirSenha(email);
        resposta.textContent = 'Se este e-mail tiver uma conta, o link chega em alguns minutos. Confira também a caixa de spam.';
      },
      aoCancelar: () => irPara('#/entrar'),
    }),
    resposta);
}
