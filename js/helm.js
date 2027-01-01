// Como a arte vira: com inércia, a popa a escorregar para fora, o leme a mandar conforme o andamento e a curva a travá-la. Só contas.

// ===== VALORES PARA AFINAR =====
/** viragem: rad/s, com o leme todo; cheio: m/s a que o leme manda tudo; helice: parte da viragem que a água do hélice dá, com a arte ainda sem andar; parada: o que sobra com ela quieta, sem acelerar;
 * re: parte que fica em marcha atrás, ao contrário; corrida: parte que se perde a fundo; ganha e larga: por segundo, a entrar na curva e a sair dela depois de endireitado o leme;
 * escorrega: rad que o rumo fica atrás da proa, na curva mais fechada; desliza: por segundo, a entrar e a sair disso; trava: por segundo, o que a curva mais fechada tira ao andamento, de depressa (m/s) para cima;
 * aderna: rad para o lado de fora da curva. */
export const LEME = { viragem: 0.6, cheio: 4, helice: 0.22, parada: 0.07, re: 0.5, corrida: 0.35, ganha: 1, larga: 1.4, escorrega: 0.26, desliza: 1.6, trava: 0.2, depressa: 6, aderna: 0.11 };
// ===============================

const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const chase = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

/** Quanto o leme manda, de -1 a 1: negativo em marcha atrás. power: força do motor, de -1 a 1; engine: está ligado. */
export function gripOf({ speed, power, top, engine = true }) {
  const flow = clamp(speed / LEME.cheio + (engine ? power * LEME.helice : 0), -1, 1);
  const astern = speed < -0.3;
  if (astern) return Math.min(flow, 0) * LEME.re;
  const fast = 1 - LEME.corrida * Math.min(1, Math.abs(speed) / top);
  return Math.max(engine ? LEME.parada : 0, flow) * fast;
}

export function createHelm(top) {
  const helm = {
    spin: 0, // rad/s a que vira
    slip: 0, // rad que o caminho fica atrás da proa
    /** O que a curva trava, por segundo. */
    drag: (speed) => LEME.trava * Math.min(1, Math.abs(helm.spin) / LEME.viragem) * Math.min(1, Math.abs(speed) / LEME.depressa),
    /** rad que ela aderna para o lado de fora da curva: positivo, para bombordo. */
    lean: (speed) => LEME.aderna * clamp(helm.spin / LEME.viragem, -1, 1) * Math.min(1, Math.abs(speed) / 5),
    /** Com o leme. turn: resposta do barco, conforme o peso e os homens. Devolve quanto vira, em rad. */
    steer(dt, { rudder, speed, power, engine, turn }) {
      const wanted = rudder * gripOf({ speed, power, top, engine }) * LEME.viragem * turn;
      const entering = Math.abs(wanted) > Math.abs(helm.spin) || wanted * helm.spin < 0;
      helm.spin = chase(helm.spin, wanted, (entering ? LEME.ganha : LEME.larga) * turn, dt);
      const skid = LEME.escorrega * clamp(helm.spin / LEME.viragem, -1, 1) * clamp(speed / 6, 0, 1);
      helm.slip = chase(helm.slip, skid, LEME.desliza, dt);
      return helm.spin * dt;
    },
    /** A rede a sair: segue a curva pedida, sem escorregar. wanted: rad/s. */
    follow(dt, wanted, rate) {
      helm.spin = chase(helm.spin, wanted, rate, dt);
      helm.slip = chase(helm.slip, 0, 2 * LEME.desliza, dt);
      return helm.spin * dt;
    },
  };
  return helm;
}
