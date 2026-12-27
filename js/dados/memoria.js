// Camada de dados da demonstração: tudo em memória, sem rede.
//
// Interface comum às duas implementações (a do Firebase chega na etapa 3):
//   observar(aoMudar) -> cancelar    aoMudar recebe { diariaCentavos, servicos }
//   definirDiaria(centavos)
//   criarServico(campos) -> id       atualizarServico(id, campos)
//   concluirServico(id)              reabrirServico(id)      excluirServico(id)
//   registrarVisita(servicoId, campos) -> id
//   atualizarVisita(servicoId, id, campos)      excluirVisita(servicoId, id)
//   adicionarMaterial(servicoId, campos) -> id
//   atualizarMaterial(servicoId, id, campos)    excluirMaterial(servicoId, id)
//
// Nenhum método devolve promessa: a tela é liberada na hora, sem esperar servidor.

import { hojeEmSaoPaulo } from '../datas.js';
import { podeConcluir, ultimaVisita } from '../servicos.js';
import {
  ErroDeValidacao, mudancasMaterial, mudancasServico, mudancasVisita,
  novaVisita, novoMaterial, novoServico, validarDiaria,
} from './validacao.js';

export function criarDadosEmMemoria(inicial, { hoje = hojeEmSaoPaulo } = {}) {
  const estado = structuredClone(inicial);
  const observadores = new Set();
  let sequencia = 0;

  const novoId = () => `memoria-${++sequencia}`;
  const copia = () => structuredClone(estado);
  // criadoEm só desempata a ordem; a sequência evita dois registros no mesmo instante.
  const agora = () => Date.now() + sequencia;

  function avisar() {
    for (const aoMudar of observadores) aoMudar(copia());
  }

  function achar(lista, id) {
    const item = lista.find((candidato) => candidato.id === id);
    if (!item) throw new ErroDeValidacao('Registro não encontrado.');
    return item;
  }

  function acharAberto(id) {
    const servico = achar(estado.servicos, id);
    if (servico.concluidoEm) {
      throw new ErroDeValidacao('Serviço concluído. Use "Reabrir serviço" para corrigir.');
    }
    return servico;
  }

  function remover(lista, id) {
    lista.splice(lista.indexOf(achar(lista, id)), 1);
  }

  return {
    observar(aoMudar) {
      observadores.add(aoMudar);
      aoMudar(copia());
      return () => observadores.delete(aoMudar);
    },

    definirDiaria(centavos) {
      estado.diariaCentavos = validarDiaria(centavos);
      avisar();
    },

    criarServico(campos) {
      const servico = {
        ...novoServico(campos),
        id: novoId(),
        criadoEm: agora(),
        concluidoEm: null,
        diariaSalvaCentavos: null,
        visitas: [],
        materiais: [],
      };
      estado.servicos.push(servico);
      avisar();
      return servico.id;
    },

    atualizarServico(id, campos) {
      Object.assign(acharAberto(id), mudancasServico(campos));
      avisar();
    },

    concluirServico(id) {
      const servico = acharAberto(id);
      if (!podeConcluir(servico)) {
        throw new ErroDeValidacao('Para concluir, registre uma visita e defina o preço.');
      }
      servico.concluidoEm = hoje();
      servico.diariaSalvaCentavos = estado.diariaCentavos;
      avisar();
    },

    reabrirServico(id) {
      const servico = achar(estado.servicos, id);
      servico.concluidoEm = null;
      servico.diariaSalvaCentavos = null;
      avisar();
    },

    excluirServico(id) {
      remover(estado.servicos, id);
      avisar();
    },

    registrarVisita(servicoId, campos) {
      const servico = acharAberto(servicoId);
      const visita = { ...novaVisita(campos), id: novoId(), criadoEm: agora() };
      servico.visitas.push(visita);
      // Uma visita antiga lançada depois não troca o próximo passo atual.
      if (ultimaVisita(servico) === visita) servico.proximoPasso = visita.proximoPasso;
      avisar();
      return visita.id;
    },

    atualizarVisita(servicoId, id, campos) {
      const servico = acharAberto(servicoId);
      const visita = achar(servico.visitas, id);
      Object.assign(visita, mudancasVisita(campos));
      if ('proximoPasso' in campos && ultimaVisita(servico) === visita) {
        servico.proximoPasso = visita.proximoPasso;
      }
      avisar();
    },

    excluirVisita(servicoId, id) {
      remover(acharAberto(servicoId).visitas, id);
      avisar();
    },

    adicionarMaterial(servicoId, campos) {
      const servico = acharAberto(servicoId);
      const material = { ...novoMaterial(campos), id: novoId(), criadoEm: agora() };
      servico.materiais.push(material);
      avisar();
      return material.id;
    },

    atualizarMaterial(servicoId, id, campos) {
      Object.assign(achar(acharAberto(servicoId).materiais, id), mudancasMaterial(campos));
      avisar();
    },

    excluirMaterial(servicoId, id) {
      remover(acharAberto(servicoId).materiais, id);
      avisar();
    },
  };
}
