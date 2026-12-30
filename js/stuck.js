// Rapa presa: a rede agarrada ao fundo e as quatro maneiras de a tirar. O jogador escolhe; cada uma tem o seu tempo e o seu risco.
import { RINGS } from './seine.js';
import { ALTURA_REDE } from './yield.js';

const MANY = 8;           // argolas presas, ou metros de rede a mais para a fundura, a partir das quais a presa é grave
/** free: chance de soltar; seconds: quanto demora; tears: risco de sair com rasgo grande. */
const WAYS = {
  ease: { free: 0.65, seconds: 10, tears: 0.12, doing: 'A aliviar e a voltar atrás', done: 'aliviaste e voltaste atrás' },
  turn: { free: 0.6, seconds: 8, tears: 0.2, doing: 'A puxar de outro lado', done: 'puxaste de outro lado' },
  hand: { free: 0.75, seconds: 20, tears: 0.05, doing: 'A alar à mão, devagar', done: 'alaram à mão, devagar' },
  force: { free: 0.85, seconds: 3, tears: 0.55, doing: 'O guincho a forçar', done: 'forçaste no guincho' },
};
const HARDER = { free: 0.7, seconds: 1.5 }; // vezes, com presa grave
const SMALL = 0.6;        // saindo bem, chance de ainda ficar um rasgo leve
const RUINED = 0.5;       // do rasgo grande, chance de ser logo dos grandes; se não, é moderado
const LEARNT = 0.15;      // chance a mais por cada tentativa falhada

export function createStuck() {
  const panel = document.getElementById('stuck');
  let held = null; // { rings, grave, press, tries }
  let way = null;
  let time = 0;
  let creak = 0;

  for (const button of panel.querySelectorAll('button')) {
    button.addEventListener('click', () => {
      if (!held || way) return;
      way = button.dataset.way;
      time = 0;
    });
  }

  const seconds = () => WAYS[way].seconds * (held.grave ? HARDER.seconds : 1);

  return {
    get active() { return held !== null; },
    get grave() { return Boolean(held?.grave); },
    /** O guincho está a puxar. */
    get winch() { return way === 'force'; },
    /** Os homens estão a alar à mão. */
    get byHand() { return way === 'hand'; },
    get trying() { return way !== null; },
    /** Quanto a rede puxa a arte para bombordo, em rad: grave, nem mexe; leve, range e balança. */
    get heel() { return held.grave ? 0.07 : 0.045 + 0.012 * Math.sin(6 * creak); },
    get words() {
      if (way) return `${WAYS[way].doing}...`;
      return held.grave ? `Rapa presa, imóvel: ${held.rings} argolas` : `Rapa presa: ${held.rings} ${held.rings === 1 ? 'argola' : 'argolas'}`;
    },

    /** depth: fundura onde agarrou. */
    begin(depth) {
      const short = Math.max(0, ALTURA_REDE - depth);
      const rings = Math.min(RINGS, 1 + Math.round((short / ALTURA_REDE) * RINGS * (0.4 + 0.8 * Math.random())));
      held = { rings, grave: rings >= MANY || short >= MANY, press: 1 + short / 10 + rings / RINGS, tries: 0 };
      way = null;
    },
    reset() {
      held = way = null;
      panel.hidden = true;
    },

    /** Devolve null enquanto dura; { freed: false, tears } se não saiu; { freed: true, tears, how } se saiu. tears: graus de rasgo, de 0 a 3. frail: vezes o risco de rasgar, conforme o pano. */
    update(dt, frail = 1) {
      panel.hidden = !held || Boolean(way);
      creak += dt;
      if (!way) return null;
      time += dt;
      if (time < seconds()) return null;
      const { free, tears, done } = WAYS[way];
      const forced = way === 'force';
      way = null;
      if (Math.random() >= free * (held.grave ? HARDER.free : 1) + LEARNT * held.tries) {
        held.tries += 1;
        return { freed: false, tears: forced && Math.random() < frail ? 1 : 0 };
      }
      const big = Math.random() < Math.min(0.95, tears * held.press * frail);
      held = null;
      return { freed: true, how: done, tears: big ? (Math.random() < RUINED ? 3 : 2) : Math.random() < SMALL * frail ? 1 : 0 };
    },
  };
}
