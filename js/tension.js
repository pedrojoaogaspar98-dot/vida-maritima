// A tensão dos cabos no guincho: sobe enquanto se puxa e desce quando se alivia. No limite, o cabo escorrega no cabeço e perde-se parte do que já entrou.

export const HARD = 0.72;   // daqui para cima, os cabos vão no limite
const RISE = 0.17;          // por segundo a puxar, com o esforço normal
const FALL = 0.55;          // por segundo aliviado
const SLIPPING = 1.6;       // s até se poder puxar outra vez, depois de escorregar
export const SLIP = 0.06;   // parte do cabo que volta a sair
export const RHYTHM = 1.45; // vezes que demora mais, puxando e aliviando, do que a puxar sem parar

export function createTension() {
  let level = 0;
  let slipping = 0;
  return {
    /** De 0 (folgado) a 1. */
    get level() { return level; },
    get hard() { return level > HARD; },
    get slipping() { return slipping > 0; },
    reset() { level = slipping = 0; },
    /** pulling: o guincho está a puxar; load: esforço, 1 é o normal. Devolve true quando o cabo escorrega. */
    update(dt, pulling, load) {
      slipping = Math.max(0, slipping - dt);
      level = Math.max(0, Math.min(1, level + (pulling && !slipping ? RISE * load : -FALL) * dt));
      if (level < 1) return false;
      slipping = SLIPPING;
      return true;
    },
  };
}
