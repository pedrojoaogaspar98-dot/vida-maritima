// Fase da preparação: a arte está parada, amarrada à boia, com os materiais por arrumar.
// Escolhe-se tudo no quadro: um toque num material e os homens preparam-no, sem mais nada a confirmar.

// after: o que tem de estar pronto antes; tocar neste prepara os dois, por ordem.
const STATIONS = [
  { id: 'net', name: 'Rede' },
  { id: 'rings', name: 'Argolas' },
  { id: 'line', name: 'Artinida', after: 'rings' },
  { id: 'coil', name: 'Cabos' },
  { id: 'mast', name: 'Mastro' },
];
// Donde a câmara vê cada material a ser preparado, nas medidas do barco: olho e alvo.
const VIEWS = {
  net: [[-2.2, 5.2, -4.6], [0, 0.8, -1.3]],
  rings: [[-3.5, 3.1, -1.7], [-0.8, 1.1, 0.3]],
  line: [[-3.6, 3.7, -1.6], [-0.7, 1.0, 0.6]],
  coil: [[-3.2, 3.6, -0.4], [-0.6, 1.4, 1.9]],
  mast: [[-6.4, 4.2, -2.4], [0, 2.3, 2.2]],
};
const TARGET = [0, 0.9, 0.1];
const HOME = { yaw: -0.42, pitch: 0.95 };
const DRAG_START = 8; // px até um toque passar a ser arrastar

const $ = (id) => document.getElementById(id);
const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** Câmara que roda à volta da arte com o dedo e se chega ao material que se está a preparar. */
function createOrbit(scene, canvas, options) {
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
    finger = null;
  };
  canvas.addEventListener('pointerup', release, options);
  canvas.addEventListener('pointercancel', release, options);

  return {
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

/** onReady: com tudo pronto, o jogador mandou avançar. */
export function createPreparation(scene, boat, onReady) {
  const { gear } = boat;
  const canvas = $('game');
  const [panel, list, count, next, missing] = ['prep', 'prep-list', 'prep-count', 'prep-next', 'prep-missing'].map($);
  const asked = [];     // materiais já tocados e ainda por acabar, por ordem
  let watching = null;  // o que a câmara está a ver
  let linger = 0;       // s a olhar para o trabalho feito

  const listeners = new AbortController(); // a fase repete-se todas as segundas
  document.body.classList.add('preparing');
  gear.scatter();

  const items = new Map(STATIONS.map(({ id, name }) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.textContent = name;
    item.addEventListener('click', () => choose(id));
    return [id, item];
  }));
  list.replaceChildren(...items.values());

  /** Um toque no quadro prepara o material, mesmo com outro ainda a meio. */
  function choose(id) {
    const { after } = STATIONS.find((s) => s.id === id);
    if (after) choose(after);
    if (gear.isReady(id) || asked.includes(id)) return;
    asked.push(id);
    start();
    refresh();
  }

  /** Põe a andar os que já podem. */
  function start() {
    for (const id of asked) {
      const { after } = STATIONS.find((s) => s.id === id);
      if (!after || gear.isReady(after)) gear.prepare(id);
    }
  }

  next.addEventListener('click', () => {
    if (asked.length || STATIONS.some(({ id }) => !gear.isReady(id))) return;
    listeners.abort();
    document.body.classList.remove('preparing');
    onReady();
  }, { signal: listeners.signal });

  function refresh() {
    const ready = STATIONS.filter(({ id }) => gear.isReady(id));
    const all = ready.length === STATIONS.length;
    count.textContent = `${ready.length}/${STATIONS.length}`;
    for (const { id, name } of STATIONS) {
      const [item, done, busy] = [items.get(id), gear.isReady(id), asked.includes(id)];
      item.classList.toggle('ready', done);
      item.classList.toggle('busy', busy);
      item.setAttribute('aria-label', `${name}: ${done ? 'preparado' : busy ? 'a preparar' : 'por preparar'}`);
    }
    next.disabled = !all;
    missing.classList.toggle('done', all);
  }

  const orbit = createOrbit(scene, canvas, { signal: listeners.signal });

  /** Parte do ecrã que o quadro e o botão deixam livre. */
  function freeArea() {
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const box = panel.getBoundingClientRect();
    if (width > height) return { left: box.right, right: width - 190, top: 0, bottom: height };
    return { left: 0, right: width, top: box.bottom, bottom: height - 134 };
  }

  refresh();
  return {
    update(dt, camera) {
      gear.update(dt);
      const left = asked.filter((id) => !gear.isReady(id));
      if (left.length < asked.length) {
        asked.splice(0, asked.length, ...left);
        start();
        refresh();
        linger = 1.4;
      }
      linger = Math.max(0, linger - dt);
      if (asked.length) [watching] = asked;
      else if (!linger) watching = null;
      orbit.update(dt, camera, boat, watching && VIEWS[watching], freeArea());
    },
  };
}
