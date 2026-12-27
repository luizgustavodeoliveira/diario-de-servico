// Camada de dados real: mesma interface de memoria.js, sobre o Cloud Firestore.
// Este arquivo só é carregado quando alguém entra com conta.

import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth,
  onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  clearIndexedDbPersistence, collection, connectFirestoreEmulator, deleteDoc, doc,
  initializeFirestore, onSnapshot, persistentLocalCache, persistentMultipleTabManager, query,
  setDoc, terminate, updateDoc, waitForPendingWrites, where, writeBatch,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import { hojeEmSaoPaulo } from '../datas.js';
import {
  achar, acharAberto, exigirQuePossaConcluir, mudaProximoPasso,
} from './operacoes.js';
import {
  ErroDeValidacao, mudancasMaterial, mudancasServico, mudancasVisita,
  novaVisita, novoMaterial, novoServico, validarDiaria,
} from './validacao.js';

const ERROS_DE_LOGIN = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/invalid-email': 'E-mail inválido.',
  'auth/user-disabled': 'Esta conta está desativada.',
  'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos e tente de novo.',
  'auth/network-request-failed': 'Sem internet. Conecte-se e tente de novo.',
};

const traduzir = (erro) =>
  new ErroDeValidacao(ERROS_DE_LOGIN[erro.code] ?? 'Não foi possível continuar. Tente de novo.');

const esperar = (ms) => new Promise((resolver) => { setTimeout(resolver, ms); });

export function conectar({ emuladores = false, ...configuracao }) {
  const app = initializeApp(configuracao);
  const auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  });
  auth.languageCode = 'pt-BR';
  // Guarda no aparelho os dados lidos e as gravações ainda não enviadas.
  const banco = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (emuladores) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(banco, '127.0.0.1', 8080);
  }

  return {
    async usuarioAtual() {
      await auth.authStateReady();
      return auth.currentUser;
    },
    async entrar(email, senha) {
      try {
        return (await signInWithEmailAndPassword(auth, email, senha)).user;
      } catch (erro) {
        throw traduzir(erro);
      }
    },
    async redefinirSenha(email) {
      try {
        await sendPasswordResetEmail(auth, email);
      } catch (erro) {
        // Não revela se o e-mail tem conta.
        if (erro.code !== 'auth/user-not-found') throw traduzir(erro);
      }
    },
    // Apaga também a cópia local, para os dados não ficarem no aparelho.
    async sair() {
      const limpar = terminate(banco).then(() => clearIndexedDbPersistence(banco));
      // Outra aba aberta pode segurar a limpeza; sair não pode ficar preso nisso.
      await Promise.race([limpar.catch(console.error), esperar(3000)]);
      await signOut(auth);
      // O Firestore deixa aqui marcas de coordenação entre abas.
      for (const chave of Object.keys(localStorage)) {
        if (chave.startsWith('firestore_')) localStorage.removeItem(chave);
      }
    },
    aoMudarUsuario: (aoMudar) => onAuthStateChanged(auth, aoMudar),
    abrirDados: (uid, avisos) => abrirDados(banco, uid, avisos),
  };
}

