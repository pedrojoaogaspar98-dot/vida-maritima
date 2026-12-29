// O que vai para o mar: uma ou duas cubas. Escolhe-se todos os dias, depois da hora de embarque.
import { safeNumber } from './save.js';

const $ = (id) => document.getElementById(id);
const CUBAS = [1, 2];

export function createKit(saved) {
  const dialog = $('kit');
  const choices = CUBAS.map((count) => $(`kit-cubas-${count}`));
  let cubas = Math.round(safeNumber(saved?.cubas, 1, 2, 2));
  let [then, back] = [null, null];

  function draw() {
    choices.forEach((button, i) => button.setAttribute('aria-pressed', String(CUBAS[i] === cubas)));
  }

  choices.forEach((button, i) => button.addEventListener('click', () => {
    cubas = CUBAS[i];
    draw();
  }));
  $('kit-go').addEventListener('click', () => {
    dialog.close();
    then();
  });
  $('kit-back').addEventListener('click', () => {
    dialog.close();
    back();
  });
  dialog.addEventListener('cancel', (event) => event.preventDefault());

  return {
    /** Quantas cubas vão. */
    get cubas() { return cubas; },
    get state() { return { cubas }; },
    /** next(): já se escolheu. onBack: voltar à hora de embarque. */
    open(next, onBack) {
      [then, back] = [next, onBack];
      draw();
      dialog.showModal();
      dialog.scrollTop = 0;
    },
  };
}
