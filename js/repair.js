// Conserto no quintal da lobá: o guincho assim que se chega a terra, a rede quando o jogador decide.
// Quem falta ao conserto fica de castigo em terra e não recebe nesses dias.
import { FAULTS } from './faults.js';
import { formatNumber } from './hud.js';
import { createHoldButtons } from './hold.js';

const SECONDS = 9;          // de trabalho, com o botão premido
const MISSING = 0.3;        // probabilidade de alguém faltar
const PUNISHMENT = 2;       // dias em terra, depois do dia da falta
const $ = (id) => document.getElementById(id);

/** owner: decide quanto gasta na rede. onCrew: a tripulação a bordo mudou. */
export function createRepair({ mending, faults, roster, ledger, owner, onCrew }) {
  const [panel, title, list, hint, bar, fill, mend, next] = ['loba', 'loba-title', 'loba-list', 'loba-hint', 'loba-progress', 'loba-bar', 'loba-mend', 'loba-next'].map($);
  const hold = createHoldButtons(['loba-mend']);
  let after = null;   // o que vem a seguir; null: fechado
  let queue = [];
  let task = null;
  let work = 0;       // 0 a 1
  let notes = [];

  function begin() {
    [task] = queue;
    work = 0;
    title.textContent = `Lobá: consertar ${task.id === 'net' ? 'a rede' : 'o guincho'}`;
    mending.show(task.id);
    next.hidden = true;
    mend.hidden = bar.hidden = false;
  }

  function finish() {
    const tear = faults.net;
    faults.mend(task.id);
    if (task.id === 'net') notes.push(`${task.done}. O dono gastou ${formatNumber(owner.pays(tear))} Kz.`);
    else if (task.cost) {
      ledger.ownerPays(task.cost);
      notes.push(`${task.done}. O dono pagou as peças: ${formatNumber(task.cost)} Kz.`);
    } else notes.push(`${task.done}.`);
    queue.shift();
    hold.drop();
    if (queue.length) {
      begin();
      return;
    }
    task = null;
    mend.hidden = bar.hidden = true;
    next.hidden = false;
    next.textContent = 'SEGUIR';
    next.classList.add('ready');
    const absent = Math.random() < MISSING ? roster.punish(PUNISHMENT) : null;
    if (absent) {
      onCrew();
      notes.push(`Faltou um homem (${absent}): castigo em terra hoje e mais ${PUNISHMENT} dias, sem percentagem.`);
    }
  }

  next.addEventListener('click', () => {
    if (!after || task) return;
    const then = after;
    after = null;
    panel.hidden = next.hidden = true;
    list.hidden = false;
    mending.hide();
    then();
  });

  return {
    get open() { return Boolean(after); },
    /** id: o que se conserta. then: o que vem a seguir. */
    start(id, then) {
      after = then;
      queue = FAULTS.filter((fault) => fault.id === id);
      notes = [];
      list.hidden = true;
      panel.hidden = false;
      begin();
    },
    update(dt) {
      if (!after) return;
      const busy = Boolean(task) && hold.read()[0];
      if (busy) work = Math.min(1, work + dt / SECONDS);
      mending.update(dt, task ? work : 1, busy);
      fill.style.transform = `scaleX(${work})`;
      if (task && work === 1) finish();
      const text = task ? [...notes, `${task.words}. Mantém premido para consertar.`].join(' ') : notes.join(' ');
      if (hint.textContent !== text) hint.textContent = text;
    },
  };
}
