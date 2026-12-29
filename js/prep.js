// Fase da preparação: a arte está parada, amarrada à boia, e o jogador arruma cada material no seu sítio.
// Os materiais que se arrumam pedem dois toques, no material e no sítio; os que só se verificam, um.

const STATIONS = [
  { id: 'net', icon: '🕸️', name: 'Rede', place: 'no meio, entre as divisões', done: 'Rede em camadas: boias à popa, chumbos à proa, a encher o meio todo' },
  { id: 'rings', icon: '⭕', name: 'Argolas', place: 'na pistola, a bombordo', done: 'Argolas enfiadas na pistola, por ordem' },
  { id: 'line', icon: '➰', name: 'Artinida', place: 'por dentro das argolas', done: 'Artinida enfiada nas argolas, esticada e pronta a correr', after: 'rings', early: 'As argolas ainda não estão na pistola' },
  { id: 'coil', icon: '🌀', name: 'Cabos', place: 'na caixa dos cabos', done: 'Cabos enrolados dentro da caixa' },
  { id: 'rail', icon: '🧽', name: 'Borracha', done: 'Borracha limpa e livre para a rede deslizar' },
  { id: 'mast', icon: '🚩', name: 'Mastro', done: 'Cabos do mastro esticados e presos' },
];
const PLACES = [
  { id: 'net', name: 'Meio' }, { id: 'rings', name: 'Pistola' }, { id: 'line', name: 'Argolas' }, { id: 'coil', name: 'Caixa' },
];
// Donde a câmara vê cada estação, nas medidas do barco: olho e alvo.
const VIEWS = {
  net: [[-2.2, 5.2, -4.6], [0, 0.8, -1.3]],
  rings: [[-3.5, 3.1, -1.7], [-0.8, 1.1, 0.3]],
  line: [[-3.6, 3.7, -1.6], [-0.7, 1.0, 0.6]],
  coil: [[-3.2, 3.6, -0.4], [-0.6, 1.4, 1.9]],
  rail: [[-5.2, 3.4, -3.2], [-1.1, 1.1, -1.4]],
  mast: [[-6.4, 4.2, -2.4], [0, 2.3, 2.2]],
};
const TARGET = [0, 0.9, 0.1];
const HOME = { yaw: -0.42, pitch: 0.95 };
const TAP_RANGE = 46;  // px à volta de uma marca
const DRAG_START = 8;  // px até um toque passar a ser arrastar

const $ = (id) => document.getElementById(id);
const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

