// Dados fictícios da demonstração. Nenhum nome ou valor é de cliente real.
// As datas são calculadas a partir de hoje, para a demonstração não envelhecer.

import { somarDias } from '../datas.js';
import { novaVisita, novoMaterial, novoServico } from './validacao.js';

const MEIA = 1;
const INTEIRA = 2;

export function dadosDaDemonstracao(hoje) {
  const dia = (deslocamento) => somarDias(hoje, deslocamento);
  let ordem = 0;

  const visita = (deslocamento, meiasDiarias, feito, parou, proximoPasso) => ({
    ...novaVisita({ data: dia(deslocamento), meiasDiarias, feito, parou, proximoPasso }),
    id: `demo-visita-${++ordem}`,
    criadoEm: ordem,
  });
  const material = (campos) => ({
    ...novoMaterial(campos),
    id: `demo-material-${++ordem}`,
    criadoEm: ordem,
  });
  const levar = (nome) => material({ nome });
  const usado = (nome, quantidadeMilesimos, valorUnitarioCentavos, extra = false) =>
    material({ nome, usado: true, quantidadeMilesimos, valorUnitarioCentavos, extra });
  const servico = (id, { visitas = [], materiais = [], ...campos }, conclusao = {}) => ({
    ...novoServico(campos),
    concluidoEm: null,
    diariaSalvaCentavos: null,
    ...conclusao,
    id,
    criadoEm: ++ordem,
    visitas,
    materiais,
  });

  return {
    diariaCentavos: 25_000,
    servicos: [
      servico('demo-nao-iniciado', {
        cliente: 'Padaria Pão Dourado',
        objetivo: 'Instalar 4 câmeras no salão e no caixa',
        dataPrevista: dia(3),
        precoCentavos: 140_000,
        proximoPasso: 'Confirmar o ponto de energia perto do caixa',
        materiais: [levar('Câmera dome'), levar('Fonte 12 V 5 A'), levar('Escada de 5 degraus')],
      }),

      servico('demo-saudavel', {
        cliente: 'Condomínio Jardim das Acácias',
        objetivo: 'Trocar o gravador e 6 câmeras da garagem',
        dataPrevista: dia(-13),
        precoCentavos: 280_000,
        proximoPasso: 'Instalar as 2 câmeras da rampa e ajustar os ângulos',
        visitas: [
          visita(-12, INTEIRA, 'Passagem dos cabos da garagem', 'Cabos prontos até a rampa',
            'Trocar o gravador'),
          visita(-4, INTEIRA, 'Gravador trocado e 4 câmeras instaladas', 'Faltam 2 câmeras na rampa',
            'Instalar as 2 câmeras da rampa e ajustar os ângulos'),
        ],
        materiais: [
          usado('Gravador de 8 canais', 1_000, 62_000),
          usado('Cabo coaxial (m)', 87_500, 290),
          usado('Câmera bullet', 4_000, 13_500),
          usado('Nobreak pedido pelo síndico', 1_000, 48_000, true),
          levar('Câmera bullet (2 unidades)'),
          levar('Conectores BNC'),
        ],
      }),

      servico('demo-sem-preco', {
        cliente: 'Marina Exemplo',
        objetivo: 'Consertar a central do portão eletrônico',
        proximoPasso: 'Testar a placa com o motor ligado',
        visitas: [
          visita(-9, MEIA, 'Diagnóstico: relé queimado na placa', 'Placa retirada para conserto',
            'Trocar o relé e testar a placa'),
          visita(-7, MEIA, 'Relé e capacitor trocados', 'Placa reinstalada, sem teste com carga',
            'Testar a placa com o motor ligado'),
        ],
        materiais: [
          usado('Relé 12 V', 2_000, 1_250),
          usado('Capacitor de partida', 1_000, null),
          levar('Multímetro'),
          levar('Controle remoto para teste'),
        ],
      }),

      servico('demo-prejuizo', {
        cliente: 'Mercadinho Boa Praça',
        objetivo: 'Recuperar o sistema de câmeras depois de um raio',
        dataPrevista: dia(-20),
        precoCentavos: 65_000,
        proximoPasso: 'Conversar sobre o preço antes de continuar',
        visitas: [
          visita(-20, INTEIRA, 'Levantamento das câmeras queimadas', '3 câmeras e a fonte sem conserto',
            'Comprar as peças'),
          visita(-15, MEIA, 'Troca da fonte e das câmeras', 'Gravador ainda reinicia sozinho',
            'Conversar sobre o preço antes de continuar'),
        ],
        materiais: [
          usado('Câmera dome', 3_000, 14_900),
          usado('Fonte 12 V 10 A', 1_000, 11_800),
          usado('Protetor contra surtos', 2_000, 6_450),
          levar('Fonte reserva do gravador'),
        ],
      }),

      // A diária salva é menor que a atual para mostrar que o histórico não muda.
      servico('demo-concluido', {
        cliente: 'Escola Pequeno Saber',
        objetivo: 'Instalar interfone com 3 pontos',
        dataPrevista: dia(-41),
        precoCentavos: 98_000,
        observacoes: 'Garantia de 90 dias combinada com a direção.',
        visitas: [
          visita(-40, INTEIRA, 'Passagem dos cabos e fixação dos pontos', 'Falta ligar a central',
            'Ligar a central e testar'),
          visita(-36, MEIA, 'Central ligada e 3 pontos testados', 'Serviço entregue', ''),
        ],
        materiais: [
          usado('Central de interfone', 1_000, 32_000),
          usado('Cabo de 4 vias (m)', 42_500, 310),
          usado('Fechadura elétrica', 1_000, 18_900, true),
        ],
      }, { concluidoEm: dia(-36), diariaSalvaCentavos: 22_000 }),
    ],
  };
}
