// Ecrã da lobá: na segunda de manhã leva-se o material para os barcos; no sábado, depois das vendas, guarda-se.
const ITEMS = [
  { id: 'motors', icon: '⚙️', name: 'Motores' },
  { id: 'drums', icon: '🛢️', name: 'Bidões' },
  { id: 'vests', icon: '🦺', name: 'Salva-vidas' },
  { id: 'generator', icon: '🔌', name: 'Geradores e luzes' },
  { id: 'sonar', icon: '📟', name: 'Sonda' },
  { id: 'hoses', icon: '➰', name: 'Mangueiras' },
];
const LIGHTS = 'generator'; // de dia fica na lobá: com claridade a luz não faz efeito
const TAP_RANGE = 60; // px à volta do material

const $ = (id) => document.getElementById(id);

/** night: leva-se também o que é preciso para fazer luz. */
export function createStore(scene, loba, night) {
  const staying = night ? [] : [LIGHTS];
  const [panel, title, list, hint, next, canvas] = ['loba', 'loba-title', 'loba-list', 'loba-hint', 'loba-next', 'game'].map($);
  let after = null;    // o que vem a seguir; null: fechado
  let toBoat = true;
  const sent = new Set();

  const rows = ITEMS.filter(({ id }) => !staying.includes(id)).map(({ id, icon, name }) => {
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
    list.append(item);
    return { id, name, item, state };
  });

  function send(id) {
    if (!after || sent.has(id)) return;
    sent.add(id);
    loba.move(id);
  }

  const missing = () => rows.filter(({ id }) => {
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
      : rows.some(({ id }) => !sent.has(id)) ? (toBoat ? 'Toca no material que vai para os barcos' : 'Toca no material que se guarda')
        : 'Os homens estão a carregar…';
    if (hint.textContent !== text) hint.textContent = text;
    next.classList.toggle('ready', !left.length);
  }

  // Também se pode tocar no próprio material.
  canvas.addEventListener('pointerup', (e) => {
    if (!after) return;
    const camera = scene.activeCamera;
    const view = camera.viewport.toGlobal(canvas.clientWidth, canvas.clientHeight);
    const near = loba.places().filter(({ id }) => !sent.has(id) && !staying.includes(id)).map(({ id, at }) => {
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
    const then = after;
    after = null;
    panel.hidden = next.hidden = true;
    loba.close();
    then();
  });

  return {
    get open() { return Boolean(after); },
    /** load: leva para os barcos; senão, guarda. then: o que vem a seguir. */
    start(load, then) {
      after = then;
      toBoat = load;
      sent.clear();
      title.textContent = load ? 'Lobá: material para os barcos' : 'Lobá: guardar o material';
      next.textContent = load ? 'PREPARAR A ARTE' : 'FECHAR A LOBÁ';
      panel.hidden = next.hidden = false;
      loba.open(load, staying);
      refresh();
    },
    update() { if (after) refresh(); },
  };
}
