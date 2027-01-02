// O caminho da rede rasgada até à lobá e, consertada, de volta à arte: os homens vão no dourado, passam a rede da arte
// para ele, tiram-na na beira para o carro e o carro leva-a. Só se constrói no primeiro conserto da rede.
import { HOLD_Y } from './arte.js';
import { createBundle, createStrand } from './bundle.js';
import { createWorker } from './crew.js';
import { fuseParts } from './puppets.js';
import { BED, buildTruck } from './truck.js';

const SIDE = 1.75;      // m do meio da arte ao casco do dourado, encostado
const HEAD_START = 0.3; // parte da viagem do dourado que não se vê
const SPEED = 1.5;      // m/s a que o pano corre nas mãos
const EDGE = 0.12;      // parte da passagem em que a ponta da rede chega, e em que a outra sai
const [CHAIN, GAP] = [6, 1.35]; // homens na beira e m entre eles
const AXLES = 3.45;     // m entre eixos do carro
const HATS = ['#e9e3d2', '#2f8f4a', '#d9a322', '#22242a', '#b3261e', '#3f7fc0'];
const OUTFITS = ['orange', 'bibBlue', 'blue', 'bibOrange'];
// Homens no dourado, nas medidas dele: x, z e para onde se viram.
const ABOARD = [[-0.5, 0.45, 2.7], [0.45, 0.5, -2.6], [-0.3, -1.9, 0.9], [0.45, -2.3, 0.4]];
const { PI } = Math;
const Lerp = (a, b, k) => BABYLON.Vector3.Lerp(a, b, k);

/** Cenas do caminho para a lobá; a volta é a mesma lista ao contrário. seconds: null, espera pelo dourado. */
const SCENES = {
  call: { seconds: null, words: ['Os homens vão no dourado até à arte.', 'O dourado leva a rede consertada até à arte.'] },
  pass: { seconds: 9, words: ['Passam a rede da arte para o dourado.', 'Passam a rede do dourado para a arte.'] },
  leave: { seconds: 5, words: 'O dourado leva a rede para a beira.' },
  land: { seconds: 10, words: ['Tiram a rede para o carro.', 'Metem a rede no dourado.'] },
  drive: { seconds: 7, words: ['O carro leva a rede para a lobá.', 'O carro traz a rede consertada para a beira.'] },
};
const OUT = ['call', 'pass', 'leave', 'land', 'drive'];
const BACK = ['drive', 'land', 'call', 'pass'];

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const smooth = (t) => t * t * (3 - 2 * t);
const $ = (id) => document.getElementById(id);

