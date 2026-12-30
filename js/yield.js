// Quanto peixe dá um lanço: o escalão vem da quantidade verdadeira de peixe; dentro dele contam a posição, a fundura e a sorte.
// A sonda desenha a nuvem com estes mesmos escalões: mostra o que o lanço pode dar, e não o resultado certo.

// ===== VALORES PARA AFINAR =====
/** Caixas do lanço máximo (100%): 4.000 kg. */
export const LANCO_MAXIMO = 160;
/** De quanto a quanto rende cada escalão, em parte do lanço máximo. O limite de cima é também a quantidade de peixe a que se passa ao seguinte. */
export const ESCALOES = {
  solto: [0, 0.1],     // só arcos soltos: peixe espalhado, quase nada
  ralo: [0.1, 0.35],   // nuvem rala, só verde: lanço fraco
  medio: [0.35, 0.7],  // nuvem média, verde com amarelo: lanço bom
  denso: [0.7, 1],     // nuvem densa com núcleo amarelo: lanço cheio
};
/** Metros do meio do cerco ao meio do cardume: até ao primeiro rende o topo do escalão; do segundo para lá, o fundo. */
export const POSICAO = { centro: 12, borda: 45 };
/** Cardume fora do cerco: parte do lanço máximo que ainda pode vir. */
export const FORA_DO_CARDUME = [0, 0.03];
/** Metros de água livre entre o peixe e o fundo do mar: colado, e já à vontade. */
export const PERTO_DO_FUNDO = [1.5, 5];
/** Metros a que anda o meio do cardume: à superfície de mais, e já à vontade. */
export const PERTO_DA_SUPERFICIE = [3, 7];
/** Quanto a má fundura tira ao que se ganhou dentro do escalão, de 0 a 1. */
export const PESO_DA_FUNDURA = 0.7;
/** Quanto a sorte pode tirar, de 0 a 1. */
export const PESO_DA_SORTE = 0.3;
// ===============================

const clamp = (n) => Math.max(0, Math.min(1, n));
const along = ([from, to], x) => clamp((x - from) / (to - from));
const NAMES = Object.keys(ESCALOES);

/** O escalão deste peixe: 'solto', 'ralo', 'medio' ou 'denso'. boxes: caixas que lá estão. */
export const tierOf = ({ boxes, scattered }) => (scattered ? 'solto' : NAMES.find((name) => boxes / LANCO_MAXIMO < ESCALOES[name][1]) ?? 'denso');

/** Caixas que o lanço dá, antes dos azares. fish: { boxes, scattered, top, belly }; off: m do meio do cerco ao do cardume; radius: m do cerco; sea: fundura do sítio; luck: de 0 a 1. */
export function yieldOf(fish, { off, radius, sea, luck = Math.random() }) {
  if (off > radius) return LANCO_MAXIMO * (FORA_DO_CARDUME[0] + (FORA_DO_CARDUME[1] - FORA_DO_CARDUME[0]) * luck);
  const place = 1 - along([POSICAO.centro, POSICAO.borda], off);
  const water = Math.min(along(PERTO_DO_FUNDO, sea - fish.belly), along(PERTO_DA_SUPERFICIE, (fish.top + fish.belly) / 2));
  const [low, high] = ESCALOES[tierOf(fish)];
  return LANCO_MAXIMO * (low + (high - low) * place * (1 - PESO_DA_FUNDURA * (1 - water)) * (1 - PESO_DA_SORTE * luck));
}
