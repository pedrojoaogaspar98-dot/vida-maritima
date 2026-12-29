// Ecrã da hora de embarque: é o mestre que a dá, conforme a distância a que está a morrer o peixe.
import { PROVINCES } from './bases.js';
import { EMBARK, isDark, sayHour } from './clock.js';

const $ = (id) => document.getElementById(id);

/** anchorage: onde ficou o dourado, que pode atrasar o embarque. bases: se hoje se muda de praia. */
export function createHours(clock, anchorage, bases) {
  const dialog = $('hours');
  const travelWords = ({ name, travel }) => `O peixe está a morrer ${name}: ${travel} hora${travel > 1 ? 's' : ''} de viagem.`;
  const list = $('hours-list');
  let back = null;

  $('hours-back').addEventListener('click', () => {
    dialog.close();
    back();
  });
  dialog.addEventListener('cancel', (event) => event.preventDefault());

  /** options: [{ hour, words, pick }], um botão por hora. */
  function show(title, options) {
    $('hours-title').textContent = title;
    list.replaceChildren(...options.map(({ hour, words, pick }) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'go';
      const small = document.createElement('small');
      small.textContent = words;
      button.append(`${hour % 24} HORA${hour % 24 === 1 ? '' : 'S'} `, small);
      button.addEventListener('click', () => {
        dialog.close();
        pick();
      });
      return button;
    }));
    list.style.gridTemplateColumns = `repeat(${options.length}, 1fr)`;
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  return {
    /** then(): hora dada. onBack: voltar a escolher entre dia e noite. */
    open(night, then, onBack) {
      back = onBack;
      const { travel } = clock.area;
      const late = anchorage.delay;
      $('hours-where').textContent = `${travelWords(clock.area)} ${anchorage.reason}`.trim();
      const { to } = bases;
      const until = night ? 'às 7 da manhã' : 'às 17 horas';
      $('hours-until').textContent = to ? `Hoje é viagem: chega-se a ${to.name}, ${PROVINCES[to.province]}, ${until}.` : night ? 'Escurece pelas 18:30. Costuma-se voltar às 7 da manhã.' : 'Costuma-se voltar às 17 horas.';
      show('HORA DE EMBARQUE', EMBARK[night ? 'night' : 'day'].map((hour) => {
        const there = hour + late + travel;
        return { hour, words: `chegas às ${sayHour(there)}${night ? (isDark(there) ? ', já escuro' : ', ainda claro') : ''}`, pick: () => { clock.embark(hour + late); then(); } };
      }));
    },
    /** Depois da venda, a que horas se volta ao mar. slots: de clock.rests. then(slot): escolhida. */
    rest(slots, then, onBack) {
      back = onBack;
      $('hours-where').textContent = `Os homens vão a casa descansar. ${travelWords(clock.area)}`;
      $('hours-until').textContent = `São ${sayHour(clock.hour)}.`;
      show('VOLTAR AO MAR', slots.map((slot) => ({ hour: slot.hour, words: `descanso de ${slot.rest} h, chegas às ${sayHour(slot.hour + clock.area.travel)}`, pick: () => then(slot) })));
    },
  };
}
