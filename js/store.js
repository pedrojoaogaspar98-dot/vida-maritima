// Ecrã da lobá: na segunda de manhã leva-se o material para os barcos; no sábado, depois das vendas, guarda-se. Os geradores e as luzes
// só saem para a primeira pesca de noite da semana.
import { LOBA } from './motor.js';
import { safeNumber } from './save.js';

const ITEMS = [
  { id: 'motors', icon: '⚙️', name: 'Motores' },
  { id: 'drums', icon: '🛢️', name: 'Bidões' },
  { id: 'vests', icon: '🦺', name: 'Salva-vidas' },
  { id: 'generator', icon: '🔌', name: 'Geradores e luzes' },
  { id: 'sonar', icon: '📟', name: 'Sonda' },
  { id: 'hoses', icon: '➰', name: 'Mangueiras' },
];
const MOTORS = 'motors';
const LIGHTS = 'generator'; // com claridade não faz efeito
const TAP_RANGE = 60; // px à volta do material
const QUICK = 4;      // vezes mais depressa, depois de um toque fora do material

const $ = (id) => document.getElementById(id);

/**
 * motors: o da arte e o do dourado (motor.js); só se levam ou guardam se estiverem em terra. gear(): o que a rapa tem: { truck, cubas, cans, big, deep }, com a luz do fundo já comprada.
 * kit: quantas cubas vão hoje e com que luz.
 */
export function createStore(scene, loba, motors, kit, gear) {
  const [panel, title, list, hint, next, canvas, skip] = ['loba', 'loba-title', 'loba-list', 'loba-hint', 'loba-next', 'game', 'btn-skip'].map($);
  let after = null;    // o que vem a seguir; null: fechado
  let toBoat = true;
  let moving = [];     // o que se leva ou guarda desta vez
  let out = { gens: 0, crates: 0, deep: false }; // os geradores, as caixas de luzes e a luz do fundo que já saíram da lobá esta semana
  let goods = null;    // o que segue para o embarque
  let pending = null;  // como fica out depois disto: só conta com tudo posto nos barcos, ou guardado
  let quick = false;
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
    if (toBoat && id !== MOTORS && moving.includes(MOTORS)) send(MOTORS); // o primeiro a ir é sempre o motor
    sent.add(id);
    if (id === MOTORS) shine(false);
    loba.move(id);
  }

  const shine = (on) => { for (const motor of Object.values(motors)) if (motor.state === LOBA) motor.shine(on); };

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
    skip.hidden = !left.length || !moving.some((id) => sent.has(id));
    next.hidden = !skip.hidden; // no mesmo canto: um de cada vez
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
    else quick = !quick;
  });
  skip.addEventListener('click', () => {
    if (!after) return;
    for (const { id } of rows) if (moving.includes(id)) sent.add(id);
    shine(false);
    loba.skip();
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
    const then = after;
    after = null;
    panel.hidden = next.hidden = skip.hidden = true;
    loba.close();
    if (!toBoat) settle();
    then(goods);
  });

  function settle() {
    out = pending ?? out;
    pending = null;
  }

  return {
    get open() { return Boolean(after); },
    /** O embarque acabou: o material ficou nos barcos. */
    settle,
    get quick() { return after && quick ? QUICK : 1; },
    get lightsOut() { return out; },
    restore(saved) {
      if (saved === true) out = { gens: 2, crates: 2, deep: true }; // jogos guardados de antes
      else if (saved) out = { gens: Math.round(safeNumber(saved.gens, 0, 2, 0)), crates: Math.round(safeNumber(saved.crates, 0, 2, 0)), deep: saved.deep === true };
    },
    /**
     * load: leva para os barcos; senão, guarda. all: todo o material, e não só o que falta para a noite. night: hoje faz-se luz.
     * then(goods): o que vem a seguir, logo e com null se não houver nada para levar.
     */
    start({ load, all, night, then }) {
      const has = gear();
      if (load && all) out = { gens: 0, crates: 0, deep: false }; // a semana abre com tudo na lobá
      const need = { gens: night ? (kit.lights === 'deep' ? 1 : kit.cubas) : 0, crates: night && kit.lights !== 'deep' ? kit.cubas : 0, deep: night && kit.lights !== 'leds' };
      const from = (name) => Array.from({ length: Math.max(0, need[name] - out[name]) }, (_, i) => out[name] + i);
      const before = { ...out };
      goods = { all, truck: has.truck, cans: has.cans, big: has.big, gens: from('gens'), crates: from('crates'), deep: need.deep && !out.deep, out: before };
      const lit = (one) => (one.kind === 'deep' ? goods.deep : goods[one.kind === 'crate' ? 'crates' : 'gens'].includes(one.n));
      const gone = (one) => (one.kind === 'deep' ? before.deep : one.n < before[one.kind === 'crate' ? 'crates' : 'gens']);
      const owns = (one) => {
        if (one.of === 'dourado' && !has.truck) return false;
        if (one.kind === 'can') return one.n < has.cans;
        if (one.kind === 'deep') return has.deep;
        return one.id !== LIGHTS || one.n < Math.max(has.cubas, before.gens);
      };
      const lights = load ? goods.gens.length || goods.crates.length || goods.deep : out.gens || out.crates || out.deep;
      moving = ITEMS.map(({ id }) => id).filter((id) => (id === LIGHTS ? lights : all && (id !== MOTORS || motors.arte.state === LOBA)));
      if (!moving.length) return then(null);
      after = then;
      toBoat = load;
      quick = false;
      sent.clear();
      title.textContent = !load ? 'Lobá: guardar o material' : all ? 'Lobá: material para os barcos' : 'Lobá: a luz para esta noite';
      next.textContent = !load ? 'FECHAR A LOBÁ' : 'EMBARCAR';
      list.replaceChildren(...rows.filter(({ id }) => moving.includes(id)).map(({ item }) => item));
      panel.hidden = next.hidden = false;
      // Os barcos só ficam sem o material quando se guarda tudo, ou enquanto a semana não abre.
      loba.open(load, {
        has: owns,
        moving: (one) => moving.includes(one.id) && (one.id !== LIGHTS || (load ? lit(one) : gone(one))),
        home: (one) => (one.id === LIGHTS ? !gone(one) : false),
      });
      pending = load ? { gens: Math.max(out.gens, need.gens), crates: Math.max(out.crates, need.crates), deep: out.deep || need.deep } : { gens: 0, crates: 0, deep: false };
      return refresh();
    },
    update() {
      if (!after) return;
      shine(toBoat && moving.includes(MOTORS) && !sent.has(MOTORS)); // enquanto se lhe pode tocar
      refresh();
    },
  };
}
