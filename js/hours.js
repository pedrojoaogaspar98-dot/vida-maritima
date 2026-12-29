// Ecrã da hora de embarque: é o mestre que a dá, conforme a distância a que está a morrer o peixe.
import { PROVINCES } from './bases.js';
import { EMBARK, isDark, sayHour } from './clock.js';

const $ = (id) => document.getElementById(id);

/** anchorage: onde ficou o dourado, que pode atrasar o embarque. bases: se hoje se muda de praia. */
export function createHours(clock, anchorage, bases) {
  const dialog = $('hours');
  const list = $('hours-list');
  let back = null;

  $('hours-back').addEventListener('click', () => {
    dialog.close();
    back();
  });
  dialog.addEventListener('cancel', (event) => event.preventDefault());

  return {
    /** then(): hora dada. onBack: voltar a escolher entre dia e noite. */
    open(night, then, onBack) {
      back = onBack;
      const { name, travel } = clock.area;
      const late = anchorage.delay;
      $('hours-where').textContent = `O peixe está a morrer ${name}: ${travel} hora${travel > 1 ? 's' : ''} de viagem. ${anchorage.reason}`.trim();
      const { to } = bases;
      const until = night ? 'às 7 da manhã' : 'às 17 horas';
      $('hours-until').textContent = to ? `Hoje é viagem: chega-se a ${to.name}, ${PROVINCES[to.province]}, ${until}.` : night ? 'Escurece pelas 18:30. Costuma-se voltar às 7 da manhã.' : 'Costuma-se voltar às 17 horas.';
      list.replaceChildren(...EMBARK[night ? 'night' : 'day'].map((hour) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'go';
        const small = document.createElement('small');
        small.textContent = `chegas às ${sayHour(hour + late + travel)}${night ? (isDark(hour + late + travel) ? ', já escuro' : ', ainda claro') : ''}`;
        button.append(`${hour} HORAS `, small);
        button.addEventListener('click', () => {
          dialog.close();
          clock.embark(hour + late);
          then();
        });
        return button;
      }));
      list.style.gridTemplateColumns = `repeat(${list.children.length}, 1fr)`;
      dialog.showModal();
      dialog.scrollTop = 0;
    },
  };
}
