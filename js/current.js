// O tempo no mar: o vento e o mar do dia, e a corrente de cada sítio, que é a mesma se lá se voltar no mesmo dia.
import { here } from './bases.js';
import { lineAt } from './waters.js';

const KNOT = 1.944;                  // nós por m/s
const CALM = [0.3, 0.8];             // nós da corrente mais forte de um dia normal: a volta fecha limpa
const HARD = [1, 1.9];              // nós num dia de corrente forte
const HARD_DAYS = 0.125;             // parte dos dias com corrente forte: 1 em cada 8
export const STRONG = 0.9;           // nós: daqui para cima a corrente já abre o cerco
const LEARNING = 0.8;                // nós, no máximo, nos primeiros lanços e nos dias normais
const LEARNED = 3;                   // lanços
const LINE = 1.8;                    // nós na linha de corrente, quando ela puxa
const LINE_DAYS = 0.25;              // parte dos dias em que a linha puxa: 1 em cada 4; nos outros é como o resto do mar
const STRONGEST = 2;                 // nós, no máximo, com maré viva
const WIND = [0.5, 2];               // m/s: vento fraco, o de quem sai a pescar
const ROUGH_WIND = 0.85;             // de 0 a 1: só com o vento mais forte dos dias é que o mar fica picado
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

/** O mar do dia, de 0 (manso) a 1 (picado): vai com o vento, e não com a experiência. */
export function seaOf(seed, level) {
  const blow = pick(seed, 2);
  const sea = blow < ROUGH_WIND ? 0.1 + 0.2 * blow : mix([0.45, 0.9], (blow - ROUGH_WIND) / (1 - ROUGH_WIND));
  return level < LEARNED ? Math.min(0.4, sea) : sea;
}

/** A corrente neste sítio, em m/s. level: lanços já feitos. tide: vezes a corrente, conforme a maré (ver moon.js). */
export function currentAt(seed, x, z, level, tide = 1) {
  const [base, a, b, c] = [3, 4, 5, 6].map((n) => pick(seed, n) * 2 * Math.PI);
  const along = base < Math.PI ? 0 : Math.PI; // na linha corre a direito, para norte ou para sul
  const line = lineAt(x, z);
  const loose = base + 1.1 * Math.sin(x / 85 + a) + 1.1 * Math.sin(z / 75 + b);
  const strength = 0.5 + 0.25 * Math.sin(x / 60 - z / 95 + c) + 0.25 * Math.sin(z / 50 + a);
  const day = pick(seed, 7);
  const hard = level >= LEARNED && day < HARD_DAYS;
  const strongest = Math.min(hard ? STRONGEST : LEARNING, tide * here.current * (hard ? mix(HARD, day / HARD_DAYS) : mix(CALM, Math.max(0, day - HARD_DAYS) / (1 - HARD_DAYS))));
  const knots = mix([strongest * mix([0.3, 1], strength), level < LEARNED || pick(seed, 8) >= LINE_DAYS ? LEARNING : LINE], line);
  const angle = along + Math.atan2(Math.sin(loose - along), Math.cos(loose - along)) * (1 - line);
  const speed = knots / KNOT;
  return { x: Math.sin(angle) * speed, z: Math.cos(angle) * speed, speed, knots };
}

/** Como a boia deriva: com a corrente e parte do vento. */
export const driftOf = (current, wind) => ({ x: current.x + LEEWAY * wind.x, z: current.z + LEEWAY * wind.z });