/** spot: popa do dourado na beira. gate: a lobá. onCut: mudou a cena. */
export function createNetway({ scene, boat, dourado, spot: { stern }, gate, groundAt, onCut }) {
  const [panel, title, list, hint, skip] = ['loba', 'loba-title', 'loba-list', 'loba-hint', 'btn-skip'].map($);
  const line = stern.z - 1.35; // z da fila, do lado de bombordo do dourado, por fora do motor
  const parked = { x: stern.x + 0.95 + CHAIN * GAP + 3.6, z: line, turn: PI / 2 };
  const road = BABYLON.Curve3.CreateCatmullRomSpline([
    v3(parked.x, 0, parked.z), v3(parked.x + 4.5, 0, parked.z - 0.6), v3(gate.x - 15.5, 0, gate.z + 12), v3(gate.x - 12.8, 0, gate.z + 7.8), v3(gate.x - 9.6, 0, gate.z + 5.8),
  ], 14).getPoints();
  const host = () => ({ position: boat.position, heading: boat.heading, side: SIDE });

  let set = null;     // carro, montes, pano e gente
  let scenes = [];    // o que falta
  let current = null; // cena de agora
  let home = false;   // true: a rede volta para a arte
  let then = null;    // o que vem a seguir
  let time = 0;
  let clock = 0;

  function furnish() {
    const root = new BABYLON.TransformNode('netway', scene);
    const crew = (count, parent, name, size) => {
      const frame = new BABYLON.TransformNode(name, scene); // parado na origem: as medidas são as de parent
      const men = Array.from({ length: count }, (_, i) => createWorker(scene, frame, OUTFITS[(i * 3 + count) % 4], { size, wear: { simple: true, hat: HATS[i] } }));
      return { men, crowd: fuseParts(scene, name, men.flatMap((man) => man.meshes), parent) };
    };
    const truck = buildTruck(scene, { open: true });
    truck.parent = root;
    set = {
      root,
      truck,
      strand: createStrand(scene),
      cargo: createBundle(scene, truck, { at: v3(0, BED.floor, BED.z), half: [0.93, 1.75], high: 1.0 }),
      hold: createBundle(scene, dourado.root, { at: v3(0, HOLD_Y, -1.05), half: [0.98, 1.6], high: 1.2 }),
      shore: crew(CHAIN, root, 'netway-shore', 1),
      aboard: crew(ABOARD.length, dourado.root, 'netway-aboard', 1 / dourado.root.scaling.x),
    };
  }

  const sync = ({ men, crowd }) => crowd.sync(0, men.length * men[0].meshes.length);

  function parkTruck({ x, z, turn }) {
    const [dx, dz] = [(Math.sin(turn) * AXLES) / 2, (Math.cos(turn) * AXLES) / 2];
    const [front, rear] = [groundAt(x + dx, z + dz), groundAt(x - dx, z - dz)];
    set.truck.position.set(x, (front + rear) / 2 + 0.01, z);
    set.truck.rotation.set(Math.atan2(rear - front, AXLES), turn, 0);
  }

  /** Quanto da rede está em cada sítio. */
  function share(arte, hold, cargo) {
    boat.gear.pay(1 - arte, Math.round((1 - arte) * boat.gear.ringCount), 0);
    set.hold.fill(hold);
    dourado.setNet(hold);
    set.cargo.fill(cargo);
  }

  /** Mãos a puxar o pano à vez, à volta deste ponto; along: para onde ele corre. */
  const grab = (at, along, phase) => {
    const slide = (shift) => at.add(along.scale(0.16 * Math.sin(clock * 5 + phase + shift)));
    return [slide(0), slide(PI)];
  };
  /** Mãos caídas de quem está neste sítio, virado para turn. */
  const idle = (p, turn, size) => [-0.27, 0.27].map((side) => v3(
    p.x + (side * Math.cos(turn) + 0.1 * Math.sin(turn)) * size, p.y + 0.84 * size, p.z + (0.1 * Math.cos(turn) - side * Math.sin(turn)) * size));

  /** Homens no dourado; reach: ponto do pano a que deitam a mão, nas medidas dele, ou null. */
  function drawAboard(reach) {
    const { men } = set.aboard;
    men.forEach((man, i) => {
      const [x, z, turn] = ABOARD[i];
      const p = v3(x, HOLD_Y + 0.8 * set.hold.topAt(x, z), z);
      const at = reach?.(i);
      const facing = at ? Math.atan2(at.x - x, at.z - z) : turn;
      man.face(facing);
      man.stand(p.x, p.y, p.z);
      const hands = at ? grab(at, v3(Math.cos(facing), 0, -Math.sin(facing)), i * 1.7) : idle(p, facing, 1.1);
      if (at) hands.sort((a, b) => (a.x - b.x) * Math.cos(facing) - (a.z - b.z) * Math.sin(facing));
      man.reach(...hands, at ? 0.2 : 0.03);
    });
    sync(set.aboard);
  }

  const inDourado = (p) => BABYLON.Vector3.TransformCoordinates(p, dourado.root.computeWorldMatrix(true));
  /** Troço do caminho já com pano, quando k da rede passou. */
  const stretch = (k) => [clamp01((k - 1 + EDGE) / EDGE), clamp01(k / EDGE)];
  /** Parte da rede que já chegou. */
  const arrived = (k) => clamp01((k - EDGE) / (1 - EDGE));
  const gone = (k) => clamp01(k / (1 - EDGE));

  /** Cimo do monte no dourado. */
  const heap = () => HOLD_Y + 0.1 + set.hold.topAt(0, -1.05);

  /** path: sempre da arte para terra; na volta o pano corre ao contrário. */
  function drawStrand(path, [from, to]) {
    if (home) set.strand.draw(path, 1 - to, 1 - from, -clock * SPEED);
    else set.strand.draw(path, from, to, clock * SPEED);
  }

  function drawPass(k) {
    const inArte = (p) => BABYLON.Vector3.TransformCoordinates(p, boat.root.computeWorldMatrix(true));
    const pile = 0.35 + 0.65 * (1 - boat.gear.paid);
    const path = [
      ...[v3(0.1, pile, -1.2), v3(-0.5, 1.3, -0.8), v3(-1.3, 1.44, -0.7)].map(inArte),
      ...[v3(1.22, 1.42, -0.5), v3(0.5, Math.max(1.25, heap()), -0.7), v3(0, heap(), -1.05)].map(inDourado),
    ];
    drawStrand(path, stretch(k));
    const busy = k > EDGE * 0.6 && k < 1 - EDGE * 0.4;
    boat.deckhands.work(busy ? 'haul' : 'rest');
    drawAboard(busy ? (i) => [v3(0.05, Math.max(1.15, heap()), -0.5), v3(0.75, 1.36, -0.35), v3(0.1, Math.max(1.1, heap()), -1.1), v3(0.4, Math.max(1.1, heap()), -1.25)][i] : null);
  }

  function drawLand(k) {
    const { men } = set.shore;
    const feet = men.map((_, i) => {
      const [x, z] = [stern.x + 0.95 + i * GAP, line + (i % 2 ? 0.46 : -0.46)];
      return v3(x, Math.max(-0.35, groundAt(x, z)), z);
    });
    const hold = feet.map(({ x, y }, i) => v3(x, y + 1.03 + 0.03 * Math.sin(clock * 5 + i * 1.7), line));
    const bed = BABYLON.Vector3.TransformCoordinates(v3(0, BED.floor + 0.1 + set.cargo.topAt(0, BED.z), BED.z), set.truck.computeWorldMatrix(true));
    const path = [
      ...[v3(0, heap(), -1.05), v3(-0.6, Math.max(1.25, heap()), -2.2), v3(-1.2, 1.42, -3.3)].map(inDourado),
      ...hold, v3(parked.x - 2.9, groundAt(parked.x - 2.9, line) + 1.45, line), bed,
    ];
    const [from, to] = stretch(k);
    drawStrand(path, [from, to]);
    men.forEach((man, i) => {
      const place = home ? 1 - (i + 3) / (CHAIN + 4) : (i + 3) / (CHAIN + 4); // onde ele está no caminho
      const turn = i % 2 ? PI : 0;
      man.face(turn);
      man.stand(feet[i].x, feet[i].y, feet[i].z);
      const hands = place > from && place < to ? grab(hold[i], v3(1, 0, 0), i * 1.9).sort((a, b) => (a.x - b.x) * Math.cos(turn)) : idle(feet[i], turn, 1);
      man.reach(...hands, 0.08);
    });
    sync(set.shore);
    drawAboard(k > EDGE * 0.4 && k < 1 - EDGE * 0.4 ? (i) => (i < 2 ? null : [v3(-0.5, Math.max(1.15, heap()), -1.75), v3(-0.6, Math.max(1.2, heap()), -2.1)][i - 2]) : null);
  }

  function drawDrive(k) {
    const s = clamp01(smooth(k)) * (road.length - 1);
    const at = home ? road.length - 1 - s : s;
    const i = Math.min(road.length - 2, Math.floor(at));
    const p = Lerp(road[i], road[i + 1], at - i);
    // O rumo muda aos poucos: olha-se um pouco para a frente e para trás.
    const [a, b] = [road[Math.max(0, i - 2)], road[Math.min(road.length - 1, i + 3)]];
    parkTruck({ x: p.x, z: p.z, turn: Math.atan2(b.x - a.x, b.z - a.z) + (home ? PI : 0) });
  }

  function enter(name) {
    current = name;
    time = 0;
    const { words } = SCENES[name];
    hint.textContent = Array.isArray(words) ? words[Number(home)] : words;
    set.strand.show(false);
    set.root.setEnabled(name === 'land' || name === 'drive');
    set.shore.crowd.mesh.setEnabled(name === 'land');
    boat.deckhands.work('rest');
    if (name === 'call') {
      dourado.call(host, HEAD_START);
      share(home ? 0 : 1, home ? 1 : 0, 0);
    }
    if (name === 'leave') dourado.leave(true);
    if (name === 'land') {
      dourado.land();
      parkTruck(parked);
    }
    if (name === 'drive') share(0, 0, 1);
    if (!['pass', 'leave'].includes(name)) onCut(); // nessas a câmara é a mesma
  }

  function start(order, back, next) {
    if (!set) furnish();
    home = back;
    then = next;
    if (dourado.small) return finish(); // sem dourado, vai numa cuba, sem cenas
    title.textContent = back ? 'A rede volta para a arte' : 'A rede vai para a lobá';
    list.hidden = true;
    panel.hidden = skip.hidden = false;
    boat.handsBusy = true;
    dourado.unloaders = false;
    set.aboard.crowd.mesh.setEnabled(true);
    [current, ...scenes] = order;
    return enter(current);
  }

  function finish() {
    // Na volta, passando à frente ou não, a rede acaba arrumada na arte.
    share(home ? 1 : 0, 0, 0);
    if (!home) dourado.land();
    current = null;
    set.strand.show(false);
    set.root.setEnabled(false);
    panel.hidden = skip.hidden = true;
    list.hidden = false;
    boat.deckhands.work('rest');
    boat.handsBusy = false;
    if (home) dourado.leave(true);
    else set.aboard.crowd.mesh.setEnabled(false);
    then?.();
  }

  skip.addEventListener('click', () => {
    if (!current) return;
    dourado.land();
    finish();
  });

  return {
    get open() { return Boolean(current); },
    /** Leva a rede da arte para a lobá. next: o que vem a seguir. */
    bring(next) { start(OUT, false, next); },
    /** Traz a rede consertada da lobá para a arte. */
    takeBack() { start(BACK, true, null); },
    /** Onde o mar tem de estar mais bem desenhado; undefined: à volta da arte. */
    get focus() { return current === 'drive' ? gate : current === 'land' ? dourado.root.position : undefined; },
    /** Onde vai o carro, com o motor a trabalhar; senão null. */
    get truck() { return current === 'drive' ? set.truck.position : null; },
    view() {
      if (current === 'drive') {
        const { x, z } = set.truck.position;
        return { eye: [gate.x - 22, 5, gate.z - 5], aim: [x + 1.5, 1.6, z] };
      }
      if (current === 'land') return { eye: [stern.x + 6.2, 3.9, stern.z - 11.5], aim: [stern.x + 4.4, 0.9, stern.z - 0.6] };
      const [sin, cos] = [Math.sin(boat.heading), Math.cos(boat.heading)];
      const point = (side, up, ahead) => [boat.position.x + side * cos + ahead * sin, up, boat.position.z - side * sin + ahead * cos];
      return { eye: point(-8.4, 4.4, 5.6), aim: point(-1.7, 0.9, -1.2) };
    },
    update(dt) {
      if (set && !current && dourado.moored && !dourado.unloaders) {
        dourado.unloaders = true;
        set.aboard.crowd.mesh.setEnabled(false);
      }
      if (!current) return;
      clock += dt;
      time += dt;
      const { seconds } = SCENES[current];
      const k = seconds ? clamp01(time / seconds) : Number(dourado.beside);
      if (current === 'pass') share(home ? arrived(k) : 1 - gone(k), home ? 1 - gone(k) : arrived(k), 0);
      if (current === 'land') share(0, home ? arrived(k) : 1 - gone(k), home ? 1 - gone(k) : arrived(k));
      if (current === 'pass') drawPass(k);
      else if (current === 'land') drawLand(k);
      else drawAboard(null);
      if (current === 'drive') drawDrive(k);
      if (k < 1) return;
      if (scenes.length) enter(scenes.shift());
      else finish();
    },
  };
}
