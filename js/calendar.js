// Calendário da faina: de segunda a sábado, com a última noite na sexta; o domingo é folga. Também lembra a renda da lobá.
import { safeNumber } from './save.js';

export const DAYS = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];
export const RENT = 15000;  // Kz por mês, por conta do dono
const WORKDAYS = 6;         // de segunda a sábado
const LAST_NIGHT = 4;       // sexta: a noite acaba no sábado de manhã e segue-se a folga
const MONTH = 4;            // semanas

export function createCalendar() {
  let worked = 0; // dias de trabalho já passados
  let settled = 0; // dia de trabalho em que já se tratou da renda
  let late = false; // a última saída acabou já hoje, de madrugada ou de manhã
  const calendar = {
    /** Hoje pesca-se de noite. Escolhe-se todas as manhãs. */
    night: false,
    get worked() { return worked; },
    /** Dias passados desde o princípio, com os domingos. */
    get date() { return worked + Math.floor(worked / WORKDAYS); },
    get day() { return worked % WORKDAYS; },
    get week() { return Math.floor(worked / WORKDAYS) + 1; },
    get name() { return DAYS[calendar.day]; },
    /** Dia da semana a esta hora da faina: depois da meia-noite (24) já é o seguinte. */
    nameAt: (hour) => DAYS[(calendar.day + Math.floor(hour / 24)) % DAYS.length],
    get monday() { return calendar.day === 0; },
    get saturday() { return calendar.day === WORKDAYS - 1; },
    get friday() { return calendar.day === LAST_NIGHT; },
    /** Quem chegou hoje do mar só volta a embarcar à tarde. */
    get late() { return late; },
    get canDay() { return !late; },
    get canNight() { return !calendar.saturday; },
    /** Acabando a esta hora, acabou a semana? No sábado, ou na sexta se a faina entrou pela noite dentro. */
    endsWeek: (hour) => calendar.saturday || (calendar.friday && (calendar.night || hour >= 24)),
    /** Passa ao dia de trabalho seguinte, ou a segunda se acabou a semana. hour: a que horas acabou este. */
    next(hour) {
      const ends = calendar.endsWeek(hour);
      worked += ends ? WORKDAYS - calendar.day : 1;
      late = !ends && hour >= 24;
    },
    /** Semanas até se pagar outra vez a renda. */
    get rentIn() { return MONTH - ((calendar.week - 1) % MONTH); },
    /** É segunda de manhã, passou um mês e a renda ainda não foi tratada? Só responde que sim uma vez. */
    rentDue() {
      if (!calendar.monday || settled === worked) return false;
      settled = worked;
      return (calendar.week - 1) % MONTH === 0;
    },
    get state() { return { worked, settled, late, night: calendar.night }; },
    restore(saved) {
      worked = Math.floor(safeNumber(saved?.worked, 0, 1e6, 0));
      settled = Math.floor(safeNumber(saved?.settled, 0, worked, 0));
      late = saved?.late === true && !calendar.monday && !calendar.saturday;
      calendar.night = saved?.night === true;
    },
  };
  return calendar;
}
