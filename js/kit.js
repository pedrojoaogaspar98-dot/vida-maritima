// O que vai para o mar: uma ou duas cubas e, de noite, que luz levam. Escolhe-se todos os dias, depois da hora de embarque.
import { safeNumber } from './save.js';

const $ = (id) => document.getElementById(id);
const CUBAS = [1, 2];
export const CUBA_MEN = 2; // homens em cada cuba
const LIGHTS = ['leds', 'deep', 'both']; // as da borda, a do fundo ou as duas

/** upgrades: diz se já se comprou a luz do fundo. */
export function createKit(upgrades, saved) {
  const dialog = $('kit');
  const [counts, lamps] = [CUBAS.map((count) => $(`kit-cubas-${count}`)), LIGHTS.map((id) => $(`kit-${id}`))];
  let cubas = Math.round(safeNumber(saved?.cubas, 1, 2, 2));
  let wanted = LIGHTS.includes(saved?.lights) ? saved.lights : LIGHTS[0];
  let [then, back] = [null, null];
  const lights = () => (upgrades.has('deep') ? wanted : LIGHTS[0]);

  function draw() {
    counts.forEach((button, i) => button.setAttribute('aria-pressed', String(CUBAS[i] === cubas)));
    lamps.forEach((button, i) => {
      const id = LIGHTS[i];
      button.setAttribute('aria-pressed', String(id === lights()));
      if (id === LIGHTS[0]) return;
      button.disabled = !upgrades.has('deep');
      button.querySelector('small').textContent = button.disabled ? 'ainda não há' : id === 'both' ? 'numa das cubas' : cubas > 1 ? 'uma cuba vai às escuras' : 'debaixo da cuba';
    });
  }

  counts.forEach((button, i) => button.addEventListener('click', () => {
    cubas = CUBAS[i];
    draw();
  }));
  lamps.forEach((button, i) => button.addEventListener('click', () => {
    wanted = LIGHTS[i];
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
    /** 'leds', 'deep' ou 'both'. */
    get lights() { return lights(); },
    get state() { return { cubas, lights: wanted }; },
    /** night: levam luz. next(): já se escolheu. onBack: voltar à hora de embarque. */
    open(night, next, onBack) {
      [then, back] = [next, onBack];
      $('kit-lights').hidden = !night;
      draw();
      dialog.showModal();
      dialog.scrollTop = 0;
    },
  };
}