// aoFalhar(mensagem): não há dados para mostrar.
// aoRecusar(): o servidor recusou uma gravação que já aparecia na tela.
// aoMudarPendencia(ha): se há registros que ainda não chegaram ao servidor.
function abrirDados(banco, uid, { aoFalhar, aoRecusar, aoMudarPendencia }) {
  const observadores = new Set();
  const servicos = new Map(); // id -> { campos, visitas: Map, materiais: Map, cancelar }
  const aguardando = new Set(['equipe', 'servicos']);
  let equipe = null; // { id, diariaCentavos }
  let cancelarServicos = () => {};
  let envio = Promise.resolve(); // termina quando tudo que foi gravado chegou ao servidor
  let pendente = false;

  function acompanharEnvio() {
    const este = waitForPendingWrites(banco).then(() => {
      if (envio !== este) return; // houve gravação mais nova
      pendente = false;
      aoMudarPendencia(false);
    }).catch(() => {}); // a conta foi encerrada antes do envio
    envio = este;
    if (!pendente) {
      pendente = true;
      aoMudarPendencia(true);
    }
  }
  acompanharEnvio(); // pode haver registros de quando o site foi fechado sem sinal

  const listaDeServicos = () => [...servicos.values()].map(({ campos, visitas, materiais }) => ({
    ...campos,
    visitas: [...visitas.values()],
    materiais: [...materiais.values()].sort((a, b) => a.criadoEm - b.criadoEm),
  }));
  const estado = () => structuredClone({
    diariaCentavos: equipe.diariaCentavos,
    servicos: listaDeServicos(),
  });

  // Espera a primeira carga completa, para nenhum serviço aparecer sem as visitas.
  function avisar() {
    if (aguardando.size > 0) return;
    for (const aoMudar of observadores) aoMudar(estado());
  }
  function chegou(parte) {
    aguardando.delete(parte);
    avisar();
  }

  function falhar(erro) {
    console.error(erro);
    encerrar();
    aoFalhar('Não foi possível ler os dados da equipe. Recarregue a página para tentar de novo.');
  }

  const cancelarEquipe = onSnapshot(
    query(collection(banco, 'equipes'), where('membros', 'array-contains', uid)),
    (resultado) => {
      const encontrada = equipe
        ? resultado.docs.find(({ id }) => id === equipe.id)
        : resultado.docs[0];
      if (!encontrada) {
        if (resultado.metadata.fromCache) {
          if (!equipe) aoFalhar('Sem internet. Os dados aparecem quando a conexão voltar.');
          return;
        }
        encerrar();
        aoFalhar('Sua conta não está em nenhuma equipe. Peça para ser incluído no console do Firebase.');
        return;
      }
      const primeira = !equipe;
      equipe = { id: encontrada.id, diariaCentavos: encontrada.data().diariaCentavos ?? 0 };
      if (primeira) observarServicos();
      chegou('equipe');
    },
    falhar,
  );

  function observarServicos() {
    cancelarServicos = onSnapshot(refServicos(), (resultado) => {
      const primeiraCarga = aguardando.has('servicos');
      for (const { type, doc: documento } of resultado.docChanges()) {
        const { id } = documento;
        if (type === 'removed') {
          servicos.get(id)?.cancelar();
          servicos.delete(id);
        } else {
          abrirServico(id, { ...documento.data(), id }, primeiraCarga);
        }
      }
      chegou('servicos');
    }, falhar);
  }

  function abrirServico(id, campos, esperar) {
    const existente = servicos.get(id);
    if (existente) {
      existente.campos = campos;
      return;
    }
    const novo = { campos, visitas: new Map(), materiais: new Map(), cancelar: () => {} };
    servicos.set(id, novo);
    const cancelamentos = ['visitas', 'materiais'].map((nome) => {
      const parte = `${id}/${nome}`;
      if (esperar) aguardando.add(parte);
      return onSnapshot(collection(refServico(id), nome), (resultado) => {
        for (const { type, doc: documento } of resultado.docChanges()) {
          if (type === 'removed') novo[nome].delete(documento.id);
          else novo[nome].set(documento.id, { ...documento.data(), id: documento.id });
        }
        chegou(parte);
      }, falhar);
    });
    novo.cancelar = () => {
      for (const cancelar of cancelamentos) cancelar();
      aguardando.delete(`${id}/visitas`);
      aguardando.delete(`${id}/materiais`);
    };
  }

  function encerrar() {
    cancelarEquipe();
    cancelarServicos();
    for (const servico of servicos.values()) servico.cancelar();
    servicos.clear();
    observadores.clear();
  }

  const refEquipe = () => doc(banco, 'equipes', equipe.id);
  const refServicos = () => collection(refEquipe(), 'servicos');
  const refServico = (id) => doc(refServicos(), id);
  const refVisita = (servicoId, id) => doc(refServico(servicoId), 'visitas', id);
  const refMaterial = (servicoId, id) => doc(refServico(servicoId), 'materiais', id);

  // Não espera o servidor: a gravação já aparece na tela e a resposta vem depois.
  function gravar(promessa) {
    promessa.catch((erro) => {
      console.error(erro);
      aoRecusar();
    });
    acompanharEnvio();
  }

  function gravarVisita(servico, visita, gravarNoLote) {
    const lote = writeBatch(banco);
    gravarNoLote(lote);
    if (mudaProximoPasso(servico, visita)) {
      lote.update(refServico(servico.id), { proximoPasso: visita.proximoPasso });
    }
    gravar(lote.commit());
  }

  return {
    encerrar,

    // Dá um instante para um envio em curso terminar antes de responder.
    async temPendencias() {
      await Promise.race([envio, esperar(1500)]);
      return pendente;
    },

    observar(aoMudar) {
      observadores.add(aoMudar);
      if (aguardando.size === 0) aoMudar(estado());
      return () => observadores.delete(aoMudar);
    },

    definirDiaria(centavos) {
      gravar(updateDoc(refEquipe(), { diariaCentavos: validarDiaria(centavos) }));
    },

    criarServico(campos) {
      const referencia = doc(refServicos());
      const servico = {
        ...novoServico(campos), criadoEm: Date.now(), concluidoEm: null, diariaSalvaCentavos: null,
      };
      gravar(setDoc(referencia, servico));
      // Entra na lista já, porque a tela abre o serviço logo em seguida.
      abrirServico(referencia.id, { ...servico, id: referencia.id }, false);
      avisar();
      return referencia.id;
    },

    atualizarServico(id, campos) {
      acharAberto(listaDeServicos(), id);
      gravar(updateDoc(refServico(id), mudancasServico(campos)));
    },

    concluirServico(id) {
      exigirQuePossaConcluir(acharAberto(listaDeServicos(), id));
      gravar(updateDoc(refServico(id), {
        concluidoEm: hojeEmSaoPaulo(), diariaSalvaCentavos: equipe.diariaCentavos,
      }));
    },

    reabrirServico(id) {
      gravar(updateDoc(refServico(id), { concluidoEm: null, diariaSalvaCentavos: null }));
    },

    excluirServico(id) {
      const servico = achar(listaDeServicos(), id);
      const lote = writeBatch(banco);
      for (const visita of servico.visitas) lote.delete(refVisita(id, visita.id));
      for (const material of servico.materiais) lote.delete(refMaterial(id, material.id));
      lote.delete(refServico(id));
      gravar(lote.commit());
    },

    registrarVisita(servicoId, campos) {
      const servico = acharAberto(listaDeServicos(), servicoId);
      const referencia = doc(collection(refServico(servicoId), 'visitas'));
      const visita = { ...novaVisita(campos), criadoEm: Date.now() };
      gravarVisita(servico, { ...visita, id: referencia.id }, (lote) => lote.set(referencia, visita));
      return referencia.id;
    },

    atualizarVisita(servicoId, id, campos) {
      const servico = acharAberto(listaDeServicos(), servicoId);
      const mudancas = mudancasVisita(campos);
      const visita = { ...achar(servico.visitas, id), ...mudancas };
      gravarVisita(servico, visita, (lote) => lote.update(refVisita(servicoId, id), mudancas));
    },

    excluirVisita(servicoId, id) {
      achar(acharAberto(listaDeServicos(), servicoId).visitas, id);
      gravar(deleteDoc(refVisita(servicoId, id)));
    },

    adicionarMaterial(servicoId, campos) {
      acharAberto(listaDeServicos(), servicoId);
      const referencia = doc(collection(refServico(servicoId), 'materiais'));
      gravar(setDoc(referencia, { ...novoMaterial(campos), criadoEm: Date.now() }));
      return referencia.id;
    },

    atualizarMaterial(servicoId, id, campos) {
      achar(acharAberto(listaDeServicos(), servicoId).materiais, id);
      gravar(updateDoc(refMaterial(servicoId, id), mudancasMaterial(campos)));
    },

    excluirMaterial(servicoId, id) {
      achar(acharAberto(listaDeServicos(), servicoId).materiais, id);
      gravar(deleteDoc(refMaterial(servicoId, id)));
    },
  };
}
