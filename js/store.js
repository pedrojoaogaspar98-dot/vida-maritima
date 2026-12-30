// Ecrã da lobá: na segunda de manhã leva-se o material para os barcos; no sábado, depois das vendas, guarda-se. Os geradores e as luzes
// só saem para a primeira pesca de noite da semana.
import { LOBA } from './motor.js';

const ITEMS = [
  { id: 'motors', icon: '⚙️', name: 'Motor' },
  { id: 'drums', icon: '🛢️', name: 'Bidões' },
  { id: 'vests', icon: '🦺', name: 'Salva-vidas' },
  { id: 'generator', icon: '🔌', name: 'Geradores e luzes' },
  { id: 'sonar', icon: '📟', name: 'Sonda' },
  { id: 'hoses', icon: '➰', name: 'Mangueiras' },
];
const MOTORS = 'motors';
const LIGHTS = 'generator'; // com claridade não faz efeito
const TAP_RANGE = 60; // px à volta do material

const $ = (id) => document.getElementById(id);

/** motor: o da arte (motor.js); só se leva ou guarda se estiver em terra. */
export function createStore(scene, loba, motor) {
  const [panel, title, list, hint, next, canvas] = ['loba', 'loba-title', 'loba-list', 'loba-hint', 'loba-next', 'game'].map($);
  let after = null;    // o que vem a seguir; null: fechado
  let toBoat = true;
  let moving = [];     // o que se leva ou guarda desta vez
  let lightsOut = false; // os geradores e as luzes já saíram da lobá esta semana
  const sent = new Set();

  const rows = ITEMS.map(({ id, icon, name }) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'prep-item';
    const part = (className, text) => {
      const node = document.createElement('span');
      node.className = className;
      node.textContent = text;
      item.append(node);
      return node;
    };
    part('prep-icon', icon);
    part('prep-name', name);
    const state = part('prep-state', '○');
    item.addEventListener('click', () => send(id));
    return { id, name, item, state };
  });

  function send(id) {
    if (!after || sent.has(id)) return;
    sent.add(id);
    if (id === MOTORS) motor.shine(false);
    loba.move(id);
  }

  const missing = () => rows.filter(({ id }) => {
    if (!moving.includes(id)) return false;
    const [done, all] = loba.progress(id);
    return done < all;
  });

  function refresh() {
    for (const { id, item, state } of rows) {
      const [done, all] = loba.progress(id);
      const mark = done === all ? '✓' : sent.has(id) ? '…' : '○';
      if (state.textContent !== mark) state.textContent = mark;
      item.classList.toggle('ready', done === all);
      item.classList.toggle('selected', done < all && sent.has(id));
    }
    const left = missing();
    const text = !left.length ? (toBoat ? 'Está tudo nos barcos' : 'Está tudo guardado na lobá')
      : moving.some((id) => !sent.has(id)) ? (toBoat ? 'Toca no material que vai para os barcos' : 'Toca no material que se guarda')
        : 'Os homens estão a carregar…';
    if (hint.textContent !== text) hint.textContent = text;
    next.classList.toggle('ready', !left.length);
  }

  // Também se pode tocar no próprio material.
  canvas.addEventListener('pointerup', (e) => {
    if (!after) return;
    const camera = scene.activeCamera;
    const view = camera.viewport.toGlobal(canvas.clientWidth, canvas.clientHeight);
    const near = loba.places().filter(({ id }) => !sent.has(id) && moving.includes(id)).map(({ id, at }) => {
      const p = BABYLON.Vector3.Project(at, BABYLON.Matrix.IdentityReadOnly, camera.getTransformationMatrix(), view);
      return { id, gap: Math.hypot(p.x - e.clientX, p.y - e.clientY) };
    }).sort((a, b) => a.gap - b.gap)[0];
    if (near?.gap < TAP_RANGE) send(near.id);
  });

  next.addEventListener('click', () => {
    if (!after) return;
    const left = missing();
    if (left.length) {
      hint.textContent = `Ainda falta: ${left.map(({ name }) => name.toLowerCase()).join(', ')}`;
      for (const { item } of left) {
        item.classList.remove('alert');
        void item.offsetWidth; // recomeça o aviso
        item.classList.add('alert');
      }
      return;
    }
    if (moving.includes(LIGHTS)) lightsOut = toBoat;
    const then = after;
    after = null;
    panel.hidden = next.hidden = true;
    loba.close();
    then();
  });

  return {
    get open() { return Boolean(after); },
    get lightsOut() { return lightsOut; },
    restore(out) { lightsOut = out === true; },
    /**
     * load: leva para os barcos; senão, guarda. all: todo o material, e não só o que falta para a noite. night: hoje faz-se luz.
     * then: o que vem a seguir, logo se não houver nada para levar.
     */
    start({ load, all, night, then }) {
      moving = ITEMS.map(({ id }) => id).filter((id) => (id === LIGHTS ? (load ? night && !lightsOut : lightsOut) : all && (id !== MOTORS || motor.state === LOBA)));
      if (!moving.length) return then();
      after = then;
      toBoat = load;
      sent.clear();
      title.textContent = !load ? 'Lobá: guardar o material' : all ? 'Lobá: material para os barcos' : 'Lobá: a luz para esta noite';
      next.textContent = !load ? 'FECHAR A LOBÁ' : all ? 'PREPARAR A ARTE' : 'IR PARA A ARTE';
      list.replaceChildren(...rows.filter(({ id }) => moving.includes(id)).map(({ item }) => item));
      panel.hidden = next.hidden = false;
      loba.open(load, moving, lightsOut ? [] : [LIGHTS]);
      return refresh();
    },
    update() {
      if (!after) return;
      motor.shine(toBoat && moving.includes(MOTORS) && !sent.has(MOTORS)); // enquanto se lhe pode tocar
      refresh();
    },
  };
}
