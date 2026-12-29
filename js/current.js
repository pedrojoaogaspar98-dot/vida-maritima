// O tempo no mar: o vento do dia e a corrente de cada sítio, que é a mesma se lá se voltar no mesmo dia.
import { lineAt } from './waters.js';

const KNOT = 1.944;                  // nós por m/s
const DAY = [0.6, 2];                // nós da corrente mais forte de um dia, do mais calmo ao pior
const LEARNING = 0.8;                // nós, no máximo, nos primeiros lanços
const LEARNED = 3;                   // lanços
const LINE = 1.8;                    // nós na linha de corrente, em qualquer dia
const STRONGEST = 2;                 // nós, no máximo, com maré viva
const WIND = [0.5, 2];               // m/s: vento fraco, o de quem sai a pescar
const LEEWAY = 0.3;                  // parte do vento que a boia leva
const POINTS = ['norte', 'nordeste', 'leste', 'sueste', 'sul', 'sudoeste', 'oeste', 'noroeste'];

const mix = ([low, high], k) => low + (high - low) * k;
/** Um número de 0 a 1, sempre o mesmo para o mesmo dia e a mesma pergunta. */
const pick = (seed, n) => {
  const x = Math.sin(seed * 9137.13 + n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** O vento do dia. x, z: para onde sopra, em m/s; from: de onde vem. */
export function windOf(seed) {
  const [turn, speed] = [pick(seed, 1), mix(WIND, pick(seed, 2))];
  const angle = turn * 2 * Math.PI;
  return { x: -Math.sin(angle) * speed, z: -Math.cos(angle) * speed, speed, from: POINTS[Math.round(turn * 8) % 8] };
}

/** A corrente neste sítio, em m/s. level: lanços já feitos. tide: vezes a corrente, conforme a maré (ver moon.js). */
export function currentAt(seed, x, z, level, tide = 1) {
  const [base, a, b, c] = [3, 4, 5, 6].map((n) => pick(seed, n) * 2 * Math.PI);
  const along = base < Math.PI ? 0 : Math.PI; // na linha corre a direito, para norte ou para sul
  const line = lineAt(x, z);
  const loose = base + 1.1 * Math.sin(x / 85 + a) + 1.1 * Math.sin(z / 75 + b);
  const strength = 0.5 + 0.25 * Math.sin(x / 60 - z / 95 + c) + 0.25 * Math.sin(z / 50 + a);
  const strongest = Math.min(level < LEARNED ? LEARNING : STRONGEST, tide * mix(DAY, pick(seed, 7)));
  const knots = mix([strongest * mix([0.3, 1], strength), level < LEARNED ? LEARNING : LINE], line);
  const angle = along + Math.atan2(Math.sin(loose - along), Math.cos(loose - along)) * (1 - line);
  const speed = knots / KNOT;
  return { x: Math.sin(angle) * speed, z: Math.cos(angle) * speed, speed, knots };
}

/** Como a boia deriva: com a corrente e parte do vento. */
export const driftOf = (current, wind) => ({ x: current.x + LEEWAY * wind.x, z: current.z + LEEWAY * wind.z });
