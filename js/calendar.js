// Calendário da faina: trabalha-se de segunda a sábado e o domingo é folga. Também lembra a renda da lobá.
import { safeNumber } from './save.js';

export const DAYS = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];
export const RENT = 15000;  // Kz por mês, por conta do dono
const WORKDAYS = 6;         // de segunda a sábado
const MONTH = 4;            // semanas

export function createCalendar() {
  let worked = 0; // dias de trabalho já passados
  let settled = 0; // dia de trabalho em que já se tratou da renda
  const calendar = {
    /** Hoje pesca-se de noite. Escolhe-se todas as manhãs. */
    night: false,
    get worked() { return worked; },
    /** Dias passados desde o princípio, com os domingos. */
    get date() { return worked + Math.floor(worked / WORKDAYS); },
    get day() { return worked % WORKDAYS; },
    get week() { return Math.floor(worked / WORKDAYS) + 1; },
    get name() { return DAYS[calendar.day]; },
    /** "Segunda-feira" → "Seg" */
    get short() { return calendar.name.slice(0, 3); },
    get monday() { return calendar.day === 0; },
    get saturday() { return calendar.day === WORKDAYS - 1; },
    /** Passa ao dia de trabalho seguinte; de sábado salta para segunda. */
    next() { worked += 1; },
    /** Semanas até se pagar outra vez a renda. */
    get rentIn() { return MONTH - ((calendar.week - 1) % MONTH); },
    /** É segunda de manhã, passou um mês e a renda ainda não foi tratada? Só responde que sim uma vez. */
    rentDue() {
      if (!calendar.monday || settled === worked) return false;
      settled = worked;
      return (calendar.week - 1) % MONTH === 0;
    },
    get state() { return { worked, settled, night: calendar.night }; },
    restore(saved) {
      worked = Math.floor(safeNumber(saved?.worked, 0, 1e6, 0));
      settled = Math.floor(safeNumber(saved?.settled, 0, worked, 0));
      calendar.night = saved?.night === true;
    },
  };
  return calendar;
}