function element(tag, className, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

/** Câmara que roda à volta da arte com o dedo e se chega à estação em que se trabalha. */
function createOrbit(scene, canvas, onTap, options) {
  let { yaw, pitch } = HOME;
  let finger = null;
  const eye = v3(0, 0, 0);
  const target = v3(0, 0, 0);
  let placed = false;

  canvas.addEventListener('pointerdown', (e) => {
    if (finger) return;
    finger = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
    canvas.setPointerCapture(e.pointerId);
  }, options);
  canvas.addEventListener('pointermove', (e) => {
    if (finger?.id !== e.pointerId) return;
    const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
    if (!finger.dragging && Math.hypot(dx, dy) < DRAG_START) return;
    Object.assign(finger, { dragging: true, x: e.clientX, y: e.clientY });
    yaw += dx * 0.006;
    pitch = Math.max(0.3, Math.min(1.35, pitch + dy * 0.005));
  }, options);
  const release = (e) => {
    if (finger?.id !== e.pointerId) return;
    if (e.type === 'pointerup' && !finger.dragging) onTap(e.clientX, e.clientY);
    finger = null;
  };
  canvas.addEventListener('pointerup', release, options);
  canvas.addEventListener('pointercancel', release, options);

  return {
    home() { ({ yaw, pitch } = HOME); },
    /** area: parte do ecrã livre dos painéis; é aí que a arte fica ao centro. */
    update(dt, camera, boat, view, area) {
      const portrait = scene.getEngine().getAspectRatio(camera) < 1;
      camera.fov = portrait ? 1.0 : 0.8;
      const { clientWidth: width, clientHeight: height } = canvas;
      const far = (portrait ? 7 : 10.2) * (height / (area.bottom - area.top));
      const [from, to] = view ?? [[
        TARGET[0] + Math.sin(yaw) * Math.cos(pitch) * far, TARGET[1] + Math.sin(pitch) * far, TARGET[2] - Math.cos(yaw) * Math.cos(pitch) * far,
      ], TARGET];
      const k = placed ? 1 - Math.exp(-3.5 * dt) : 1;
      placed = true;
      BABYLON.Vector3.LerpToRef(eye, v3(...from), k, eye);
      BABYLON.Vector3.LerpToRef(target, v3(...to), k, target);
      // Acompanha o rumo da arte, mas não o balanço.
      const [sin, cos] = [Math.sin(boat.heading), Math.cos(boat.heading)];
      const world = (p) => v3(boat.position.x + p.x * cos + p.z * sin, boat.position.y + p.y, boat.position.z - p.x * sin + p.z * cos);
      const [at, aim] = [world(eye), world(target)];
      const ahead = aim.subtract(at);
      const pixel = (2 * Math.tan(camera.fov / 2) * ahead.length()) / height; // m por px, à distância do alvo
      ahead.normalize();
      const right = BABYLON.Vector3.Cross(BABYLON.Vector3.UpReadOnly, ahead).normalize();
      const pan = right.scale((width / 2 - (area.left + area.right) / 2) * pixel)
        .add(BABYLON.Vector3.Cross(ahead, right).scale(((area.top + area.bottom) / 2 - height / 2) * pixel));
      camera.position.copyFrom(at.add(pan));
      camera.setTarget(aim.add(pan));
    },
  };
}

/** onReady: com tudo pronto, o jogador mandou sair. */
export function createPreparation(scene, boat, hud, onReady) {
  const { gear } = boat;
  const canvas = $('game');
  const [panel, list, count, hint, next, markers] = ['prep', 'prep-list', 'prep-count', 'prep-hint', 'prep-next', 'prep-markers'].map($);
  let selected = null;  // material à espera de sítio
  let working = null;   // estação em curso
  let linger = 0;       // s a olhar para o trabalho feito
  let finished = false; // a fase acabou

  const station = (id) => STATIONS.find((s) => s.id === id);
  const missing = () => STATIONS.filter((s) => !gear.isReady(s.id));

  const listeners = new AbortController(); // a fase repete-se todas as segundas
  list.replaceChildren();
  markers.replaceChildren();
  document.body.classList.add('preparing');
  panel.hidden = false;
  gear.scatter();

  const items = new Map();
  const spots = [];
  for (const s of STATIONS) {
    const item = element('button', 'prep-item');
    item.type = 'button';
    item.append(element('span', 'prep-icon', s.icon), element('span', 'prep-name', s.name), element('span', 'prep-state', '○'));
    item.addEventListener('click', () => choose(s.id));
    list.append(item);
    items.set(s.id, item);

    const marker = element('button', 'prep-marker', s.icon);
    marker.type = 'button';
    marker.setAttribute('aria-label', s.name);
    marker.addEventListener('click', () => choose(s.id));
    markers.append(marker);
    spots.push({ marker, id: s.id, tap: () => choose(s.id), at: () => (gear.isReady(s.id) && gear.places[s.id]) || gear.materials[s.id], shown: () => !selected });
  }
  for (const p of PLACES) {
    const marker = element('button', 'prep-marker prep-place', p.name);
    marker.type = 'button';
    marker.addEventListener('click', () => put(p.id));
    markers.append(marker);
    spots.push({ marker, tap: () => put(p.id), at: () => gear.places[p.id], shown: () => Boolean(selected) });
  }

  /** Toca-se num material, na arte ou na lista. */
  function choose(id) {
    if (working || finished) return;
    linger = 0;
    const s = station(id);
    if (gear.isReady(id)) {
      selected = null;
      hud.showMessage(s.done, true);
    } else if (s.place) selected = selected === id ? null : id;
    else work(id);
    refresh();
  }

  /** Toca-se num sítio com um material escolhido: só fica pronto no sítio certo. */
  function put(place) {
    if (!selected || working) return;
    const s = station(selected);
    if (place === selected && s.after && !gear.isReady(s.after)) hud.showMessage(s.early, false);
    else if (place === selected) work(selected);
    else hud.showMessage(`Aqui não. ${s.name}: ${s.place}`, false);
    refresh();
  }

  function work(id) {
    selected = null;
    working = id;
    hud.clearMessage();
    gear.prepare(id);
  }

  function advance() {
    if (working || finished) return;
    const left = missing();
    if (!left.length) {
      finished = true;
      listeners.abort();
      panel.hidden = true;
      document.body.classList.remove('preparing');
      onReady();
      return;
    }
    selected = null;
    hud.showMessage(`Não podes avançar. Falta: ${left.map((s) => s.name.toLowerCase()).join(', ')}`, false);
    refresh();
    for (const { id } of left) {
      items.get(id).classList.remove('alert');
      void items.get(id).offsetWidth; // recomeça o aviso
      items.get(id).classList.add('alert');
    }
  }
  next.addEventListener('click', advance, listeners);

  function hintText() {
    if (working === 'rings') return `A enfiar as argolas na pistola: ${gear.ringsRacked} de ${gear.ringCount}`;
    if (working) return `${station(working).name}: a preparar…`;
    if (selected) return `${station(selected).name}: toca no sítio certo`;
    return missing().length ? 'Toca num material para o preparar' : 'Tudo pronto para sair';
  }

  function refresh() {
    const left = missing();
    count.textContent = `${STATIONS.length - left.length}/${STATIONS.length}`;
    for (const s of STATIONS) {
      const ready = gear.isReady(s.id);
      const item = items.get(s.id);
      item.classList.toggle('ready', ready);
      item.classList.toggle('selected', selected === s.id || working === s.id);
      item.querySelector('.prep-state').textContent = ready ? '✓' : '○';
      item.setAttribute('aria-label', `${s.name}: ${ready ? 'preparado' : 'por preparar'}`);
    }
    for (const spot of spots) if (spot.id) {
      const ready = gear.isReady(spot.id);
      spot.marker.classList.toggle('ready', ready);
      spot.marker.textContent = ready ? '✓' : station(spot.id).icon;
    }
    next.classList.toggle('ready', !left.length);
    next.textContent = left.length ? 'AVANÇAR' : 'SAIR PARA O MAR';
  }

  const orbit = createOrbit(scene, canvas, (x, y) => {
    // Um toque ao pé de uma marca conta como se fosse nela.
    const near = spots.filter((s) => s.screen && !s.marker.hidden)
      .map((s) => ({ s, gap: Math.hypot(s.screen.x - x, s.screen.y - y) })).sort((a, b) => a.gap - b.gap)[0];
    if (near && near.gap < TAP_RANGE) near.s.tap();
    else if (selected) {
      selected = null;
      refresh();
    }
  }, listeners);

  /** Parte do ecrã que os painéis deixam livre: por baixo da lista ou, com o telemóvel deitado, ao lado dela. */
  function freeArea() {
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const box = panel.getBoundingClientRect();
    if (width > height) return { left: box.right, right: width - 190, top: 0, bottom: height };
    return { left: 0, right: width, top: box.bottom, bottom: height - 134 };
  }

  /** Põe as marcas por cima da arte, sem ficarem umas em cima das outras. */
  function layout(camera, area) {
    const engine = scene.getEngine();
    const view = camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight());
    const scale = canvas.clientWidth / engine.getRenderWidth();
    const world = boat.root.computeWorldMatrix(true);
    const project = camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true));
    const small = canvas.clientWidth < 360; // as mesmas medidas de style.css
    const gap = small ? 41 : 49.5;
    const shown = [];
    for (const spot of spots) {
      spot.marker.hidden = Boolean(working) || linger > 0 || !spot.shown();
      if (spot.marker.hidden) continue;
      const at = BABYLON.Vector3.Project(spot.at(), world, project, view);
      const half = spot.id ? gap / 2 : 42;
      const x = Math.max(area.left + half + 4, Math.min(area.right - half - 4, at.x * scale));
      shown.push({ spot, half, x, y: Math.max(area.top + gap / 2, at.y * scale) });
    }
    // Afastam-se as que se tapam, sem trocar a ordem em que estão no barco.
    shown.sort((a, b) => a.y - b.y);
    const covers = (a, b) => Math.abs(a.x - b.x) < a.half + b.half;
    shown.forEach((s, i) => {
      for (const above of shown.slice(0, i)) if (covers(s, above)) s.y = Math.max(s.y, above.y + gap);
    });
    for (let i = shown.length - 1; i >= 0; i--) {
      const s = shown[i];
      s.y = Math.min(s.y, area.bottom - gap / 2);
      for (const below of shown.slice(i + 1)) if (covers(s, below)) s.y = Math.min(s.y, below.y - gap);
      s.spot.screen = { x: s.x, y: s.y };
      s.spot.marker.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -50%)`;
    }
  }

  refresh();
  return {
    update(dt, camera) {
      gear.update(dt);
      if (working && gear.isReady(working)) {
        hud.showMessage(station(working).done, true);
        linger = 1.4;
        orbit.held = working;
        working = null;
        refresh();
      }
      linger = Math.max(0, linger - dt);
      const view = working ?? (linger > 0 && !selected ? orbit.held : null);
      const area = freeArea();
      orbit.update(dt, camera, boat, view && VIEWS[view], area);
      layout(camera, area);
      const text = hintText();
      if (hint.textContent !== text) hint.textContent = text;
    },
  };
}
