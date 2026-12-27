// Script comum, carregado antes do CSS, para a página já abrir no tema do aparelho.
(() => {
  const escuro = window.matchMedia('(prefers-color-scheme: dark)');
  const aplicar = () => {
    document.documentElement.dataset.theme = escuro.matches ? 'dark' : 'light';
  };
  aplicar();
  escuro.addEventListener('change', aplicar);
})();
