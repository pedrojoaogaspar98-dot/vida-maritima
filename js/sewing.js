// Coser a rede a bordo, entre lanços: só o rasgo leve e o moderado. O grande obriga a tirá-la da arte (ver repair.js).

const SECONDS = [0, 15, 35]; // por grau de rasgo, com o mínimo de homens na rede
const STILL = 0.8;           // m/s: a andar mais depressa não se cose
const $ = (id) => document.getElementById(id);

/** canSew(): ao largo e sem nada em curso? pace(): rapidez dos homens da rede, 1 com o mínimo. onDone(): rede cosida. */
export function createSewing({ boat, faults, canSew, pace, onDone }) {
  const [button, bar] = ['btn-sew', 'sew-bar'].map($);
  let work = 0;
  let busy = false;
  button.addEventListener('click', () => { busy = !busy; });
  return {
    get busy() { return busy; },
    update(dt) {
      const able = faults.net > 0 && !faults.grave && canSew() && Math.abs(boat.speed) < STILL;
      if (button.hidden === able) button.hidden = !able;
      if (!able) busy = false;
      if (!faults.net) work = 0;
      const words = busy ? 'A COSER...' : '🪡 COSER A REDE';
      if (button.firstChild.data !== words) button.firstChild.data = words;
      if (busy) work += (dt * pace()) / SECONDS[faults.net];
      bar.style.transform = `scaleX(${Math.min(1, work).toFixed(3)})`;
      if (work < 1) return;
      work = 0;
      busy = false;
      faults.mend('net');
      onDone();
    },
  };
}
