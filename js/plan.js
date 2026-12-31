// Os números do lanço, em cima à esquerda: a rede e as argolas que o arguleiro conta e, no fecho, quanto já entrou de cada cabo.
// A forma da rede não se desenha aqui: vê-se no mar.
import { RINGS } from './seine.js';

const REFRESH = 0.08; // s

const $ = (id) => document.getElementById(id);
const setText = (element, text) => { if (element.textContent !== text) element.textContent = text; };

export function createPlan() {
  const [netText, ringText, bars] = ['plan-net', 'plan-rings', 'plan-pulls'].map($);
  let elapsed = 0;

  return {
    /** pulls: de 0 a 1, o cabo da safa ou os dois da artinida; null enquanto a rede sai. */
    update(dt, { ringman, pulls = null }) {
      elapsed += dt;
      if (elapsed < REFRESH) return;
      elapsed = 0;
      setText(netText, `${Math.round(ringman.metres)} m`);
      setText(ringText, `${ringman.counted}/${RINGS}`);
      bars.hidden = !pulls;
      if (!pulls) return;
      [...bars.children].forEach((bar, i) => {
        bar.hidden = i >= pulls.length;
        if (!bar.hidden) bar.firstElementChild.style.width = `${(pulls[i] * 100).toFixed(1)}%`;
      });
    },
  };
}
