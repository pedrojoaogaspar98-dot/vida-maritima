// Alar à mão: a resistência e a moral dos marinheiros que puxam a rede. Com o saco cheio e pouca gente, ficam exaustos.
import { RINGS } from './seine.js';
import { safeNumber } from './save.js';

const FISH = 40;          // caixas que dão uma unidade de trabalho por argola, além da rede
const NET_ONLY = 0.5;     // trabalho por argola só com a rede, sem peixe
const WET = [1.5, 2.5];   // peso da rede molhada: com mar manso e com mar picado
const TOLL = 2;           // resistência que gasta cada unidade de trabalho por homem
const REST = [2, 50];     // resistência por segundo a parar de alar, e até onde se recupera assim
const BREATHER = [0.2, 75]; // o mesmo entre dois lanços do mesmo dia
const TIRED = 25;         // abaixo disto estão exaustos
const SLUGGISH = 0.6;     // rapidez a alar, exaustos
const LATE_LEAK = 0.01;   // parte do peixe que foge por segundo, exaustos
const STEADY = 60;        // moral normal, para onde ela volta de um dia para o outro
const GOOD = 20;          // caixas de um bom lanço
const MOOD = { good: 8, empty: -8, spent: -10 };

const clamp = (n) => Math.max(0, Math.min(100, n));

/** men(): quantos alam à mão. */
export function createStamina(men, saved) {
  let force = safeNumber(saved?.force, 0, 100, 100);
  let morale = safeNumber(saved?.morale, 0, 100, STEADY);
  let toll = 0;       // resistência que gasta alar a rede toda
  let spent = false;  // já ficaram exaustos neste lanço
  const recover = (dt, [rate, limit]) => { if (force < limit) force = Math.min(limit, force + rate * dt); };
  return {
    get force() { return force; },
    get morale() { return morale; },
    get tired() { return force < TIRED; },
    /** Ficaram exaustos neste lanço. */
    get spent() { return spent; },
    get state() { return { force: Math.round(force), morale: Math.round(morale) }; },
    get mood() { return morale >= 75 ? 'alta' : morale >= 45 ? 'boa' : 'em baixo'; },
    /** Rapidez a alar, comparada com a normal. */
    get pace() { return (0.82 + 0.003 * morale) * (force < TIRED ? SLUGGISH : 1); },
    /** boxes: caixas no cerco; sea: mar, de 0 a 1. */
    begin(boxes, sea) {
      const work = RINGS * (NET_ONLY + boxes / FISH) * (WET[0] + (WET[1] - WET[0]) * sea);
      toll = (work / men()) * TOLL;
      spent = false;
    },
    /** share: parte da rede alada agora. Devolve a parte do peixe que fugiu, por estarem exaustos. */
    pull(dt, share) {
      force = clamp(force - toll * share);
      if (force >= TIRED) return 0;
      if (!spent) morale = clamp(morale + MOOD.spent);
      spent = true;
      return LATE_LEAK * dt;
    },
    /** Pararam de alar, para descansar. */
    rest: (dt) => recover(dt, REST),
    /** Entre dois lanços. */
    idle: (dt) => recover(dt, BREATHER),
    /** boxes: caixas que chegaram ao dourado. */
    lance(boxes) {
      if (boxes >= GOOD) morale = clamp(morale + MOOD.good);
      else if (!boxes) morale = clamp(morale + MOOD.empty);
    },
    nextDay() {
      force = 100;
      morale += (STEADY - morale) * 0.3;
    },
  };
}
