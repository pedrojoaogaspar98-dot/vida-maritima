// O relógio da faina: a que horas se embarca, onde está o peixe, quando escurece, quanto tempo leva cada fase e a que horas é preciso voltar.
// As contas do tempo e da distância estão em scale.js.
import { NIGHT, ORDER, fits, lancesFrom, lancesPerNight, minutesFrom, phaseMinutes, tripMinutes } from './scale.js';
import { safeNumber } from './save.js';

/** Onde está a morrer o peixe. miles: milhas da boia; range: m, no mar do pesqueiro, até onde ele anda; litres: gasóleo da ida. */
export const AREAS = [
  { name: 'perto', miles: 5, range: [150, 230], litres: 25 },
  { name: 'longe', miles: 10, range: [220, 340], litres: 50 },
  { name: 'muito longe', miles: 15, range: [340, 480], litres: 100 },
];
const OPEN = 1;                              // a do costume, quando não há outra guardada
const NOON = 12;                             // quem sai até aqui volta às 17; quem sai depois, às 5
const HOME = { day: 17, night: NIGHT.to };   // hora de voltar; 29 são as 5 da manhã seguinte
const HALFWAY = { day: 7, night: 19 };       // hora a que se continua, sem relógio guardado
const CATCH_UP = 30;                         // minutos por segundo, a acertar o relógio quando uma fase acaba mais cedo do que o costume
const DUSK = [17.5, 18.75];                  // horas entre o pôr do sol e o escuro
const DAWN = [5, 6.25];
const LUCK = [0.2, 0.8];                     // 1 em cada 5 saídas é fraca e 1 em cada 5 é boa
// Como se encontra hoje o peixe: parte dos dias em que é mais à sonda e em que é mais à vista (aves de dia, luz de noite); no resto, as duas coisas.
const FOUND = { day: [0.65, 0.25], night: [0.45, 0.45] };
const TURN = 3;                              // horas até trocar, nos dias das duas coisas
const REST = { hours: [3, 5, 7], left: 2, dusk: NIGHT.from }; // descanso a meio do dia: horas à escolha, quantas têm de sobrar para pescar até à hora de voltar, e a que horas já se embarca para a noite
const DARK = 0.6;                            // escuridão a partir da qual já é noite

/** A hora escolhida no relógio (de 0 a 23,5), na conta do dia: para a noite, a madrugada já é a do dia seguinte. */
export const departureOf = (chosen, night) => (night && chosen < NIGHT.to - 24 ? chosen + 24 : chosen);
/** A que horas se costuma voltar, saindo a esta. */
export const homeOf = (hour) => (hour < NOON ? HOME.day : HOME.night);

