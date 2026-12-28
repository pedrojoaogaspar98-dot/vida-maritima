// Erro de fecho: quanto a corrente afasta as pontas da rede durante a volta, conforme o cabo da boia e quem está na proa.

export const CABLE = 22;      // m do cabo da boia de largada: 10 braças
export const CLEAN = 0.05;    // parte do perímetro: abaixo disto, fecho limpo
export const OPEN = 0.15;     // acima disto, as pontas não se encontram
const HOLD = 0.22;            // quanto a ponta inicial anda com a água, com a folga deste cabo

/** Minutos por metro de cabo que a corrente ainda rouba: mais com corrente forte, em que o cabo faz barriga. */
function belly(knots) {
  if (knots < 0.5) return 0.01;
  return knots < 1 ? 0.017 : 0.035;
}

/** Em m. current: { speed, knots }; lap: s que a volta levou; grip: 1 com um homem na proa, menos com dois. */
export function closingError(current, lap, grip = 1) {
  return HOLD * grip * current.speed * 60 * (lap / 60 + belly(current.knots) * CABLE);
}

/** Parte do peixe que sai pela abertura. share: erro a dividir pelo perímetro. */
export function lossAt(share) {
  if (share < CLEAN) return 0;
  if (share <= OPEN) return 0.1 + 0.3 * ((share - CLEAN) / (OPEN - CLEAN));
  return Math.min(0.7, 0.45 + 2 * (share - OPEN));
}
