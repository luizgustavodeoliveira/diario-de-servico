// Criação de elementos. Texto sempre vira nó de texto, nunca HTML.

export function el(tag, atributos = {}, ...filhos) {
  const elemento = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos)) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (nome.startsWith('ao')) elemento.addEventListener(nome.slice(2), valor);
    else elemento.setAttribute(nome, valor === true ? '' : valor);
  }
  elemento.append(...filhos.flat().filter((filho) => filho !== null && filho !== undefined && filho !== false));
  return elemento;
}

// "foco" identifica o botão para o foco voltar a ele depois de a tela ser refeita.
export function botao(texto, estilo, aoClicar, { foco, rotulo } = {}) {
  return el('button', {
    type: 'button', class: `botao botao-${estilo}`, aoclick: aoClicar,
    'data-foco': foco, 'aria-label': rotulo,
  }, texto);
}

export function link(texto, estilo, href, { foco, rotulo } = {}) {
  return el('a', { class: `botao botao-${estilo}`, href, 'data-foco': foco, 'aria-label': rotulo }, texto);
}

export function titulo(texto) {
  return el('h1', { tabindex: '-1' }, texto);
}

export function iconeDeAviso() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icone');
  svg.setAttribute('aria-hidden', 'true');
  const traco = document.createElementNS(ns, 'path');
  traco.setAttribute('d', 'M12 3 2 21h20L12 3Zm0 7v5m0 3v.01');
  traco.setAttribute('fill', 'none');
  traco.setAttribute('stroke', 'currentColor');
  traco.setAttribute('stroke-width', '2');
  traco.setAttribute('stroke-linecap', 'round');
  traco.setAttribute('stroke-linejoin', 'round');
  svg.append(traco);
  return svg;
}

export function focar(chave) {
  const alvo = chave && document.querySelector(`[data-foco="${CSS.escape(chave)}"]`);
  (alvo || document.querySelector('main h1'))?.focus();
}

let relogioDoAviso;
export function avisar(mensagem, duracao = 4000) {
  const aviso = document.getElementById('aviso');
  aviso.textContent = mensagem;
  clearTimeout(relogioDoAviso);
  relogioDoAviso = setTimeout(() => { aviso.textContent = ''; }, duracao);
}
