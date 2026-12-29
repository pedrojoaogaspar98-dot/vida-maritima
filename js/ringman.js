// O arguleiro: conta as argolas que saem, e é por ele que se sabe quanta rede já está na água. Pode enganar-se.
import { SEINE } from './arte.js';

const GAP = SEINE.length / (SEINE.rings - 1); // m de rede entre duas argolas
const TOLERANCE = 2;                          // argolas de engano que não fazem mal
const PRECISION = [0.85, 0.99];
const JERKY = 0.6;                            // acerto com a rede a sair aos soluços
const TWICE = 0.25;                           // dos enganos, os que contam a mesma argola duas vezes

export function createRingman() {
  let seen = 0;
  let given = null;
  return {
    counted: 0,
    /** sea e dark: 0 a 1; careful: 1, ou menos com o segundo homem nas argolas. */
    begin(conditions) {
      given = conditions;
      seen = this.counted = 0;
    },
    /** out: argolas que já saíram mesmo; rush: 0 a 1, pressa com que saem; jerky: a rede sai aos soluços e ele perde-se. */
    update(out, rush, jerky) {
      for (; seen < out; seen++) {
        const right = jerky ? JERKY : Math.max(PRECISION[0], PRECISION[1] - 0.07 * given.sea - 0.04 * given.dark - 0.04 * rush);
        const wrong = Math.random() < (1 - right) * given.careful;
        this.counted = Math.min(SEINE.rings, this.counted + (wrong ? (Math.random() < TWICE ? 2 : 0) : 1));
      }
    },
    /** m de rede na água, pelas contas dele. */
    get metres() { return Math.max(0, this.counted - 1) * GAP; },
    get real() { return seen; },
    /** Argolas de engano, para lá da tolerância. */
    get astray() { return Math.max(0, Math.abs(seen - this.counted) - TOLERANCE); },
    /** Desvio de fecho, em m. */
    get drift() { return this.astray * GAP; },
  };
}
