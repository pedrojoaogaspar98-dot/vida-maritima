// Coser a rede a bordo, entre lanços: fica só remendada, com o rasgo lá (ver faults.js). Consertada, só na lobá (ver repair.js).

const SECONDS = [0, 15, 35, 60, 60, 60]; // por grau de rasgo, com o mínimo de homens na rede
const STILL = 0.8;           // m/s: a andar mais depressa não se cose
const $ = (id) => document.getElementById(id);

/** canSew(): ao largo e sem nada em curso? pace(): rapidez dos homens da rede, 1 com o mínimo. onDone(partiu): rede remendada; se a agulha se partiu. parts: agulhas e bobinas. */
export function createSewing({ boat, faults, parts, canSew, pace, onDone }) {
  const [button, bar] = ['btn-sew', 'sew-bar'].map($);
  let work = 0;
  let busy = false;
  button.addEventListener('click', () => { busy = !busy; });
  return {
    get busy() { return busy; },
    update(dt) {
      const able = faults.net > 0 && !faults.patched && canSew() && Math.abs(boat.speed) < STILL;
      if (button.hidden === able) button.hidden = !able;
      const lacks = able ? parts.lacks(faults.net) : '';
      if (!able || lacks) busy = false;
      if (button.disabled !== Boolean(lacks)) button.disabled = Boolean(lacks);
      if (!faults.net || faults.patched) work = 0;
      const words = lacks ? `🪡 ${lacks}` : busy ? 'A COSER...' : '🪡 COSER A REDE';
      if (button.firstChild.data !== words) button.firstChild.data = words;
      if (busy) work += (dt * pace()) / SECONDS[faults.net];
      bar.style.transform = `scaleX(${Math.min(1, work).toFixed(3)})`;
      if (work < 1) return;
      work = 0;
      busy = false;
      const snapped = parts.sewn(faults.net);
      faults.patch();
      onDone(snapped);
    },
  };
}
