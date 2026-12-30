// A lua: a escura (as noites à volta da Lua Nova), o luar, o fogo na água e as marés. Vem do calendário, por isso não se guarda.
// Na escura acha-se mais peixe, mas a maré é viva e puxa mais. Com luar o peixe anda espalhado e fundo, mas pode sair-se na mesma.

const CYCLE = 29.5;        // dias
const FIRST = 27.5;        // idade da lua no primeiro dia: faltam dois para a Lua Nova
const DARK_ENDS = 6;       // dias, antes e depois da Lua Nova, até onde vai a escura
const FULL = 11;           // daqui em diante é Lua Cheia
/** Dias da Lua Nova → vezes os sinais do costume (45 a 100 s): 28 a 62 na escura, 75 a 167 na Lua Cheia. */
const PACE = [[1, 1.61], [3.75, 1.27], [8, 0.81], [12.5, 0.6]];
const TIDE = [0.8, 1.3];   // vezes a corrente do dia, da maré morta à viva
const LIVELY = 0.7;        // força a partir da qual a maré é viva
const SLACK = 0.3;         // e abaixo da qual é morta
const NAMES = ['Lua nova', 'Lua crescente', 'Quarto crescente', 'Lua crescente', 'Lua cheia', 'Lua minguante', 'Quarto minguante', 'Lua minguante'];
/** As quatro fases do cartão do jogo: o nome e como se diz quando é a seguinte. */
const PHASES = [['nova', 'nova lua'], ['crescente', 'crescente'], ['cheia', 'cheia'], ['minguante', 'minguante']];
const SIGNS = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];

const smooth = (k) => {
  const t = Math.max(0, Math.min(1, k));
  return t * t * (3 - 2 * t);
};

/** A lua com esta idade, em dias. */
export function moonAt(age) {
  const phase = ((age % CYCLE) + CYCLE) % CYCLE;
  const away = Math.min(phase, CYCLE - phase); // dias da Lua Nova mais próxima
  const light = (1 - Math.cos((2 * Math.PI * phase) / CYCLE)) / 2;
  const pull = (2 * light - 1) ** 2;
  let pace = PACE[0][1];
  PACE.forEach(([day, value], i) => {
    if (i === 0 || away <= PACE[i - 1][0]) return;
    const [from, before] = PACE[i - 1];
    pace = before + (value - before) * Math.min(1, (away - from) / (day - from));
  });
  const eighth = Math.round((phase / CYCLE) * 8) % 8;
  const tide = pull >= LIVELY ? 'maré viva' : pull <= SLACK ? 'maré morta' : 'maré média';
  return {
    phase: phase / CYCLE,
    /** Quanto alumia, de 0 a 1. */
    light,
    /** Quanto a noite é de escura: 1 na Lua Nova, 0 a seis dias dela. É também o fogo que há na água. */
    dark: 1 - smooth(away / DARK_ENDS),
    /** Quanto o luar espalha o peixe e tira efeito às cubas. */
    glare: smooth((away - DARK_ENDS) / (FULL - DARK_ENDS)),
    pace,
    /** Vezes a corrente. */
    tide: TIDE[0] + (TIDE[1] - TIDE[0]) * pull,
    sign: SIGNS[eighth],
    name: NAMES[eighth],
    tideName: tide,
  };
}

/** A lua por palavras: a fase em que se está e os dias inteiros até à seguinte. */
export function sayMoon(age) {
  const quarter = CYCLE / 4;
  const daysTo = (n) => Math.round(n * quarter - age);
  let at = Math.floor(age / quarter);
  if (daysTo(at + 1) <= 0) at += 1; // é hoje, umas horas mais tarde
  const [name] = PHASES[at % 4];
  if (daysTo(at) === 0) return `Lua ${name} hoje.`;
  const left = daysTo(at + 1);
  return `Lua ${name}, ${left === 1 ? 'falta 1 dia' : `faltam ${left} dias`} para a ${PHASES[(at + 1) % 4][1]}.`;
}

/** A lua de cada dia do calendário. */
export function createMoon(calendar) {
  let day = -1;
  let moon = null;
  return {
    get today() {
      if (day !== calendar.date) {
        day = calendar.date;
        moon = moonAt(FIRST + day);
      }
      return moon;
    },
    /** A de hoje, para o cartão do jogo. */
    get words() { return sayMoon(FIRST + calendar.date); },
  };
}
