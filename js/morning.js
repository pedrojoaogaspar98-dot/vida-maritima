// O cartão do jogo: mostra o dia, a praia, a semana e três factos: o que se apanhou ontem, o rumo provável e a lua. O que cada botão faz está em week.js.
import { PROVINCES, here } from './bases.js';
import { DAYS } from './calendar.js';

const SHORT = ['Se', 'Te', 'Qa', 'Qi', 'Sx', 'Sá', 'Do'];
/** Rumos para o lado do mar, de norte a sul pelo oeste: a leste é terra. Os pares são os do rumor; os ímpares, compostos, os do rumo provável. */
const COURSES = ['norte', 'norte-noroeste', 'noroeste', 'oeste-noroeste', 'oeste', 'oeste-sudoeste', 'sudoeste', 'sul-sudoeste', 'sul'];
const CATCH = [0.45, 0.8]; // até aqui, muito peixe; até aqui, pouco; daí em diante, ninguém apanhou
const $ = (id) => document.getElementById(id);

/** Sorteios de 0 a 1, sempre os mesmos para a mesma semente (mulberry32). */
function drawsFrom(seed) {
  let state = Math.floor(seed * 2 ** 32) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mix = Math.imul(state ^ (state >>> 15), state | 1);
    mix ^= mix + Math.imul(mix ^ (mix >>> 7), mix | 61);
    return ((mix ^ (mix >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** De onde sai tudo o que se conta na praia: quanto se apanhou, a que milhas do certo e os rumos, em índices de COURSES. */
function drawRumour(seed) {
  const draw = drawsFrom(seed);
  const caught = draw();
  const off = Math.floor(draw() * 3) - 1;
  const at = 2 * Math.floor(draw() * 5);
  const beside = draw() < 0.5 ? -1 : 1;
  return { caught, off, at, course: COURSES[at + beside] ? at + beside : at - beside };
}

/** O rumo provável de hoje, de 0 (norte) a 8 (sul) pelo oeste: é para lá que fica a zona do peixe (ver patrol.js). */
export const courseOf = (seed) => drawRumour(seed).course;

/** O lembrete da hora de embarque: para onde e a que distância está a morrer o peixe, sem números. Vem do mesmo rumo provável. far: a distância em palavras. */
export function reminderOf(seed, far) {
  const { course } = drawRumour(seed);
  const side = course <= 1 ? 'para norte' : course >= COURSES.length - 2 ? 'para sul' : 'ao largo';
  return `Peixe a morrer ${side}, ${far}.`;
}

/** O que se conta na praia: [o que se apanhou ontem, o rumo provável]. seed: a do dia, que se guarda com o jogo. miles: as do peixe de hoje. told: o que ontem se vendeu (ver rumour.js); sem isso, fala-se dos outros. */
export function rumourOf(seed, miles, told = null) {
  const { caught, off, at, course } = drawRumour(seed);
  if (told) return [`Alguém apanhou ${told.much ? 'muito' : 'pouco'} peixe a ${told.miles} ${told.miles === 1 ? 'milha' : 'milhas'} a ${COURSES[told.sector * 2]}.`, `Rumo provável: ${COURSES[course]}.`];
  return [
    caught < CATCH[1] ? `Alguém apanhou ${caught < CATCH[0] ? 'muito' : 'pouco'} peixe a ${miles + off} milhas a ${COURSES[at]}.` : 'Ninguém apanhou peixe ontem.',
    `Rumo provável: ${COURSES[course]}.`,
  ];
}

export function createMorning({ calendar, clock, moon, bases, job, rumour }) {
  const cells = DAYS.map((name, i) => {
    const cell = document.createElement('span');
    cell.textContent = SHORT[i];
    cell.setAttribute('aria-label', name);
    if (i === DAYS.length - 1) cell.setAttribute('aria-disabled', 'true');
    return cell;
  });
  $('day-week').replaceChildren(...cells);
  return {
    draw() {
      const { to } = bases;
      const { canDay, canNight } = calendar;
      $('day-title').textContent = calendar.name.toUpperCase();
      $('day-place').textContent = to ? `${here.name} → ${to.name}` : `${here.name}, ${PROVINCES[here.province]}`;
      cells.forEach((cell, i) => {
        cell.className = i === calendar.day ? 'today' : i === DAYS.length - 1 ? 'off' : i < calendar.day ? 'past' : '';
      });
      const [caught, course] = rumourOf(clock.sea, clock.area.miles, rumour.told);
      $('day-caught').textContent = caught;
      $('day-course').textContent = course;
      $('day-moon').textContent = moon.words;
      $('day-notice').hidden = !job.unseen;
      $('day-notice-words').textContent = `Nova proposta de ${job.boats ? 'barco' : 'rapa'}`;
      $('day-start').disabled = !canDay;
      $('day-night').disabled = !canNight;
    },
  };
}
