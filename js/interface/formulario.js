// Formulário único do site: monta os campos, lê, valida e mostra os erros.
//
// Campo: { nome, tipo, rotulo, valor, obrigatorio, ajuda, maximo, opcoes }
// Tipos: texto, area, data, dinheiro, quantidade, escolha, marcar, email, senha
// "aoSalvar" pode devolver promessa; enquanto ela não termina, não há novo envio.

import { ErroDeValidacao, LIMITES } from '../dados/validacao.js';
import { lerCentavos, lerQuantidade } from '../numeros.js';
import { botao, el } from './dom.js';

let sequencia = 0;

const TIPO_DO_CONTROLE = { data: 'date', email: 'email', senha: 'password' };
const PREENCHIMENTO = { email: 'username', senha: 'current-password' };

const TEXTO_INICIAL = {
  dinheiro: (centavos) => (centavos / 100).toFixed(2).replace('.', ','),
  quantidade: (milesimos) => String(milesimos / 1000).replace('.', ','),
};

export function criarFormulario({ campos, salvar = 'Salvar', aoSalvar, aoCancelar }) {
  const montados = campos.map(montarCampo);
  const erroGeral = el('p', { class: 'erro', role: 'alert' });

  const enviar = el('button', { type: 'submit', class: 'botao botao-primario' }, salvar);
  let enviando = false;

  async function aoEnviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    erroGeral.textContent = '';
    const valores = {};
    let primeiroErro = null;
    for (const campo of montados) {
      const { valor, erro = '' } = campo.ler();
      campo.mostrarErro(erro);
      if (erro) primeiroErro ??= campo;
      else valores[campo.nome] = valor;
    }
    if (primeiroErro) {
      primeiroErro.controle.focus();
      return;
    }
    try {
      const resposta = aoSalvar(valores);
      if (resposta instanceof Promise) {
        enviando = true;
        enviar.textContent = 'Aguarde…';
        await resposta;
      }
    } catch (erro) {
      if (!(erro instanceof ErroDeValidacao)) throw erro;
      erroGeral.textContent = erro.message;
    } finally {
      enviando = false;
      enviar.textContent = salvar;
    }
  }

  return el('form', { novalidate: true, aosubmit: aoEnviar },
    montados.map((campo) => campo.elemento),
    erroGeral,
    el('div', { class: 'acoes' },
      enviar,
      aoCancelar && botao('Cancelar', 'secundario', aoCancelar)));
}

function montarCampo(campo) {
  const id = `campo-${++sequencia}`;
  const ajuda = campo.ajuda && el('p', { class: 'ajuda', id: `${id}-ajuda` }, campo.ajuda);
  const erro = el('p', { class: 'erro', id: `${id}-erro` });
  const descricao = [ajuda && `${id}-ajuda`, `${id}-erro`].filter(Boolean).join(' ');
  const rotulo = campo.obrigatorio || campo.tipo === 'marcar'
    ? campo.rotulo
    : `${campo.rotulo} (opcional)`;

  if (campo.tipo === 'marcar') {
    const controle = el('input', { type: 'checkbox', checked: campo.valor, 'aria-describedby': descricao });
    return {
      nome: campo.nome,
      controle,
      elemento: el('div', { class: 'campo' }, el('label', { class: 'opcao' }, controle, rotulo), ajuda, erro),
      ler: () => ({ valor: controle.checked }),
      mostrarErro: () => {},
    };
  }

  if (campo.tipo === 'escolha') {
    const radios = campo.opcoes.map(({ valor }) => el('input', {
      type: 'radio', name: id, value: valor, checked: valor === campo.valor, 'aria-describedby': descricao,
    }));
    return {
      nome: campo.nome,
      controle: radios[0],
      elemento: el('fieldset', { class: 'campo' },
        el('legend', {}, rotulo),
        el('div', { class: 'opcoes' }, campo.opcoes.map((opcao, i) =>
          el('label', { class: 'opcao' }, radios[i], opcao.rotulo))),
        ajuda, erro),
      ler() {
        const indice = radios.findIndex((radio) => radio.checked);
        return indice < 0 ? { erro: 'Escolha uma opção.' } : { valor: campo.opcoes[indice].valor };
      },
      mostrarErro: (mensagem) => { erro.textContent = mensagem; },
    };
  }

  const numerico = campo.tipo === 'dinheiro' || campo.tipo === 'quantidade';
  const controle = el(campo.tipo === 'area' ? 'textarea' : 'input', {
    id,
    type: campo.tipo === 'area' ? null : TIPO_DO_CONTROLE[campo.tipo] ?? 'text',
    inputmode: numerico ? 'decimal' : null,
    autocomplete: PREENCHIMENTO[campo.tipo] ?? 'off',
    maxlength: numerico || campo.tipo === 'data' ? null : campo.maximo ?? LIMITES.texto,
    'aria-required': campo.obrigatorio ? 'true' : null,
    'aria-describedby': descricao,
  });
  if (campo.valor !== null && campo.valor !== undefined) {
    controle.value = numerico ? TEXTO_INICIAL[campo.tipo](campo.valor) : campo.valor;
  }

  return {
    nome: campo.nome,
    controle,
    elemento: el('div', { class: 'campo' }, el('label', { for: id }, rotulo), controle, ajuda, erro),
    ler: () => lerTexto(controle, campo),
    mostrarErro(mensagem) {
      erro.textContent = mensagem;
      controle.setAttribute('aria-invalid', String(Boolean(mensagem)));
    },
  };
}

function lerTexto(controle, { tipo, obrigatorio }) {
  // Espaço pode fazer parte da senha.
  const texto = tipo === 'senha' ? controle.value : controle.value.trim();
  // Data digitada pela metade chega como texto vazio; só o navegador sabe que há erro.
  if (controle.validity.badInput) return { erro: 'Data inválida.' };
  if (!texto) {
    if (obrigatorio) return { erro: 'Preencha este campo.' };
    return { valor: tipo === 'texto' || tipo === 'area' ? '' : null };
  }
  if (tipo === 'dinheiro') {
    const valor = lerCentavos(texto);
    if (valor === null) return { erro: 'Digite um valor como 150 ou 150,90.' };
    if (valor > LIMITES.centavos) return { erro: 'Valor alto demais.' };
    return { valor };
  }
  if (tipo === 'quantidade') {
    const valor = lerQuantidade(texto);
    if (!valor) return { erro: 'Digite uma quantidade maior que zero, como 2 ou 12,5.' };
    if (valor > LIMITES.quantidadeMilesimos) return { erro: 'Quantidade alta demais.' };
    return { valor };
  }
  return { valor: texto };
}