const smooth = ([from, to], x) => {
  const k = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
const darknessAt = (hour) => {
  const h = hour % 24;
  return h < 12 ? 1 - smooth(DAWN, h) : smooth(DUSK, h);
};
/** 14.5 → "14:30". */
export const sayHour = (hour) => {
  const minutes = Math.floor(hour * 60 + 1e-6);
  return `${Math.floor(minutes / 60) % 24}:${String(minutes % 60).padStart(2, '0')}`;
};
export const isDark = (hour) => darknessAt(hour) > DARK;

/** night(): hoje pesca-se de noite? oldWinch(): o guincho está velho e demora mais a alar? */
export function createClock(night, saved, oldWinch = () => false) {
  const kind = () => (night() ? 'night' : 'day');
  const known = AREAS[saved?.area] !== undefined;
  let area = known ? saved.area : OPEN;
  let rolled = known && saved.rolled === true; // já se sabe onde está hoje o peixe
  let hour = safeNumber(saved?.hour, 0, 1000, HALFWAY[kind()]);
  let sea = safeNumber(saved?.sea, 0, 1, Math.random()); // de onde saem o vento e as correntes do dia (current.js)
  let fortune = safeNumber(saved?.fortune, 0, 1, 0.5); // de onde sai a sorte do dia
  let lean = safeNumber(saved?.lean, 0, 1, Math.random()); // de onde sai como hoje se encontra o peixe
  let way = safeNumber(saved?.way, 0, 1, 1);   // parte do gasóleo da ida já gasto, nesta saída
  // O lanço que está a decorrer: cada fase leva os minutos dela, por muito ou pouco que o jogador demore.
  let spent = 0;      // minutos já passados
  let home = Object.values(HOME).includes(saved?.home) ? saved.home : HOME[kind()];
  let owed = 0;       // minutos que o relógio ainda tem de acertar
  let phase = '';     // '' antes de começar
  let lamps = false;  // esperou-se pela luz das cubas
  const minutesOf = (name) => (name === 'luz' && !lamps ? 0 : phaseMinutes(name, oldWinch()));
  /** Minutos do princípio do lanço até ao fim desta fase; before: até ela começar. */
  const until = (name, before = false) => ORDER.slice(0, ORDER.indexOf(name) + (before ? 0 : 1)).reduce((sum, one) => sum + minutesOf(one), 0);
  const jump = (to) => {
    owed += Math.max(0, to - spent);
    spent = Math.max(spent, to);
  };
  const forget = () => {
    spent = 0;
    phase = '';
    lamps = false;
  };
  const trip = () => tripMinutes(AREAS[area].miles) / 60;
  const due = () => hour + owed / 60; // a hora certa, com o que falta acertar
  return {
    get area() { return AREAS[area]; },
    get sea() { return sea; },
    /** Como está hoje o mar de peixe: não se diz, nota-se. */
    get luck() { return fortune < LUCK[0] ? 'fraca' : fortune < LUCK[1] ? 'normal' : 'boa'; },
    /** Como se encontra o peixe agora: 'sonda' ou 'vista'. Também não se diz. */
    get found() {
      const [sonar, sight] = FOUND[kind()];
      if (lean < sonar) return 'sonda';
      if (lean < sonar + sight) return 'vista';
      const swapped = lean > (1 + sonar + sight) / 2;
      return (Math.floor(hour / TURN) % 2 === 1) !== swapped ? 'sonda' : 'vista';
    },
    get hour() { return hour; },
    get darkness() { return darknessAt(hour); },
    get dark() { return isDark(hour); },
    /** Hora a que se costuma voltar hoje. */
    get home() { return home; },
    /** Horas de viagem até ao peixe. */
    get trip() { return trip(); },
    /** Lanços inteiros que cabem numa noite, saindo a esta hora, com o regresso antes das 5. */
    lancesAt: (from = NIGHT.from) => lancesPerNight(AREAS[area].miles, oldWinch(), from),
    /** Quem volta às 5 já não tem tempo para outro lanço inteiro, contando com o regresso. Quem volta às 17 não tem limite. */
    get full() {
      if (home !== HOME.night) return false;
      const { miles } = AREAS[area];
      if (!phase) return lancesFrom(due(), miles, oldWinch()) < 1;
      const rest = Math.max(0, until('luz') - spent) + minutesFrom('cerco', oldWinch());
      return !fits(due(), rest, miles);
    },
    /** Já passa da hora a que se costuma voltar. */
    get late() { return hour >= home; },
    /** Horas no mar para lá dessa. */
    get extra() { return Math.max(0, hour - home); },
    get state() { return { area, rolled, hour: Math.round(due() * 100) / 100, way: Math.round(way * 100) / 100, sea, fortune, lean, home }; },
    /** De manhã sabe-se onde está a morrer o peixe e que vento faz; são os mesmos o dia todo. */
    morning() {
      if (!rolled) {
        area = Math.floor(Math.random() * AREAS.length);
        sea = Math.random();
        fortune = Math.random();
        lean = Math.random();
      }
      rolled = true;
    },
    endDay() { rolled = false; },
    /** Horas a que ainda dá para voltar ao mar, depois de descansar: [{ hour, rest, night }]. canNight: hoje pode pescar-se de noite. */
    rests(canNight, away = 0) {
      const travel = trip();
      const slots = REST.hours.map((rest) => {
        const back = Math.ceil(hour + away + rest);
        const byDay = !night() && back + travel <= HOME.day - REST.left;
        const at = night() || byDay ? back : Math.max(REST.dusk, back);
        return { hour: at, rest: Math.floor(at - hour - away), night: !byDay };
      });
      return slots.filter((slot, i) => (!slot.night || (canNight && lancesPerNight(AREAS[area].miles, oldWinch(), slot.hour) > 0)) && slot.hour !== slots[i - 1]?.hour);
    },
    /** back: hora a que se costuma voltar; sem ela, a do dia ou a da noite. */
    embark(at, back = HOME[kind()]) {
      hour = at;
      home = back;
      way = owed = 0;
      forget();
    },
    /** Horas que passam de uma vez. */
    pass(hours) { hour += hours; },
    /** Em viagem, 1 segundo é 1 minuto. done: parte da ida já feita. Devolve os litros que ela gastou agora, uma vez por saída. */
    sail(dt, done = way) {
      hour += dt / 60;
      const litres = Math.max(0, done - way) * AREAS[area].litres;
      way = Math.max(way, done);
      return litres;
    },
    /** A faina no pesqueiro. now: a fase de agora (ver PHASES), ou null sem lanço que caiba. Dentro de cada uma, 1 segundo é 1 minuto até ela gastar os seus. */
    work(dt, now) {
      const step = Math.min(owed, CATCH_UP * dt);
      hour += step / 60;
      owed -= step;
      const at = now ? ORDER.indexOf(now) : -1;
      if (phase && ORDER.indexOf(phase) >= ORDER.indexOf('cerco') && at < ORDER.indexOf(phase)) { // o lanço acabou, bem ou mal
        jump(until(ORDER.at(-1)));
        forget();
      }
      if (!now || (!phase && this.full)) return;
      if (now === 'luz') lamps = true;
      if (at > ORDER.indexOf(phase)) {
        phase = now;
        if (at >= ORDER.indexOf('cerco')) jump(until(now, true));
      }
      const more = Math.min(dt, Math.max(0, until(phase) - spent));
      spent += more;
      hour += more / 60;
    },
    /** Larga-se o pesqueiro: o que faltava acertar passa já. */
    leave() {
      hour = due();
      owed = 0;
      forget();
    },
  };
}
