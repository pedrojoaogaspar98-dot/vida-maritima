// O relógio da faina: a que horas se embarca, quanto se demora a chegar ao peixe, quando escurece e a que horas é preciso voltar.
import { safeNumber } from './save.js';

/** Onde está a morrer o peixe. travel: horas de viagem; miles: a distância que se diz, em milhas; range: m da boia até lá; pay: quanto mais pedem os homens. */
export const AREAS = [
  { name: 'perto', travel: 1, miles: 5, range: [150, 230], pay: 0.9 },
  { name: 'ao largo', travel: 2, miles: 10, range: [220, 340], pay: 1 },
  { name: 'longe', travel: 4, miles: 15, range: [340, 480], pay: 1.25 },
];
/** "4-6": uma milha para cada lado. */
export const sayMiles = ({ miles }) => `${miles - 1}-${miles + 1}`;
const LANCE = 4;                             // horas de uma noite que leva um lanço, com a espera pela luz e a alagem
const OPEN = 1;                              // a do costume, quando não há outra guardada
export const EMBARK = { day: [6, 7], night: [14, 15, 16] }; // horas que o mestre pode dar
const HOME = { day: 17, night: 31 };         // hora de voltar; 31 são as 7 da manhã seguinte
const HALFWAY = { day: 7, night: 19 };       // hora a que se continua, sem relógio guardado
const DAYLIGHT = [6, 18];                    // horas do dia; o resto é a noite
const HOUR = { day: 100, night: 150 };       // s por hora, já no mar: 20 min o dia inteiro, 30 a noite, que é o tempo principal de pesca
const DUSK = [17.5, 18.75];                  // horas entre o pôr do sol e o escuro
const DAWN = [5, 6.25];
const LUCK = [0.2, 0.8];                     // 1 em cada 5 saídas é fraca e 1 em cada 5 é boa
// Como se encontra hoje o peixe: parte dos dias em que é mais à sonda e em que é mais à vista (aves de dia, luz de noite); no resto, as duas coisas.
const FOUND = { day: [0.65, 0.25], night: [0.45, 0.45] };
const TURN = 3;                              // horas até trocar, nos dias das duas coisas
const REST = { hours: [3, 5, 7], left: 2, dusk: 14 }; // descanso a meio do dia: horas à escolha, quantas têm de sobrar para pescar até à hora de voltar, e a que horas já se embarca para a noite
const DARK = 0.6;                            // escuridão a partir da qual já é noite

const smooth = ([from, to], x) => {
  const k = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
const darknessAt = (hour) => {
  const h = hour % 24;
  return h < 12 ? 1 - smooth(DAWN, h) : smooth(DUSK, h);
};
/** 14.5 → "14:30", de 10 em 10 minutos. */
export const sayHour = (hour) => {
  const tens = Math.floor(hour * 6 + 1e-6);
  return `${Math.floor(tens / 6) % 24}:${tens % 6}0`;
};
const secondsPerHour = (hour) => {
  const h = hour % 24;
  return h >= DAYLIGHT[0] && h < DAYLIGHT[1] ? HOUR.day : HOUR.night;
};
export const isDark = (hour) => darknessAt(hour) > DARK;

/** night(): hoje pesca-se de noite? */
export function createClock(night, saved) {
  const kind = () => (night() ? 'night' : 'day');
  const known = AREAS[saved?.area] !== undefined;
  let area = known ? saved.area : OPEN;
  let rolled = known && saved.rolled === true; // já se sabe onde está hoje o peixe
  let hour = safeNumber(saved?.hour, 0, 1000, HALFWAY[kind()]);
  let sea = safeNumber(saved?.sea, 0, 1, Math.random()); // de onde saem o vento e as correntes do dia (current.js)
  let fortune = safeNumber(saved?.fortune, 0, 1, 0.5); // de onde sai a sorte do dia
  let lean = safeNumber(saved?.lean, 0, 1, Math.random()); // de onde sai como hoje se encontra o peixe
  let way = safeNumber(saved?.way, 0, 1, 1);   // parte da viagem de ida já feita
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
    get home() { return HOME[kind()]; },
    /** Horas a que se costuma voltar, de dia e de noite. */
    get homes() { return HOME; },
    /** Lanços que cabem numa noite com o peixe a esta distância, embarcando à última hora: é uma conta para o mestre, não um limite. */
    get lances() { return Math.max(1, Math.floor((HOME.night - EMBARK.night.at(-1) - 2 * AREAS[area].travel) / LANCE)); },
    /** Já passa da hora a que se costuma voltar. */
    get late() { return hour >= HOME[kind()]; },
    /** Horas no mar para lá dessa. */
    get extra() { return Math.max(0, hour - HOME[kind()]); },
    get state() { return { area, rolled, hour: Math.round(hour * 100) / 100, way: Math.round(way * 100) / 100, sea, fortune, lean }; },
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
    rests(canNight) {
      const { travel } = AREAS[area];
      const slots = REST.hours.map((rest) => {
        const back = Math.ceil(hour + rest);
        const byDay = !night() && back < REST.dusk && back + travel <= HOME.day - REST.left;
        const at = night() || byDay ? back : Math.max(REST.dusk, back);
        return { hour: at, rest: Math.floor(at - hour), night: !byDay };
      });
      return slots.filter((slot, i) => (!slot.night || (canNight && slot.hour + travel <= HOME.night - REST.left)) && slot.hour !== slots[i - 1]?.hour);
    },
    embark(at) {
      hour = at;
      way = 0;
    },
    /** Horas que passam de uma vez. */
    pass(hours) { hour += hours; },
    /** Horas de viagem daqui até à boia, a reboque. */
    get back() { return way * AREAS[area].travel; },
    /** away: m da arte à boia. As horas de viagem passam à medida que se afasta. Devolve as que passaram agora. */
    update(dt, away) {
      const done = Math.max(way, Math.min(1, away / AREAS[area].range[0]));
      const travelled = (done - way) * AREAS[area].travel;
      way = done;
      hour += travelled + dt / secondsPerHour(hour);
      return travelled;
    },
  };
}
