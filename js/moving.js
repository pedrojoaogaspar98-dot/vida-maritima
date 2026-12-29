// Ecrã de mudar de base: as 12 praias, por província. A viagem leva o dia todo, a pescar pelo caminho.
import { BASES, PROVINCES, here, seasonOf } from './bases.js';

const $ = (id) => document.getElementById(id);
const sayFish = (season) => (season > 1 ? 'muito peixe' : season === 1 ? 'peixe normal' : 'pouco peixe');

/** week(): a semana de hoje. onClose(): voltar ao cartão da manhã. */
export function createMoving(bases, week, onClose) {
  const [dialog, list] = ['moving', 'moving-list'].map($);

  function close() {
    dialog.close();
    onClose();
  }

  function draw() {
    list.replaceChildren(...PROVINCES.map((province, i) => {
      const column = document.createElement('section');
      const title = document.createElement('h3');
      const fish = document.createElement('small');
      fish.textContent = sayFish(seasonOf(i, week()));
      title.append(province, fish);
      column.append(title, ...BASES.filter((base) => base.province === i).map((base) => {
        const button = document.createElement('button');
        const words = document.createElement('small');
        button.type = 'button';
        button.setAttribute('aria-pressed', String((bases.to ?? here).id === base.id));
        words.textContent = base.id === here.id ? 'estás aqui' : base.words;
        button.append(base.name, words);
        button.addEventListener('click', () => {
          bases.choose(base);
          close();
        });
        return button;
      }));
      return column;
    }));
  }

  $('moving-back').addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => event.preventDefault());

  return {
    open() {
      draw();
      dialog.showModal();
      dialog.scrollTop = 0;
    },
  };
}
