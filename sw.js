// Faz o site abrir sem sinal. Guarda só os arquivos do site e, para quem entrou
// com conta, o código do Firebase. Os dados dos serviços ficam com o Firestore.
//
// Responde primeiro com a cópia guardada e baixa a versão nova em segundo plano:
// uma atualização publicada aparece na abertura seguinte.

const CACHE_SITE = 'diario-de-servico-site';
const CACHE_SDK = 'diario-de-servico-sdk';
const SDK = 'https://www.gstatic.com/firebasejs/';

// Todo arquivo que o site usa precisa estar aqui; "npm test" confere.
const ARQUIVOS = [
  './',
  'css/estilo.css',
  'fontes/inter.woff2',
  'icone.svg',
  'js/app.js',
  'js/calculos.js',
  'js/dados/demonstracao.js',
  'js/dados/firebase.js',
  'js/dados/memoria.js',
  'js/dados/operacoes.js',
  'js/dados/validacao.js',
  'js/datas.js',
  'js/exportacao.js',
  'js/firebase-config.js',
  'js/interface/dialogo.js',
  'js/interface/dom.js',
  'js/interface/formulario.js',
  'js/interface/pecas.js',
  'js/interface/tela-lista.js',
  'js/interface/tela-servico.js',
  'js/interface/telas-formulario.js',
  'js/numeros.js',
  'js/servicos.js',
  'js/tema.js',
];

self.addEventListener('install', (evento) => {
  self.skipWaiting();
  evento.waitUntil(baixarSite());
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  if (request.method !== 'GET') return;
  if (request.url.startsWith(SDK)) {
    evento.respondWith(responderSdk(request));
    return;
  }

  const base = self.registration.scope;
  const endereco = request.url.split(/[?#]/)[0];
  if (request.mode === 'navigate') {
    if (endereco !== base && endereco !== `${base}index.html`) return;
    evento.respondWith(responderSite('./', request));
    evento.waitUntil(baixarSite().catch(() => {})); // sem internet, fica a cópia atual
  } else if (endereco.startsWith(base)) {
    evento.respondWith(responderSite(endereco, request));
  }
});

// Só troca os arquivos depois de baixar todos por inteiro. Se o sinal cair no
// meio, a versão guardada continua completa.
async function baixarSite() {
  const baixados = await Promise.all(ARQUIVOS.map(async (caminho) => {
    const resposta = await fetch(caminho, { cache: 'no-cache' });
    if (!resposta.ok) throw new Error(`${caminho}: ${resposta.status}`);
    return [caminho, new Response(await resposta.blob(), { headers: resposta.headers })];
  }));
  const cache = await caches.open(CACHE_SITE);
  await Promise.all(baixados.map(([caminho, resposta]) => cache.put(caminho, resposta)));
}

async function responderSite(chave, request) {
  const cache = await caches.open(CACHE_SITE);
  return (await cache.match(chave)) ?? fetch(request);
}

// O endereço do SDK inclui a versão, então o conteúdo nunca muda.
async function responderSdk(request) {
  const cache = await caches.open(CACHE_SDK);
  const guardada = await cache.match(request.url);
  if (guardada) return guardada;
  const resposta = await fetch(request);
  if (resposta.ok) {
    const versao = request.url.slice(0, request.url.lastIndexOf('/') + 1);
    for (const antiga of await cache.keys()) {
      if (!antiga.url.startsWith(versao)) await cache.delete(antiga);
    }
    await cache.put(request.url, resposta.clone());
  }
  return resposta;
}
