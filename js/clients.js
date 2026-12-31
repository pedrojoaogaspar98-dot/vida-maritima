// Quem compra na praia: as senhoras e os senhores em meia-lua, com banheiras e lonas, os homens dos carros e o gerente, que diz o preço.
import { createWorker } from './crew.js';
import { createSwarm } from './catch.js';
import { createBasins, createSheets, plain } from './crates.js';
import { fuseParts } from './puppets.js';
import { buildTruck } from './truck.js';

const { PI } = Math;
export const CENTRE = [7.4, -5];             // meio da meia-lua, a partir da popa do dourado: m para terra e m para norte
const ROWS = [3.2, 4.15];                    // m do meio a cada fila
const REACH = { each: 0.17, most: 1.25 };    // rad que cada um ocupa, para cada lado do meio
const MOST = 14;                             // na meia-lua, no máximo
const GROUND = 2.2;                          // m do meio a que se pousam as banheiras
const SHEETED = 9;                           // caixas a partir das quais uma banheira não chega: estende-se uma lona
const FISH = 26;                             // peixes à vista em cada monte
const TURNS = 3;                             // quantos se mexem em cada imagem, à vez
export const MANAGER = [6.15, -5];
const TRUCKS = [[9.6, 2.9], [12.4, 6.6]];     // carros, com a traseira para o mar, a norte do cabo
const TAIL = 3.4;                            // m do meio do carro até à porta de trás
const HEAD_Y = 1.72;                         // m a que se leva a banheira à cabeça

const LADIES = [
  { jacket: '#c8327a', cloth: '#1f7a5a', print: '#f0c23c', look: 0 },
  { jacket: '#f0ece0', cloth: '#b3361c', print: '#f3d9a0', look: 2 },
  { jacket: '#e9a21f', cloth: '#24477f', print: '#e8641f', look: 0 },
  { jacket: '#3f7fc0', cloth: '#7b3f8c', print: '#e9d36a', look: 2 },
  { jacket: '#2f8f4a', cloth: '#c23a22', print: '#f0ece0', look: 0 },
  { jacket: '#e05a4a', cloth: '#1b4f63', print: '#d9cfb4', look: 2 },
];
const MEN = [
  { jacket: '#d9cfb4', trousers: '#30343c', hat: '#22242a' },
  { jacket: '#2f7fb8', trousers: '#5a4a38', hat: '#c23a22' },
  { jacket: '#8f9676', trousers: '#262b38', hat: '#e9e3d2' },
];
const DRIVERS = [{ jacket: '#f0ece0', trousers: '#262b38', hat: '#1d2b45' }, { jacket: '#c9b27a', trousers: '#30343c', hat: '#7a2f22' }];
const TINTS = ['#d6322c', '#2f7fc8', '#e8b423', '#2f9a57', '#c9d0d4', '#8a4fb0', '#e8762c'];
const SHEET_TINTS = ['#2a62a8', '#d9792a', '#3f8f5a'];

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, k) => a + (b - a) * k;
const pick = (seed) => {
  const r = Math.sin(seed * 78.2 + 1.7) * 43758.5453;
  return r - Math.floor(r);
};

