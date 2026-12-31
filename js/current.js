// O tempo no mar: o vento e o mar do dia, e a corrente de cada sítio, que é a mesma se lá se voltar no mesmo dia.
import { here } from './bases.js';
import { NOITE, forceOf, isTorrent } from './torrent.js';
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

// ===== DERIVA: VALORES PARA AFINAR =====
/** Parte da corrente que leva a arte parada; a andar, cada vez menos, até aos m/s de ARTE_DEVAGAR. */
export const DERIVA_DA_ARTE = 0.4;
export const ARTE_DEVAGAR = 2;
/** Parte da corrente que leva a cuba largada. */
export const DERIVA_DA_CUBA = 0.8;
/** O círculo da rede vai com a corrente toda até esta velocidade (m/s); do que passar disso, só com esta parte. */
export const DERIVA_DO_CERCO = { ate: 0.4, resto: 0.25 };
// =======================================

const mix = ([low, high], k) => low + (high - low) * k;
/** Um número de 0 a 1, sempre o mesmo para o mesmo dia e a mesma pergunta. */
const pick = (seed, n) => {
  const x = Math.sin(seed * 9137.13 + n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** O vento do dia. x, z: para onde sopra, em m/s. */
export function windOf(seed) {
  const [turn, speed] = [pick(seed, 1), mix(WIND, pick(seed, 2))];
  const angle = turn * 2 * Math.PI;
  return { x: -Math.sin(angle) * speed, z: -Math.cos(angle) * speed };
}

/** O mar do dia, de 0 (manso) a 1 (picado): vai com o vento, e não com a experiência. */
export function seaOf(seed, level) {
  const blow = pick(seed, 2);
  const sea = blow < ROUGH_WIND ? 0.1 + 0.2 * blow : mix([0.45, 0.9], (blow - ROUGH_WIND) / (1 - ROUGH_WIND));
  return level < LEARNED ? Math.min(0.4, sea) : sea;
}

/** A corrente neste sítio, em m/s. level: lanços já feitos. tide: vezes a corrente, conforme a maré (ver moon.js). night: pesca-se de noite. force: quanto ela estraga, de 0 a 1, só numa noite de correnteza (ver torrent.js). */
export function currentAt(seed, x, z, level, tide = 1, night = false) {
  const [base, a, b, c] = [3, 4, 5, 6].map((n) => pick(seed, n) * 2 * Math.PI);
  const along = base < Math.PI ? 0 : Math.PI; // na linha corre a direito, para norte ou para sul
  const line = lineAt(x, z);
  const loose = base + 1.1 * Math.sin(x / 85 + a) + 1.1 * Math.sin(z / 75 + b);
  const strength = 0.5 + 0.25 * Math.sin(x / 60 - z / 95 + c) + 0.25 * Math.sin(z / 50 + a);
  const day = pick(seed, 7);
  const torrent = night && level >= LEARNED && isTorrent(pick(seed, 9), tide);
  const hard = !night && level >= LEARNED && day < HARD_DAYS; // de noite, a corrente forte é a das noites de correnteza
  const strongest = Math.min(hard ? STRONGEST : LEARNING, tide * here.current * (hard ? mix(HARD, day / HARD_DAYS) : mix(CALM, Math.max(0, day - HARD_DAYS) / (1 - HARD_DAYS))));
  const rush = Math.max(NOITE.nos[0], Math.min(NOITE.nos[1], tide * here.current * mix(NOITE.nos, pick(seed, 10))));
  const knots = torrent ? rush * mix([NOITE.piso, 1], strength) : mix([strongest * mix([0.3, 1], strength), level < LEARNED || pick(seed, 8) >= LINE_DAYS ? LEARNING : LINE], line);
  const angle = along + Math.atan2(Math.sin(loose - along), Math.cos(loose - along)) * (1 - line);
  const speed = knots / KNOT;
  return { x: Math.sin(angle) * speed, z: Math.cos(angle) * speed, speed, knots, force: torrent ? forceOf(knots) : 0 };
}

/** Como o círculo da rede deriva. grip: 1 com um homem na proa, menos com dois. */
export function ringDrift(water, grip = 1) {
  const { ate, resto } = DERIVA_DO_CERCO;
  const speed = grip * (Math.min(water.speed, ate) + resto * Math.max(0, water.speed - ate));
  const k = speed / Math.max(0.001, water.speed);
  return { x: water.x * k, z: water.z * k, speed, knots: water.knots, force: water.force ?? 0 };
}

/** Quanto a corrente leva a arte a este andamento, de 0 a 1: parada, toda a parte dela. */
export const idling = (speed) => Math.max(0, 1 - Math.abs(speed) / ARTE_DEVAGAR);

/** Como a boia deriva: com a corrente e parte do vento. */
export const driftOf = (current, wind) => ({ x: current.x + LEEWAY * wind.x, z: current.z + LEEWAY * wind.z });
