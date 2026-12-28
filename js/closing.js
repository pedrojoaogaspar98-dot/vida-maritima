// Erro de fecho: quanto a corrente afasta as pontas da rede durante a volta, conforme o cabo da boia e quem está na proa.

export const CABLES = [5, 10, 15, 20]; // m do cabo da boia que se podem escolher
export const CLEAN = 0.05;             // parte do perímetro: abaixo disto, fecho limpo
export const OPEN = 0.15;              // acima disto, as pontas não se encontram

// Quanto a ponta inicial anda com a água. Curto, o cabo não dá folga e a boia puxa por ela.
const HOLD = { 5: 0.3, 10: 0.23, 15: 0.22, 20: 0.22 };
const FIRMEST = 0.15;

/** Minutos por metro de cabo que a corrente ainda rouba: mais com corrente forte e cabo comprido, que faz barriga. */
function belly(knots, cable) {
  if (knots < 0.5) return 0.01;
  if (knots < 1) return 0.017;
  return cable > 10 ? 0.035 : 0.03;
}

/** Em m. current: { speed, knots }; lap: s que a volta levou; cable: m; grip: 1 com um homem na proa, menos com dois. */
export function closingError(current, lap, cable, grip = 1) {
  const slack = Math.max(FIRMEST, HOLD[cable] * grip);
  return slack * current.speed * 60 * (lap / 60 + belly(current.knots, cable) * cable);
}

/** Parte do peixe que sai pela abertura. share: erro a dividir pelo perímetro. */
export function lossAt(share) {
  if (share < CLEAN) return 0;
  if (share <= OPEN) return 0.1 + 0.3 * ((share - CLEAN) / (OPEN - CLEAN));
  return Math.min(0.7, 0.45 + 2 * (share - OPEN));
}
