// Os números da fase Mestre de Rapa, todos aqui, para se afinarem sem procurar pelo código. As contas que os usam estão em fame.js, offers.js, asking.js e job.js.

// ---------- A META ----------
export const META_SAIR_DAS_RAPAS = 100000000; // Kz juntos pelo mestre: daí em diante as propostas são de barcos

// ---------- FAMA (0 a 100, vai sempre com o jogador) ----------
export const FAMA = {
  inicio: 0,
  /** Os nomes e a partir de que fama se tem cada um. */
  nomes: [
    { nome: 'Por confirmar', desde: 0 },
    { nome: 'Conhecido', desde: 15 },
    { nome: 'Respeitado', desde: 45 },
    { nome: 'Nome feito', desde: 80 },
  ],
  sobeLanceBom: [2, 4],  // do lanço que só chega a bom ao que enche a cuba
  sobeLanceNormal: 0.5,
  sobeLanceFraco: 0,
  desceEstrago: 3,       // rede rasgada ou guincho avariado, por lanço
  desceBatida: 1,        // bater com o barco ou encalhar
};

// ---------- O QUE É UM LANÇO BOM (caixas do lanço a dividir pelas que cabem a bordo) ----------
export const LANCO = {
  bom: 0.4,     // daqui para cima
  fraco: 0.12,  // daqui para baixo, ou vazio
};

// ---------- RESPEITO (0 a 100, também vai sempre com o jogador: os feitos ficam registados) ----------
export const RESPEITO = {
  inicio: 20,
  nomes: [
    { nome: 'Baixo', desde: 0 },
    { nome: 'Médio', desde: 35 },
    { nome: 'Bom', desde: 60 },
    { nome: 'Muito bom', desde: 85 },
  ],
  sobeLanceBom: 4,
  sobeLanceNormal: 1,
  desceLanceFraco: 2,
  desceEstrago: 6,
  desceBatida: 3,
  descePedidoAceite: [3, 10], // do pedido mais barato ao mais caro
  desceInsistir: 5,
};

// ---------- PROPOSTAS ----------
export const PROPOSTAS = {
  duasNoComeco: 0.75,      // chance de um jogo novo abrir com 2 propostas, em vez de 1
  chanceLanceBom: 0.15,    // de um lanço bom trazer uma proposta
  maisPorSeguido: 0.12,    // a mais por cada lanço bom seguido antes deste
  chanceMaxima: 0.6,
  seguidosParaMelhor: 3,   // lanços bons seguidos: daí em diante vem sempre a melhor que a fama deixa
  chanceDaMelhor: 0.5,     // antes disso
  diasFriosLanceFraco: 2,  // sem propostas novas
  diasFriosEstrago: 4,
  maximoAbertas: 3,
  diasDeValidade: 10,
  // Procurar por iniciativa própria:
  diasEntreProcuras: 1,
  chanceDeEncontrar: 0.6,
  seguidosParaProcurar: 2, // com menos lanços bons seguidos, só se encontra igual ou pior
  maximoBarcos: 4,         // propostas de barco guardadas
};

/**
 * As rapas, da mais fraca à melhor. A fama escolhe: Por confirmar só vê a primeira; cada nome abre a seguinte.
 * transporte: calha um destes, por igual: 'uma' ou 'duas' cubas sem dourado, 'dourado' sem cubas, ou 'completa'. guincho, motor e arte: estados possíveis (ver ESTADOS). falta: vem sempre com uma falta. extras: coisas boas que traz.
 */
export const RAPAS = [
  { transporte: ['uma', 'uma', 'duas', 'dourado'], guincho: [0], motor: [1, 3], arte: [1], falta: true, extras: 0 },
  { transporte: ['duas', 'dourado', 'dourado'], guincho: [1], motor: [1, 2, 3], arte: [1, 2], falta: true, extras: 0 },
  { transporte: ['dourado', 'completa'], guincho: [2], motor: [2, 3], arte: [2], falta: false, extras: 1 },
  { transporte: ['completa'], guincho: [3], motor: [3], arte: [3], falta: false, extras: 2 },
];
/** Quem leva o peixe, e quantas caixas cabem. Ou há dourado, ou há cubas; só uma rapa completa tem as duas coisas, e aí o peixe vai no dourado. */
export const CARGA = {
  umaCuba: [55, 60],
  cubaMaior: [40, 45],   // quando são duas
  cubaMenor: [30, 35],
  dourado: [115, 115],
};
export const PASSO_DA_CUBA = 5; // caixas

/** Os quatro estados. gasto: parte da vida das peças que já se foi; casco: % que resta; ate e cascoAte: até onde se diz esse nome. */
export const ESTADOS = [
  { nome: 'velho', gasto: [0.8, 1.15], ate: 0.25, casco: [50, 58], cascoAte: 65 },
  { nome: 'usado', gasto: [0.45, 0.65], ate: 0.6, casco: [70, 78], cascoAte: 82 },
  { nome: 'bom', gasto: [0.15, 0.35], ate: 0.88, casco: [87, 92], cascoAte: 96 },
  { nome: 'novo', gasto: [0, 0], ate: 1, casco: [100, 100], cascoAte: 100 },
];

/** A única palavra que o cartão mostra. Conta: a média do guincho, do motor e da arte (0 velho, 1 usado, 2 bom, 3 novo), menos o que lhe falta. */
export const ESTADO_GERAL = {
  descePorFalta: 0.3,
  nomes: [
    { nome: 'Ruim', desde: -Infinity },
    { nome: 'Normal', desde: 1 },
    { nome: 'Bom', desde: 1.9 },
    { nome: 'Novo', desde: 2.9 },
  ],
};

// ---------- PEDIDOS AO DONO ----------
export const PEDIDOS = {
  base: 0.25,        // chance de ele aceitar, antes do resto
  fama: 0.35,        // o que soma a fama toda
  respeito: 0.3,     // o que soma o respeito todo
  falta: 0.45,       // o que soma uma coisa que falta de todo
  preco: 0.5,        // o que tira a coisa mais cara
  minimo: 0.03,
  maximo: 0.95,
  precoBarato: 2000,    // Kz: até aqui o preço não pesa
  precoCaro: 1500000,   // Kz: daqui para cima pesa tudo
  caroDemais: 0.55,     // peso do preço a partir do qual diz que é caro
  aindaServe: 0.4,      // falta abaixo da qual diz que ainda serve
  diasParaRepetir: 3,   // pedir o mesmo antes disto é insistir
};
/** Falta que faz cada coisa, de 0 a 1. Nas peças que se gastam é o que já se gastou. */
export const FALTA = {
  pecasDaRede: [1, 0.8, 0.5, 0.2, 0.2, 0.05], // com 0, 1, 2... guardadas
  melhoria: 0.1,      // sonda, luzes e bidões grandes, com o barco a trabalhar
  reserva: 0.3,       // bidão de 20 L
  maquinaNova: 0.6,   // vezes o que a velha já gastou
  redeNova: 0.15,     // com a rede inteira
  redePorRasgo: 0.15, // a mais por cada grau de rasgo
  casco: 0.02,        // por cada % estragado
  barcoNovo: 0.007,   // por cada % estragado
};
