// A escala da faina: tempo, distância e fundura (valores do utilizador). Só contas: a mesma entrada dá sempre a mesma saída.
// Só o relógio é comprimido: 1 segundo é 1 minuto do jogo. As milhas e os metros de fundo são os verdadeiros.

/** Nós a que se viaja: a arte, com as cubas atrás, e o dourado sozinho com o peixe. */
export const KNOTS = { arte: 6.5, dourado: 17 };
/** O mesmo da arte, com o jogador a carregar em ACELERAR e em TRAVAR. */
export const PUSHED = { fast: 9, astern: -4 };
export const MILE = 1852;                      // m
/** A noite, em horas: 29 são as 5 da manhã seguinte. */
export const NIGHT = { from: 19, to: 29 };
/** Minutos de cada fase de um lanço. */
export const PHASES = { procura: 60, luz: 30, cerco: 15, alar: 40, arrumar: 20 };
export const ORDER = Object.keys(PHASES);
export const OLD_WINCH = 60;                   // minutos a alar com o guincho velho
const COAST = 10;                              // m de fundo junto à costa
const FALL = [2.27, 0.07];                     // m por milha, e quanto aumenta a cada milha

/** Minutos de viagem. */
export const tripMinutes = (miles, knots = KNOTS.arte) => Math.round((miles / knots) * 60);
/** Milhas andadas nestes minutos. */
export const milesIn = (minutes, knots = KNOTS.arte) => (minutes / 60) * knots;
/** "46 min"; "1 h 32". */
export const sayMinutes = (minutes) => {
  const whole = Math.round(minutes);
  return whole < 60 ? `${whole} min` : `${Math.floor(whole / 60)} h${whole % 60 ? ` ${String(whole % 60).padStart(2, '0')}` : ''}`;
};

/** Metros de fundo a estas milhas da costa: 10 na costa, 23 às 5, 40 às 10 e 60 às 15. */
export const depthAt = (miles) => COAST + FALL[0] * miles + FALL[1] * miles * miles;

const OFFING = [1, 0.2]; // milhas: ao longo da costa, o contramestre afasta-se até aqui, e quanto por cada milha andada
/** Milhas à costa depois de um troço da viagem. offing: as de antes; west: milhas andadas nele para oeste; sailed: todas as que já se andou. */
export const offingAfter = (offing, west, sailed) => Math.min(sailed, Math.max(Math.min(OFFING[0], OFFING[1] * sailed), offing + west));

export const phaseMinutes = (phase, oldWinch = false) => (phase === 'alar' && oldWinch ? OLD_WINCH : PHASES[phase]);
/** Minutos desta fase até ao fim do lanço, com ela. */
export const minutesFrom = (phase, oldWinch = false) => ORDER.slice(ORDER.indexOf(phase)).reduce((sum, name) => sum + phaseMinutes(name, oldWinch), 0);
export const lanceMinutes = (oldWinch = false) => minutesFrom(ORDER[0], oldWinch);

/** Estes minutos de trabalho ainda deixam chegar à boia até às 5? hour: a de agora, no pesqueiro. */
export const fits = (hour, minutes, miles) => Math.round(hour * 60) + minutes + tripMinutes(miles) <= NIGHT.to * 60;
/** Lanços inteiros que cabem, já no pesqueiro a esta hora. */
export const lancesFrom = (hour, miles, oldWinch = false) => Math.max(0, Math.floor((NIGHT.to * 60 - tripMinutes(miles) - Math.round(hour * 60)) / lanceMinutes(oldWinch)));
/** Lanços de uma noite, saindo da boia a esta hora. */
export const lancesPerNight = (miles, oldWinch = false, hour = NIGHT.from) => lancesFrom(hour + tripMinutes(miles) / 60, miles, oldWinch);

// O que pode acontecer pelo caminho: a que parte da viagem, e em que parte dos dias.
const EVENTS = [
  { id: 'vento', at: 0.28, share: 0.5, words: 'O vento levantou' },
  { id: 'mancha', at: 0.45, share: 0.6, words: 'A sonda marcou uma mancha a meio do caminho' },
  { id: 'arte', at: 0.68, share: 0.6, words: 'Outra arte ao longe' },
];
/** O que acontece hoje na viagem: [{ id, minute, words }]. seed: de 0 a 1, um por dia. */
export const eventsOf = (seed, minutes) => EVENTS.filter(({ share }, i) => (seed * 97 * (i + 1) + i * 0.37) % 1 < share).map(({ id, at, words }) => ({ id, words, minute: Math.round(at * minutes) }));
