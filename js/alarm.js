// Alarme do cardume, de 0 (calmo) a 1 (assustado): o que o assusta, como acalma e quanto peixe sai pela abertura antes de a volta fechar.

const HEARS = [15, 65];     // m da arte: de mais perto ouve tudo; de mais longe, nada
const REVS = 0.6;           // força do motor a partir da qual faz barulho: um toque curto passa despercebido
const RACING = [3.6, 6.2];  // m/s: acima de 7 nós já se ouve, mesmo com o motor certo
const NOISE = 0.08;         // alarme por segundo, com o motor a fundo ao pé do peixe
const SWERVE = [0.12, 0.35]; // rad/s: de guinada suave a brusca
const JOLT = 0.12;          // alarme por segundo numa guinada brusca
const OVERHEAD = 0.15;      // alarme por segundo, com a arte a passar por cima dele
const PASSING = [0.8, 2];   // m/s: à deriva não o assusta
const CALMING = 0.012;      // por segundo, deixado em paz
const RINGED = 0.001;       // o mesmo com a rede a sair à volta dele
const GLARE = 0.5;          // alarme que uma luz muito mal posta mantém
const DAZZLE = 0.05;        // por segundo, até lá chegar
const DARKEST = 0.65;       // o mais que uma luz mal posta tira ao peixe que lá vem (ver search.js)
const OPENING = 0.35;       // parte do peixe que pode sair pela abertura
const ALWAYS = 0.2;         // dessa, a que sai mesmo com ele calmo
const SCARED = 0.25;        // daqui para cima, conta-se no resumo

const REASONS = { motor: 'o motor a fundo ao pé dele', guinada: 'as guinadas', cima: 'a arte a passar por cima', luz: 'a luz mal posta', luar: 'a luz do fundo com o luar' };
const between = ([from, to], x) => Math.max(0, Math.min(1, (x - from) / (to - from)));

export function createAlarm() {
  let level = 0;
  let closed = false; // a volta já fechou: o peixe já não tem por onde sair
  let blame = { motor: 0, guinada: 0, cima: 0, luz: 0, luar: 0 };
  return {
    get level() { return level; },
    /** Assustou-se de vez: foge. */
    get full() { return level >= 1; },
    /** A parte do peixe que sai pela abertura antes de a volta fechar. */
    get lost() { return OPENING * (ALWAYS + level); },
    /** O que mais o assustou; vazio se ele estava calmo. */
    get reason() { return level < SCARED ? '' : REASONS[Object.keys(blame).sort((a, b) => blame[b] - blame[a])[0]]; },
    reset() {
      level = 0;
      closed = false;
      blame = { motor: 0, guinada: 0, cima: 0, luz: 0, luar: 0 };
    },
    close() {
      level = 0;
      closed = true;
    },
    /** distance: m da arte ao peixe; over: está por cima dele; power e speed: motor e m/s; turn: rad/s, só o que o jogador vira; drawn: quanto rende a luz, 1 se não há; dazzle: alarme que a luz do fundo mantém com luar; hearing: quanto o peixe dá pela arte (na água turva, menos); ringed: a rede está a sair à volta dele, e o motor já não o assusta mais. */
    update(dt, { distance, over = false, power, speed, turn, drawn, dazzle, hearing, ringed }) {
      if (closed) return;
      const near = hearing * (1 - between(HEARS, distance));
      const motor = ringed ? 0 : NOISE * near * Math.max(between([REVS, 1], power), between(RACING, Math.abs(speed)));
      const guinada = JOLT * near * between(SWERVE, Math.abs(turn));
      const cima = over && !ringed ? OVERHEAD * hearing * between(PASSING, Math.abs(speed)) : 0;
      const badly = (GLARE * (1 - drawn)) / DARKEST;
      const floor = badly + dazzle;
      const luz = level < floor ? DAZZLE : 0;
      blame.motor += motor * dt;
      blame.guinada += guinada * dt;
      blame.cima += cima * dt;
      blame[dazzle > badly ? 'luar' : 'luz'] += luz * dt;
      const rise = motor + guinada + cima + luz;
      if (rise > 0) level = Math.min(1, level + rise * dt);
      else level = Math.max(Math.min(level, floor), level - (ringed ? RINGED : CALMING) * dt);
    },
  };
}
