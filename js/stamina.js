// Alar à mão: a resistência e a moral dos marinheiros que puxam a rede. Com o saco cheio e pouca gente, ficam exaustos.
import { BOX_KG } from './fish.js';
import { RINGS } from './seine.js';
import { safeNumber } from './save.js';

const FISH = 1000;        // kg de peixe que pesam tanto como a rede
const WET = [1.5, 2.5];   // peso da rede molhada: com mar manso e com mar picado
const TOLL = 1.4;         // resistência que gasta cada unidade de trabalho por homem: com 1.200 kg e 8 homens, à volta de 30
const REST = [2, 50];     // resistência por segundo a parar de alar, e até onde se recupera assim
const BREATHER = [0.2, 75]; // o mesmo entre dois lanços do mesmo dia
const WEARY = 45;         // daqui para baixo o ritmo começa a cair e o peixe a fugir
const TIRED = 25;         // abaixo disto estão exaustos
const SLUGGISH = 0.6;     // rapidez a alar, exaustos
const LATE_LEAK = 0.01;   // parte do peixe que foge por segundo, exaustos
const STEADY = 60;        // moral normal, para onde ela volta de um dia para o outro
const GOOD = 20;          // caixas de um bom lanço
const LATE = { mood: 3, breath: 5, least: 30 }; // por cada hora no mar para lá das que aguentam bem: moral que desce e força que já não se recupera, até um mínimo
const NAP = 10;           // força por cada hora de descanso em casa, a meio do dia
const NO_REST = { force: 60, mood: -10 }; // semana que começa sem ter havido folga
const MOOD = { good: 8, empty: -8, spent: -10 };

const clamp = (n) => Math.max(0, Math.min(100, n));

/** Trabalho de cada homem a alar a rede toda: as argolas, vezes o peixe, vezes a rede molhada, a dividir por eles. sea: mar, de 0 a 1. */
export const workOf = (kg, sea, men) => (RINGS * (1 + kg / FISH) * (WET[0] + (WET[1] - WET[0]) * sea)) / men;

/** men(): quantos alam à mão. */
export function createStamina(men, saved) {
  let force = safeNumber(saved?.force, 0, 100, 100);
  let morale = safeNumber(saved?.morale, 0, 100, STEADY);
  let toll = 0;       // resistência que gasta alar a rede toda
  let over = safeNumber(saved?.over, 0, 1000, 0); // horas a mais, hoje, já sentidas
  let spent = false;  // já ficaram exaustos neste lanço
  /** Cansaço: 0 até WEARY, 1 exaustos. */
  const fatigue = () => Math.max(0, Math.min(1, (WEARY - force) / (WEARY - TIRED)));
  const recover = (dt, [rate, most]) => {
    const limit = Math.min(most, Math.max(LATE.least, BREATHER[1] - LATE.breath * over));
    if (force < limit) force = Math.min(limit, force + rate * dt);
  };
  return {
    get force() { return force; },
    get morale() { return morale; },
    get tired() { return force < TIRED; },
    get weary() { return force < WEARY; },
    /** Ficaram exaustos neste lanço. */
    get spent() { return spent; },
    get state() { return { force: Math.round(force), morale: Math.round(morale * 100) / 100, over: Math.round(over * 100) / 100 }; },
    /** Rapidez a alar, comparada com a normal. */
    get pace() { return (0.82 + 0.003 * morale) * (1 - (1 - SLUGGISH) * fatigue()); },
    /** boxes: caixas no cerco; sea: mar, de 0 a 1; heavy: vezes o peso do costume, com a correnteza a puxar pela rede. */
    begin(boxes, sea, heavy = 1) {
      toll = workOf(boxes * BOX_KG, sea, men()) * TOLL * heavy;
      spent = false;
    },
    /** share: parte da rede alada agora. Devolve a parte do peixe que fugiu, por estarem cansados. */
    pull(dt, share) {
      force = clamp(force - toll * share);
      if (force < TIRED && !spent) {
        morale = clamp(morale + MOOD.spent);
        spent = true;
      }
      return LATE_LEAK * fatigue() * dt;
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
    /** hours: horas no mar para lá das que aguentam bem. */
    overtime(hours) {
      if (hours <= over) return;
      morale = clamp(morale - LATE.mood * (hours - over));
      over = hours;
    },
    /** Vão a casa descansar estas horas e voltam ao mar no mesmo dia. */
    nap(hours) {
      force = clamp(force + NAP * hours);
      over = 0;
    },
    /** restless: passaram a folga no mar. */
    nextDay(restless) {
      over = 0;
      force = restless ? NO_REST.force : 100;
      morale += (STEADY - morale) * 0.3;
      if (restless) morale = clamp(morale + NO_REST.mood);
    },
  };
}
