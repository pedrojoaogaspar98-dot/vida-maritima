// Calendário da faina: de segunda a sábado, com a última noite na sexta; o domingo é folga. Também lembra a renda da lobá.
import { safeNumber } from './save.js';

export const DAYS = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];
export const RENT = 15000;  // Kz por mês, por conta do dono
const WORKDAYS = 6;         // de segunda a sábado
const LAST_NIGHT = 4;       // sexta: a noite acaba no sábado de manhã e segue-se a folga
const MONTH = 4;            // semanas
const NOON = 12;            // quem chega até ao meio-dia ainda embarca nessa tarde

export function createCalendar() {
  let worked = 0; // dias de trabalho já passados
  let settled = 0; // dia de trabalho em que já se tratou da renda
  let late = false; // a última saída acabou já hoje, de madrugada ou de manhã
  let opening = 0;  // dia de trabalho que abriu esta semana: a segunda, ou outro se se voltou do mar mais tarde
  let away = { missed: [], restless: false }; // o que a última saída custou: dias perdidos no mar e a folga
  /** O que vem a seguir, se este dia acabar a esta hora: contam-se os dias que passaram no mar. */
  function after(hour) {
    const landed = calendar.day + Math.floor(hour / 24); // dia em que se chegou; 6 é domingo e 7 a segunda seguinte
    const isLate = hour >= 24 && hour % 24 <= NOON;
    let target = landed + (isLate ? 0 : 1);
    const missed = [];
    for (let day = calendar.day + 1; day < target; day += 1) if (day % DAYS.length <= LAST_NIGHT) missed.push(DAYS[day % DAYS.length]);
    const weekday = target % DAYS.length;
    // Voltar no sábado de manhã, ou da noite de sexta, dá logo a folga.
    const off = weekday === WORKDAYS || (weekday === WORKDAYS - 1 && (isLate || (calendar.friday && calendar.night)));
    if (off) target += DAYS.length - weekday;
    const week = Math.floor(target / DAYS.length);
    return { ends: week > 0, day: target % DAYS.length, week, isLate: isLate && !off, missed, restless: landed >= WORKDAYS };
  }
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
    /** Primeiro dia de faina da semana: quase sempre a segunda. */
    get opening() { return worked === opening; },
    get saturday() { return calendar.day === WORKDAYS - 1; },
    get friday() { return calendar.day === LAST_NIGHT; },
    /** Quem chegou hoje do mar só volta a embarcar à tarde. */
    get late() { return late; },
    get canDay() { return !late; },
    get canNight() { return !calendar.saturday; },
    /** Acabando a esta hora, acabou a semana? */
    endsWeek: (hour) => after(hour).ends,
    /** Passa ao próximo dia em que se embarca. hour: a que horas acabou este. O que se perdeu fica em away. */
    next(hour) {
      const { ends, day, week, isLate, missed, restless } = after(hour);
      worked = (calendar.week - 1 + week) * WORKDAYS + day;
      if (ends) opening = worked;
      late = isLate;
      away = { missed, restless };
    },
    /** Dias de trabalho parados em terra, a seguir ao que acabou. */
    skip(days) {
      const { week, opening: fresh } = calendar;
      worked += days;
      if (fresh || calendar.week > week) opening = worked; // a semana só abre quando se volta a trabalhar
      late = false;
    },
    /** Parando estes dias, passa-se à semana seguinte? */
    skipEnds: (hour, days) => after(hour).day + days >= WORKDAYS,
    get away() { return away; },
    /** Semanas até se pagar outra vez a renda. */
    get rentIn() { return MONTH - ((calendar.week - 1) % MONTH); },
    /** É o primeiro dia da semana, passou um mês e a renda ainda não foi tratada? Só responde que sim uma vez. */
    rentDue() {
      if (!calendar.opening || settled === worked) return false;
      settled = worked;
      return (calendar.week - 1) % MONTH === 0;
    },
    get state() { return { worked, settled, opening, late, away, night: calendar.night }; },
    restore(saved) {
      worked = Math.floor(safeNumber(saved?.worked, 0, 1e6, 0));
      settled = Math.floor(safeNumber(saved?.settled, 0, worked, 0));
      opening = Math.floor(safeNumber(saved?.opening, worked - calendar.day, worked, worked - calendar.day));
      away = { missed: Array.isArray(saved?.away?.missed) ? saved.away.missed.filter((name) => DAYS.includes(name)) : [], restless: saved?.away?.restless === true };
      late = saved?.late === true && !calendar.saturday;
      calendar.night = saved?.night === true;
    },
  };
  return calendar;
}