/** Pano à cintura, até aos pés, com estampado em faixas. */
function wrapCloth(scene, holder, { cloth, print }) {
  const mesh = BABYLON.MeshBuilder.CreateCylinder('cloth', { diameterTop: 0.35, diameterBottom: 0.56, height: 0.8, tessellation: 14, subdivisions: 12, cap: BABYLON.Mesh.NO_CAP, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene);
  mesh.position.y = -0.38;
  mesh.scaling.z = 0.86;
  mesh.bakeCurrentTransformIntoVertices();
  const spots = mesh.getVerticesData('position');
  const [base, mark] = [cloth, print].map((hex) => BABYLON.Color3.FromHexString(hex).asArray());
  const colors = [];
  for (let i = 0; i < spots.length; i += 3) {
    const row = Math.round((spots[i + 1] + 0.78) / 0.0667);
    const around = Math.round(((Math.atan2(spots[i + 2], spots[i]) + PI) / (2 * PI)) * 14);
    colors.push(...(row === 1 || (row % 3 === 0 && (around + row) % 2) ? mark : base), 1);
  }
  mesh.setVerticesData('color', colors);
  mesh.parent = holder;
  mesh.isPickable = false;
  return mesh;
}

/** at(dx, dz): ponto da areia, [x, y, z], a partir da popa do dourado. */
export function createClients(scene, root, at) {
  const person = (outfit, wear, cloth = null) => {
    const body = createWorker(scene, root, outfit, { wear: { bib: false, hood: false, shortSleeves: true, ...wear, simple: true } });
    const meshes = cloth ? [...body.meshes, wrapCloth(scene, body.holder, cloth)] : body.meshes;
    return { body, meshes };
  };
  // Em cada três, duas são senhoras.
  const ring = Array.from({ length: MOST }, (_, i) => {
    if (i % 3 === 2) return person('blue', MEN[Math.floor(i / 3) % MEN.length]);
    const lady = LADIES[(i - Math.floor(i / 3)) % LADIES.length];
    return person('orange', { jacket: lady.jacket, trousers: lady.cloth, hat: lady.cloth, look: lady.look }, lady);
  });
  const drivers = DRIVERS.map((wear) => person('blue', wear));
  const boss = person('bibBlue', { shortSleeves: false, jacket: '#f0ece0', trousers: '#2b3145', hat: '#d8b36a', brim: true });
  const all = [...ring, ...drivers, boss];
  const spans = [];
  let count = 0;
  for (const { meshes } of all) spans.push([count, count += meshes.length]);
  const fused = fuseParts(scene, 'yard-clients', all.flatMap(({ meshes }) => meshes), root);

  const basins = createBasins(scene, Array.from({ length: MOST }, (_, i) => TINTS[i % TINTS.length]));
  const sheets = createSheets(scene, Array.from({ length: MOST }, (_, i) => SHEET_TINTS[i % SHEET_TINTS.length]));
  const fish = createSwarm(scene, 'yard-fish', FISH * MOST);
  const book = BABYLON.MeshBuilder.CreateBox('notebook', { width: 0.3, height: 0.02, depth: 0.22 }, scene);
  book.material = plain(scene, 'notebook', '#f4efe0');
  book.isPickable = false;
  for (const mesh of [basins.mesh, sheets.mesh, fish.mesh, book]) mesh.parent = root;
  const trucks = TRUCKS.map(([dx, dz]) => {
    const truck = buildTruck(scene);
    const [rear, front] = [at(dx - 1.7, dz), at(dx + 1.75, dz)];
    truck.position.set(rear[0] + 1.7, (rear[1] + front[1]) / 2 + 0.01, rear[2]);
    truck.rotation.set(Math.atan2(rear[1] - front[1], 3.45), PI / 2, 0);
    truck.parent = root;
    return truck;
  });

  let people = []; // quem veio: { i, spot, turn, big, head, drop, boxes, bought }
  let clock = 0;
  let turnOf = 0;

  /** Ponto à volta de quem está em spot, virado para turn: side para a direita dele, ahead para a frente. */
  const by = ([x, y, z], turn, side, up, ahead) => v3(x + side * Math.cos(turn) + ahead * Math.sin(turn), y + up, z - side * Math.sin(turn) + ahead * Math.cos(turn));

  function place({ body }, [x, y, z], turn) {
    body.face(turn);
    body.stand(x, y, z);
  }

  /** mood: { heat, sour, laid }: de 0 a 1, quanto disputam e quanto reclamam; laid: parte de pousar as banheiras. */
  function pose(one, { heat, sour, laid }) {
    const { i, spot, turn, head } = one;
    const { body } = ring[i];
    const t = clock * (1 + 0.3 * pick(i)) + i * 2.1;
    const down = one.boxes ? smooth(laid) : 0;
    const keen = clamp01((Math.sin(t * 1.7) - 1 + 1.6 * heat) * 3); // de mão no ar
    const cross = clamp01((Math.sin(t * 1.3 + 1) - 1 + 1.6 * sour) * 3) * (1 - keen); // de mão à frente, a reclamar
    const sway = 0.05 * Math.sin(t * 0.8);
    body.face(turn + sway + 0.25 * cross * Math.sin(t * 2.3));
    const rest = down ? [0.88, 0.1] : [0.98, 0.34];
    const low = 0.45 * Math.sin(PI * down); // dobra-se a pousar
    const right = keen > 0 ? by(spot, turn, 0.24, mix(0.98, 1.85 + 0.06 * Math.sin(t * 9), keen), 0.3)
      : cross > 0 ? by(spot, turn, 0.22 + 0.12 * Math.sin(t * 5) * cross, mix(rest[0], 1.25, cross), mix(rest[1], 0.52, cross))
        : by(spot, turn, 0.29, rest[0] - low, rest[1]);
    const left = head && !down ? by(spot, turn, -0.27, HEAD_Y + 0.06, 0.06) : by(spot, turn, -0.29, rest[0] - low, rest[1]);
    body.reach(left, right, 0.04 + 0.1 * keen + low);
    fused.sync(...spans[i]);
  }

  function driver(n, laid) {
    const { body } = drivers[n];
    const [dx, dz] = TRUCKS[n];
    const spot = at(dx - TAIL - 0.5, dz + 1.55);
    const turn = -PI * 0.72;
    place(drivers[n], spot, turn + 0.08 * Math.sin(clock * 0.7 + n));
    body.reach(by(spot, turn, -0.27, 0.86, 0.1), laid > 0 ? by(spot, turn, 0.3, 1.2 + 0.05 * Math.sin(clock * 4), 0.42) : by(spot, turn, 0.2, 1.05, 0.34), 0.03);
    fused.sync(...spans[MOST + n]);
  }

  /** speaking: de 0 a 1, com a mão a explicar o preço. */
  function manage(speaking) {
    const spot = at(...MANAGER);
    const turn = PI / 2;
    place(boss, spot, turn);
    const wave = Math.sin(clock * 6);
    boss.body.reach(by(spot, turn, -0.13, 1.1, 0.34), speaking > 0 ? by(spot, turn, 0.24 + 0.08 * wave, mix(1.1, 1.32, speaking) + 0.05 * Math.cos(clock * 5), 0.46) : by(spot, turn, 0.13, 1.1, 0.34), 0.08);
    fused.sync(...spans[MOST + DRIVERS.length]);
    book.position.copyFrom(by(spot, turn, -0.1, 1.13, 0.4));
    book.rotation.set(-0.35, turn, 0);
  }

  function drawGoods(laid) {
    const [round, flat] = [[], []];
    for (const { i, spot, turn, big, head, drop, boxes } of people) {
      const down = boxes ? smooth(clamp01(laid)) : 0;
      const held = by(spot, turn, 0, head ? HEAD_Y : 0.98, head ? 0 : 0.4);
      const point = [mix(held.x, drop[0], down), mix(held.y, drop[1] + 0.01, down) + 0.2 * Math.sin(PI * down), mix(held.z, drop[2], down)];
      if (big) flat.push({ at: point, turn, tilt: head ? 0 : 0.3 * (1 - down), size: [mix(0.42, 1, down), mix(3, 1, down), mix(0.36, 1, down)] });
      else round[i] = { at: point, turn, tilt: head ? 0 : 1.0 * (1 - down) };
    }
    basins.draw(Array.from({ length: round.length }, (_, i) => round[i] ?? { at: [0, -50, 0] })); // cada uma com a sua cor
    sheets.draw(flat);
  }

  /** O monte de cada cliente, conforme as caixas que já lhe despejaram. */
  function drawFish() {
    let n = 0;
    for (const { drop, big, boxes, got, turn } of people) {
      const shown = boxes ? Math.round(FISH * clamp01(got / boxes)) : 0;
      for (let k = 0; k < shown; k++) {
        const [angle, far] = [k * 2.4, Math.sqrt((k + 0.5) / FISH)];
        const [across, along] = [Math.cos(angle) * far * (big ? 0.46 : 0.15), Math.sin(angle) * far * (big ? 0.36 : 0.15)];
        fish.put(n++, drop[0] + across * Math.cos(turn) + along * Math.sin(turn), drop[1] + (big ? 0.07 : 0.1) + 0.12 * (1 - far) * (shown / FISH), drop[2] - across * Math.sin(turn) + along * Math.cos(turn), k * 1.9, 0.2 * Math.sin(k * 3), k * 0.7);
      }
    }
    fish.show(n);
    fish.flush();
  }

  return {
    /** many: quantos vieram; deals: [{ car, boxes }], quem vai levar peixe; carts: carros à espera. */
    gather(many, deals, carts) {
      const buyers = deals.filter(({ car }) => !car);
      const cars = deals.length - buyers.length;
      const here = Math.min(MOST, Math.max(buyers.length, many - cars));
      const front = Math.ceil(here * (here > 7 ? 0.55 : 1));
      const wide = Math.min(REACH.most, REACH.each * here);
      people = Array.from({ length: here }, (_, i) => {
        const row = Number(i >= front);
        const [nth, size] = row ? [i - front, here - front] : [i, front];
        const angle = size > 1 ? mix(-wide, wide, (nth + (row ? 0.5 : 0)) / (size - (row ? 0 : 1))) : 0;
        const spot = at(CENTRE[0] + ROWS[row] * Math.cos(angle), CENTRE[1] + ROWS[row] * Math.sin(angle));
        return { i, spot, angle, turn: -PI / 2 - angle, head: i % 4 === 1, big: false, boxes: 0, got: 0, drop: spot };
      });
      // Compram os da frente, espalhados pela meia-lua.
      buyers.forEach(({ boxes }, n) => {
        const one = people[Math.floor(((n + 0.5) * front) / buyers.length)];
        const away = GROUND - (boxes >= SHEETED ? 0.25 : 0);
        Object.assign(one, { boxes, big: boxes >= SHEETED, drop: at(CENTRE[0] + away * Math.cos(one.angle), CENTRE[1] + away * Math.sin(one.angle)) });
      });
      ring.forEach(({ body }, i) => {
        body.holder.scaling.setAll(i < here ? 1 : 0);
        if (i < here) place(ring[i], people[i].spot, people[i].turn);
        else fused.sync(...spans[i]);
      });
      drivers.forEach(({ body }, n) => body.holder.scaling.setAll(n < Math.max(cars, carts) ? 1 : 0));
      trucks.forEach((truck, n) => truck.setEnabled(n < Math.max(cars, carts)));
      for (const one of people) pose(one, { heat: 0, sour: 0, laid: 0 });
      drawFish();
    },
    /** Onde se despeja para cada compra, por ordem: [dx, dz] e se é num carro. */
    drops(deals) {
      const buyers = people.filter(({ boxes }) => boxes);
      let [lady, car] = [0, 0];
      return deals.map((deal) => {
        if (deal.car) {
          const [dx, dz] = TRUCKS[car++];
          return { car: true, at: at(dx - TAIL - 0.25, dz) };
        }
        return { car: false, at: buyers[lady++].drop };
      });
    },
    /** got: caixas já despejadas em cada compra das da meia-lua. */
    fill(got) {
      people.filter(({ boxes }) => boxes).forEach((one, n) => { one.got = got[n]; });
      drawFish();
    },
    /** mood: ver pose. speaking: ver manage. */
    update(dt, mood, speaking) {
      clock += dt;
      for (let n = 0; n < Math.min(TURNS, people.length); n++) pose(people[turnOf++ % people.length], mood);
      DRIVERS.forEach((_, n) => driver(n, mood.laid));
      manage(speaking);
      drawGoods(mood.laid);
    },
  };
}
