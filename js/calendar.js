// Calendário da faina: trabalha-se de segunda a sábado e o domingo é folga. Também lembra a renda da lobá.
import { safeNumber } from './save.js';

export const DAYS = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];
export const RENT = 15000;  // Kz por mês
const WORKDAYS = 6;         // de segunda a sábado
const MONTH = 4;            // semanas

export function createCalendar() {
  let worked = 0; // dias de trabalho já passados
  let owed = 0;   // Kz de renda em atraso
  let settled = 0; // dia de trabalho em que já se tratou da renda
  const calendar = {
    /** Hoje pesca-se de noite. Escolhe-se todas as manhãs. */
    night: false,
    get worked() { return worked; },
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
    /** Renda ao fim de cada mês, na segunda de manhã. Devolve { paid, owed } ou null se ainda não é dia. */
    payRent(player) {
      if (!calendar.monday || settled === worked) return null;
      settled = worked;
      if ((calendar.week - 1) % MONTH === 0) owed += RENT;
      if (!owed) return null;
      const paid = Math.min(player.money, owed);
      player.money -= paid;
      owed -= paid;
      return { paid, owed };
    },
    get state() { return { worked, owed, settled, night: calendar.night }; },
    restore(saved) {
      worked = Math.floor(safeNumber(saved?.worked, 0, 1e6, 0));
      owed = safeNumber(saved?.owed, 0, 1e9, 0);
      settled = Math.floor(safeNumber(saved?.settled, 0, worked, 0));
      calendar.night = saved?.night === true;
    },
  };
  return calendar;
}
