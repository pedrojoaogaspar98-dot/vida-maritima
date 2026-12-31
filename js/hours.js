// Ecrã da hora de embarque: o mestre dá a hora que quiser, no relógio, só com um lembrete de onde está a morrer o peixe. E o de voltar ao mar depois de descansar.
import { departureOf, homeOf, sayHour } from './clock.js';
import { reminderOf } from './morning.js';
import { sayMinutes } from './scale.js';

const FIRST = 6;            // hora com que o ecrã abre
const STEP = 0.5;           // h de cada toque
const HOLD = [450, 110];    // ms com o dedo em cima até as horas correrem, e entre cada uma
const $ = (id) => document.getElementById(id);

/** anchorage: onde ficou o dourado, que pode atrasar o embarque. */
export function createHours(clock, anchorage) {
  const [dialog, again] = [$('hours'), $('again')];
  let chosen = FIRST;
  let night = false;
  let then = null;
  let back = null;
  let timer = 0;
  let ran = false; // as horas correram com o dedo em cima: o toque que as acaba não conta

  /** O relógio dá a volta: depois das 23:30 vem 0:00. */
  function turn(by) {
    chosen = (chosen + by + 24) % 24;
    $('hours-hour').textContent = sayHour(chosen);
  }
  const release = () => clearTimeout(timer);
  for (const [id, by] of [['hours-early', -STEP], ['hours-late', STEP]]) {
    const button = $(id);
    button.addEventListener('pointerdown', () => {
      release();
      ran = false;
      const run = () => {
        ran = true;
        turn(by);
        timer = setTimeout(run, HOLD[1]);
      };
      timer = setTimeout(run, HOLD[0]);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, release);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
    button.addEventListener('click', () => {
      if (!ran) turn(by);
      ran = false;
    });
  }
  window.addEventListener('blur', release);
  $('hours-go').addEventListener('click', () => {
    release();
    dialog.close();
    const hour = departureOf(chosen, night);
    clock.embark(hour + anchorage.delay, homeOf(hour));
    then();
  });
  $('again-back').addEventListener('click', () => {
    again.close();
    back();
  });
  for (const one of [dialog, again]) one.addEventListener('cancel', (event) => event.preventDefault());

  return {
    /** next(): hora dada. keep: volta-se do ecrã seguinte, com a hora já escolhida. */
    open(isNight, next, keep = false) {
      [night, then] = [isNight, next];
      if (!keep) chosen = FIRST;
      turn(0);
      $('hours-where').textContent = reminderOf(clock.sea, clock.area.name);
      dialog.showModal();
    },
    /** Depois da venda, a que horas se volta ao mar. slots: de clock.rests. pick(slot): escolhida. onBack: afinal não se descansa. */
    rest(slots, pick, onBack) {
      back = onBack;
      const { name, miles } = clock.area;
      $('again-where').textContent = `Os homens vão a casa descansar. O peixe está a morrer ${name}: ${miles} milhas, ${sayMinutes(clock.trip * 60)} de viagem.`;
      $('again-until').textContent = `São ${sayHour(clock.hour)}.`;
      const fit = (from) => { const n = clock.lancesAt(from); return n === 0 ? 'não cabe nenhum lanço' : n === 1 ? 'cabe 1 lanço' : `cabem ${n} lanços`; };
      $('again-list').replaceChildren(...slots.map((slot) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'go';
        const small = document.createElement('small');
        small.textContent = `descanso de ${slot.rest} h, chegas às ${sayHour(slot.hour + clock.trip)}${slot.night ? `, ${fit(slot.hour)}` : ''}`;
        button.append(`${slot.hour % 24} HORA${slot.hour % 24 === 1 ? '' : 'S'} `, small);
        button.addEventListener('click', () => {
          again.close();
          pick(slot);
        });
        return button;
      }));
      $('again-list').style.gridTemplateColumns = `repeat(${slots.length}, 1fr)`;
      again.showModal();
      again.scrollTop = 0;
    },
  };
}
