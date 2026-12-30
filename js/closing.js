// Erro de fecho: o peixe que sai pela abertura quando as pontas da rede fecham desviadas, e o cabo da boia.

export const CABLE = 22;      // m do cabo da boia de largada: 10 braças
export const CLEAN = 0.05;    // parte do perímetro: abaixo disto, fecho limpo
const OPEN = 0.15;     // acima disto, as pontas não se encontram
/** Parte do peixe que sai pela abertura. share: erro a dividir pelo perímetro. */
export function lossAt(share) {
  if (share < CLEAN) return 0;
  if (share <= OPEN) return 0.1 + 0.3 * ((share - CLEAN) / (OPEN - CLEAN));
  return Math.min(0.7, 0.45 + 2 * (share - OPEN));
}
