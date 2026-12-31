// Quanto peixe dá um lanço, por esta ordem: escalão da nuvem, posição do cerco já com a deriva da corrente, fundura contra a altura da rede e sorte.
// A sonda desenha a nuvem com estes mesmos escalões: mostra o que o lanço pode dar, e não o resultado certo.

// ===== VALORES PARA AFINAR =====
/** Metros: a rede desce da superfície até aqui. */
export const ALTURA_REDE = 26;
/** Caixas do lanço máximo (100%): 4.000 kg. */
export const LANCO_MAXIMO = 160;
/** De quanto a quanto rende cada escalão, em parte do lanço máximo. O limite de cima é também a quantidade de peixe a que se passa ao seguinte. */
export const ESCALOES = {
  solto: [0, 0.1],     // só manchinhas soltas: peixe espalhado, quase nada
  ralo: [0.1, 0.35],   // nuvem rala, só verde: lanço fraco
  medio: [0.35, 0.7],  // nuvem média, verde com amarelo: lanço bom
  denso: [0.7, 1],     // nuvem densa com núcleo amarelo: lanço cheio
};
/** Metros do meio do cerco ao meio do cardume: até ao primeiro rende o topo do escalão; do segundo para lá, o fundo. */
export const POSICAO = { centro: 12, borda: 45 };
/** Metros que se somam a essa distância por cada metro que a rede, em média, foge do círculo certo. */
export const TORTO = 0.5;
/** Cardume fora do cerco: parte do lanço máximo que ainda pode vir. */
export const FORA_DO_CARDUME = [0, 0.03];
/** Quanto do escalão rende a parte da nuvem que anda entre estes metros. Uma nuvem alta apanha várias faixas, e conta a parte que está em cada uma. */
export const FUNDURAS = [
  { de: 0, ate: 5, rende: 0.5 },            // escapa por cima
  { de: 5, ate: 20, rende: 1 },             // lanço limpo
  { de: 20, ate: ALTURA_REDE, rende: 0.5 }, // foge por baixo
];
/** Abaixo da rede quase nada fica: de quanto a quanto do escalão, conforme a sorte. */
export const ABAIXO_DA_REDE = [0, 0.1];
/** Com o fundo mais acima do que a altura da rede, ela fecha tudo; mas se prender, o lanço rende só isto. */
export const REDE_PRESA = 0.5;
/** Quanto a sorte pode tirar, de 0 a 1. */
export const PESO_DA_SORTE = 0.3;
// ===============================

const clamp = (n) => Math.max(0, Math.min(1, n));
const along = ([from, to], x) => clamp((x - from) / (to - from));
const NAMES = Object.keys(ESCALOES);

/** O cerco que a rede fez: o meio, o raio médio e quanto foge do círculo, em m. points: a linha das boias, { x, z }. */
export function ringOf(points) {
  const mean = (list) => list.reduce((sum, n) => sum + n, 0) / list.length;
  const [x, z] = [mean(points.map((p) => p.x)), mean(points.map((p) => p.z))];
  const away = points.map((p) => Math.hypot(p.x - x, p.z - z));
  const radius = mean(away);
  return { x, z, radius, crooked: Math.sqrt(mean(away.map((r) => (r - radius) ** 2))) };
}

/** O escalão deste peixe: 'solto', 'ralo', 'medio' ou 'denso'. boxes: caixas que lá estão. */
export const tierOf = ({ boxes, scattered }) => (scattered ? 'solto' : NAMES.find((name) => boxes / LANCO_MAXIMO < ESCALOES[name][1]) ?? 'denso');

/** Que parte da nuvem anda entre estes metros. */
export const shareIn = ({ top, belly }, de, ate) => Math.max(0, Math.min(belly, ate) - Math.max(top, de)) / Math.max(0.1, belly - top);

/** Quanto do escalão a rede segura, conforme a fundura da nuvem. sea: fundura do sítio. */
export function depthFactor(fish, sea, luck = 0) {
  if (sea <= ALTURA_REDE) return 1;
  const below = ABAIXO_DA_REDE[1] - (ABAIXO_DA_REDE[1] - ABAIXO_DA_REDE[0]) * luck;
  return FUNDURAS.reduce((sum, { de, ate, rende }) => sum + rende * shareIn(fish, de, ate), below * shareIn(fish, ALTURA_REDE, Infinity));
}

/** Caixas que o lanço dá, antes dos azares. fish: { boxes, scattered, top, belly }; off: m do meio do cerco ao do cardume, no fecho da volta; radius: m do cerco; sea: fundura do sítio; luck: de 0 (a melhor) a 1. */
export function yieldOf(fish, { off, radius, sea, luck = Math.random() }) {
  if (off > radius) return LANCO_MAXIMO * (FORA_DO_CARDUME[0] + (FORA_DO_CARDUME[1] - FORA_DO_CARDUME[0]) * (1 - luck));
  const place = 1 - along([POSICAO.centro, POSICAO.borda], off);
  const [low, high] = ESCALOES[tierOf(fish)];
  return Math.min(LANCO_MAXIMO, LANCO_MAXIMO * (low + (high - low) * place * (1 - PESO_DA_SORTE * luck)) * depthFactor(fish, sea, luck));
}
