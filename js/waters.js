// As zonas boas de pesca, sempre nos mesmos sítios: a foz, de água turva; a linha de corrente, ao largo; e as pedras.
// Não se dizem nem se marcam no mapa: a foz e a linha de corrente veem-se na água (ver ocean.js) e a pedra na sonda.
import { MIXED, groundAt } from './ground.js';

/** Água barrenta da foz: uma mancha oval, da praia para fora. */
export const PLUME = { x: -70, z: -470, out: 240, along: 130, edge: 0.7 };
/** Linha de corrente: uma faixa às curvas, de norte a sul. half: m do meio à beira, e onde acaba de todo. */
export const LINE = { x: -390, sway: 22, bend: 95, half: [30, 45] };
const NEAR_ROCK = 25; // m: o peixe anda à volta das pedras, não só por cima

const fade = (from, to, x) => {
  const k = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return 1 - k * k * (3 - 2 * k);
};

/**
 * fish: vezes os quilos do cardume; signs: vezes os sinais novos; compact: soma-se à união; loaded: soma-se à parte de cardumes pejados;
 * hearing: quanto o peixe se assusta; clear: quanto se vê a mancha dele na água.
 */
const OPEN = { id: '', fish: 1, signs: 1, compact: 0, loaded: 0, hearing: 1, clear: 1 };
const ZONES = {
  foz: { ...OPEN, id: 'foz', fish: 1.25, signs: 1.25, compact: 0.08, loaded: 0.05, hearing: 0.6, clear: 0 },
  pedra: { ...OPEN, id: 'pedra', fish: 1.3, signs: 1.3, compact: 0.1 },
  corrente: { ...OPEN, id: 'corrente', fish: 1.2, signs: 1.2, compact: -0.05 },
};

/** Quanto a água é da foz, de 0 a 1. */
export const plumeAt = (x, z) => fade(PLUME.edge, 1, Math.hypot((x - PLUME.x) / PLUME.out, (z - PLUME.z) / PLUME.along));

/** Quanto se está na linha de corrente, de 0 a 1. */
export const lineAt = (x, z) => fade(...LINE.half, Math.abs(x - LINE.x - LINE.sway * Math.sin(z / LINE.bend)));

/** A zona deste sítio. */
export function zoneAt(x, z) {
  if (plumeAt(x, z) > 0.5) return ZONES.foz;
  if (lineAt(x, z) > 0.5) return ZONES.corrente;
  const rocky = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => groundAt(x + dx * NEAR_ROCK, z + dz * NEAR_ROCK) >= MIXED);
  return rocky ? ZONES.pedra : OPEN;
}
