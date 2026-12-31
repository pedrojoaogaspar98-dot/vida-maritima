// O que vai para o mar: uma ou duas cubas, de noite que luz levam e, depois de o dono comprar os grandes, que bidões. Escolhe-se todos os dias, depois da hora de embarque.
import { safeNumber } from './save.js';

const $ = (id) => document.getElementById(id);
const CUBAS = [1, 2];
export const CUBA_MEN = 2; // homens em cada cuba
const LIGHTS = ['leds', 'deep', 'both']; // as da borda, a do fundo ou as duas

/** upgrades: diz se já se comprou a luz do fundo. owned(): quantas cubas tem a rapa (0, 1 ou 2). tanks: os bidões (ver tanks.js). onTanks: trocaram-se. */
export function createKit(upgrades, saved, owned = () => CUBAS.length, tanks = null, onTanks = null) {
  const dialog = $('kit');
  const [counts, lamps] = [CUBAS.map((count) => $(`kit-cubas-${count}`)), LIGHTS.map((id) => $(`kit-${id}`))];
  let cubas = Math.round(safeNumber(saved?.cubas, 1, 2, 2));
  let wanted = LIGHTS.includes(saved?.lights) ? saved.lights : LIGHTS[0];
  let [then, back] = [null, null];
  const going = () => Math.min(cubas, owned());
  const lights = () => (upgrades.has('deep') ? wanted : LIGHTS[0]);

  const drums = [60, 80].map((litres) => [litres, $(`kit-tanks-${litres}`)]);

  function draw() {
    for (const [litres, button] of drums) button.setAttribute('aria-pressed', String(tanks?.litres === litres));
    counts.forEach((button, i) => button.setAttribute('aria-pressed', String(CUBAS[i] === cubas)));
    lamps.forEach((button, i) => {
      const id = LIGHTS[i];
      button.setAttribute('aria-pressed', String(id === lights()));
      if (id === LIGHTS[0]) return;
      button.disabled = !upgrades.has('deep');
      button.querySelector('small').textContent = button.disabled ? 'ainda não há' : id === 'both' ? 'numa das cubas' : going() > 1 ? 'uma cuba vai às escuras' : 'debaixo da cuba';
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
  for (const [litres, button] of drums) {
    button.addEventListener('click', () => {
      if (tanks.litres === litres) return;
      tanks.swap();
      onTanks();
      draw();
    });
  }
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
    get cubas() { return going(); },
    /** 'leds', 'deep' ou 'both'. */
    get lights() { return lights(); },
    get state() { return { cubas, lights: wanted }; },
    /** night: levam luz. next(): já se escolheu. onBack: voltar à hora de embarque. */
    open(night, next, onBack) {
      [then, back] = [next, onBack];
      const [cubasToo, lightsToo, tanksToo] = [owned() > 1, night && owned() > 0, Boolean(tanks?.owned)];
      if (!cubasToo && !tanksToo && !(lightsToo && upgrades.has('deep'))) return next(); // nada para escolher
      $('kit-cubas').hidden = $('kit-count').hidden = !cubasToo;
      $('kit-lights').hidden = !lightsToo;
      $('kit-drums').hidden = !tanksToo;
      draw();
      dialog.showModal();
      dialog.scrollTop = 0;
      return undefined;
    },
  };
}
