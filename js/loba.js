// A lobá: a casa arrendada na praia onde se guarda o material da empresa, com um quintal onde cabe uma rede grande.
// A casa e os muros estão sempre lá; o material e os homens só se fazem na primeira vez que se lá entra.
import { boatMaterials, createWorkshop } from './arte.js';
import { createWorker } from './crew.js';
import { GOODS, createProp, turnsOf } from './cargo.js';
import { createDockers, during, placeOf, together } from './dockers.js';
import { fuseParts } from './puppets.js';

const CORNER = { x: 76, z: -228 }; // canto da entrada; x para terra e z para norte
export const FLOOR = 1.84;
const HOUSE = { from: 7, to: 13, south: 0, north: 8, high: 3 };
const YARD = { west: 0, east: 13, south: -12, north: 8 };
const GATE = { south: 0.6, north: 7 }; // abertura para a praia
const TEAMS = 6;       // de dois homens
const GAP = 1.1;       // s entre um par e o seguinte
const GONE = -0.5;     // m: daqui para a praia já saiu da lobá
// Cada um pela direita dele: carregados saem por um lado do portão e, de mãos vazias, entram pelo outro. Ao guardar é ao contrário.
const LANES = { out: [[6.6, 5], [0, 5.6], [-0.9, 8.5], [-1.2, 13]], in: [[-2.4, 13], [-2.1, 7.4], [-0.6, 2.7], [6.4, 2.3]] };
const AROUND = [-1.8, 14]; // onde dão a volta, já fora da vista
const { PI } = Math;

export const LOBA_SPOT = { x: CORNER.x + 6, z: CORNER.z - 2 };

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
/** Medidas da lobá passadas para as do mundo. */
export const spot = (x, y, z) => v3(CORNER.x + x, FLOOR + y, CORNER.z + z);

function paint(scene, name, width, height, draw) {
  const texture = new BABYLON.DynamicTexture(`loba-${name}`, { width, height }, scene, true);
  draw(texture.getContext(), width, height);
  texture.update();
  texture.wrapU = texture.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 4;
  return texture;
}

function createMaterials(scene) {
  const plain = (name, hex, texture = null, gloss = 0.03) => {
    const m = new BABYLON.StandardMaterial(`loba-${name}`, scene);
    m.diffuseColor = BABYLON.Color3.FromHexString(hex);
    m.specularColor = new BABYLON.Color3(gloss, gloss, gloss);
    m.diffuseTexture = texture;
    return m;
  };
  // Uma imagem são duas fiadas de blocos: 0,8 m de comprido e 0,4 de alto.
  const blocks = paint(scene, 'blocks', 128, 64, (ctx) => {
    ctx.fillStyle = '#8f8a80';
    ctx.fillRect(0, 0, 128, 64);
    for (const [row, shift] of [[0, 0], [1, 32]]) {
      for (let i = -1; i < 2; i++) {
        ctx.fillStyle = ['#c9c3b6', '#bdb7aa', '#c4beb0'][(i + row + 3) % 3];
        ctx.fillRect(i * 64 + shift + 2, row * 32 + 2, 60, 28);
      }
    }
  });
  const zinc = paint(scene, 'zinc', 64, 64, (ctx) => {
    const wave = ctx.createLinearGradient(0, 0, 64, 0);
    [[0, '#8d9599'], [0.25, '#d9dfe0'], [0.5, '#a3abad'], [0.75, '#6f777b'], [1, '#8d9599']].forEach(([at, color]) => wave.addColorStop(at, color));
    ctx.fillStyle = wave;
    ctx.fillRect(0, 0, 64, 64);
  });
  return {
    blocks: plain('blocks', '#ffffff', blocks),
    zinc: plain('zinc', '#ffffff', zinc, 0.2),
    plaster: plain('plaster', '#e8dcc0'),
    floor: plain('floor', '#b9b0a0'),
    wood: plain('wood', '#7a5a38'),
    door: plain('door', '#1f6f8a'),
    vest: plain('vest', '#f06a1d'),
    strap: plain('strap', '#e8e4d8'),
  };
}

/** Parede de blocos entre dois pontos; a imagem repete-se à medida dela. */
function buildWall(scene, shop, material, [ax, az], [bx, bz], height, thick = 0.18, base = -0.35) {
  const length = Math.hypot(bx - ax, bz - az);
  const wall = shop.box(material, [length, height - base, thick], [0, 0, 0]);
  const uvs = wall.getVerticesData('uv');
  const normals = wall.getVerticesData('normal');
  for (let v = 0; v < uvs.length / 2; v++) {
    const [nx, ny] = [Math.abs(normals[v * 3]), Math.abs(normals[v * 3 + 1])];
    uvs[v * 2] *= (nx > 0.5 ? thick : length) / 0.8;
    uvs[v * 2 + 1] *= (ny > 0.5 ? thick : height - base) / 0.4;
  }
  wall.setVerticesData('uv', uvs);
  wall.position.copyFrom(spot((ax + bx) / 2, (height + base) / 2, (az + bz) / 2));
  wall.rotation.y = -Math.atan2(bz - az, bx - ax);
  return wall;
}

function buildHouse(scene, mats) {
  const shop = createWorkshop(scene);
  const box = (material, size, [x, y, z], turn) => shop.box(material, size, spot(x, y, z).asArray(), turn);
  const { from, to, south, north, high } = HOUSE;
  const wall = (a, b, height, thick) => buildWall(scene, shop, mats.blocks, a, b, height, thick);
  // Casa aberta para a praia, para se tirar e meter o material.
  box(mats.floor, [to - from + 1, 0.3, north - south], [(from + to) / 2 - 0.4, -0.13, (north + south) / 2]);
  wall([to, south], [to, north], high - 0.35);
  wall([from, south], [to, south], high - 0.3);
  wall([from, north], [to, north], high - 0.3);
  box(mats.plaster, [0.22, 0.45, north - south + 0.2], [from, high - 0.1, (north + south) / 2]);
  for (const z of [south + 0.15, north - 0.15]) box(mats.plaster, [0.3, high, 0.3], [from, high / 2 - 0.2, z]);
  // Portão de duas folhas, encostado para os lados.
  for (const [z, turn] of [[south - 1.0, 0.12], [north + 0.95, -0.12]]) {
    box(mats.door, [0.07, 2.35, 1.9], [from - 0.2, 1.2, z], [0, turn, 0]);
    for (const y of [0.45, 1.2, 1.95]) box(mats.wood, [0.1, 0.12, 1.86], [from - 0.22, y, z], [0, turn, 0]);
  }
  const slope = Math.atan2(0.55, to - from);
  const roof = box(mats.zinc, [to - from + 1.5, 0.07, north - south + 0.9], [(from + to) / 2 - 0.25, high + 0.14, (north + south) / 2], [0, 0, -slope]);
  roof.setVerticesData('uv', roof.getVerticesData('position').flatMap((n, i, all) => (i % 3 ? [] : [all[i + 2] / 0.3, n / 2])));
  for (const x of [from + 0.4, from + 2.8, to - 0.8]) box(mats.wood, [0.1, 0.14, north - south], [x, high + 0.02 - (x - from) * 0.09, (north + south) / 2]);

  // Quintal: muro atrás e dos lados, e um muro baixo para a praia, com a entrada larga.
  const { west, east, south: yardSouth, north: yardNorth } = YARD;
  wall([east, yardSouth], [east, south], 1.75);
  wall([west, yardSouth], [east, yardSouth], 1.75);
  wall([west, yardNorth], [from, yardNorth], 1.2);
  wall([west, yardSouth], [west, GATE.south], 0.5);
  wall([west, GATE.north], [west, yardNorth], 0.5);
  for (const z of [GATE.south, GATE.north]) box(mats.plaster, [0.34, 1.5, 0.34], [west, 0.45, z]);
  const meshes = shop.finish(null);
  for (const mesh of meshes) mesh.freezeWorldMatrix();
  return meshes;
}

/* ---------- Material ---------- */

/** Peças juntas num nó, para se mexerem todas de uma vez. */
function assemble(scene, parent, build) {
  const node = new BABYLON.TransformNode('store-item', scene);
  node.parent = parent;
  const shop = createWorkshop(scene);
  build(shop);
  shop.finish(node);
  return node;
}

/**
 * Cada peça no lugar dela. id: a linha do ecrã; of: 'dourado', se é dele; n: a ordem, nas que são várias. at: [x, y, z] e turn; via: por onde sai para a entrada, a partir dela.
 * stand: de onde se lhe chega, se não está no chão. hung: como se vê arrumada, quando não é como vai nas mãos.
 */
function createStock(scene, mats, parent, motors, stage) {
  const boat = boatMaterials(scene);
  const stock = [];
  const add = (id, kind, at, { turn = 0, via = [], stand = null, hung = null, of = '', n = 0 } = {}) => {
    const here = spot(...at);
    const load = kind === 'motor' ? stage.addMotor(motors[of || 'arte'], stage.land, here, turn, 'upright') : stage.add(kind, stage.land, here, turn, { node: createProp(scene, kind, parent), size: of ? 0.9 : 1 });
    stock.push({ id, kind, load, home: here, turn, via, stand, hung, of, n, active: false, away: false });
  };

  // Cavalete dos motores: o do dourado do lado de fora, que é o primeiro a ir.
  assemble(scene, parent, (shop) => {
    const top = 1.44;
    for (const z of [0.95, 3.05]) {
      for (const dx of [-0.35, 0.35]) shop.box(mats.wood, [0.09, 1.55, 0.09], spot(11.7 + dx, top / 2, z).asArray(), [0, 0, dx * 0.5]);
    }
    shop.box(mats.wood, [0.1, 0.24, 2.4], spot(11.7, top + 0.02, 2).asArray());
  });
  for (const [of, z] of [['dourado', 2.55], ['', 1.45]]) add('motors', 'motor', [11.3, 1.42, z], { turn: PI / 2, of, via: [[8, 3.7]] });

  // Bidões, com espaço entre eles para se lhes chegar dos dois lados. Os do dourado são os da frente.
  for (let column = 0; column < 3; column++) for (let row = 0; row < 4; row++) {
    const i = column * 4 + row;
    const z = 3.75 + row * 0.78;
    add('drums', 'drum', [11.1 + column * 0.65, 0.02, z], { of: i < 6 ? 'dourado' : '', n: i, via: [[10.5, z], [10.45, 4.9]] });
  }
  for (const [n, x] of [7.65, 8.1].entries()) add('drums', 'can', [x, 0.02, 0.55], { n, turn: PI, via: [[x, 2.2]], stand: [x, 1.05] });

  // Coletes: pendurados na parede; leva-se um monte de cada vez.
  const vest = (shop, [x, y, z]) => {
    for (const side of [-1, 1]) shop.rounded(mats.vest, [0.17, 0.52, 0.1], [x + side * 0.095, y, z], 0.5);
    shop.box(mats.strap, [0.37, 0.045, 0.115], [x, y - 0.08, z]);
  };
  for (const [n, x] of [9.75, 11.05, 12.35].entries()) {
    const hung = assemble(scene, parent, (shop) => { for (let i = 0; i < 6; i++) vest(shop, spot(x + 0.42 * ((i % 3) - 1), 1.35 + 0.62 * Math.floor(i / 3), 7.78).asArray()); });
    add('vests', 'vests', [x, 1.45, 7.7], { hung, of: n ? '' : 'dourado', n, via: [[10.45, 7.35], [10.45, 5.2]], stand: [x, 7.3] });
  }

  // Um gerador para cada cuba, a caixa das luzes dela e, se o dono a comprou, a luz do fundo.
  [7.75, 8.45, 9.15, 9.8].forEach((x, i) => add('generator', i % 2 ? 'crate' : 'generator', [x, 0.03, 6.6], { n: i >> 1, via: [[x, 5]] }));
  assemble(scene, parent, (shop) => {
    shop.box(mats.wood, [1.9, 0.07, 0.6], spot(9.8, 0.92, 0.5).asArray());
    for (const dx of [-0.85, 0.85]) shop.box(mats.wood, [0.08, 0.95, 0.5], spot(9.8 + dx, 0.45, 0.5).asArray());
  });
  add('generator', 'deep', [10.4, 0.96, 0.5], { via: [[8.4, 2.6]], stand: [10.4, 1.15] });
  add('sonar', 'sonar', [9.35, 0.96, 0.5], { turn: PI - 0.4, via: [[8.2, 2.6]], stand: [9.35, 1.15] });

  // As mangueiras dos dois motores, penduradas na parede do lado.
  for (const [n, x] of [7.6, 8.25].entries()) {
    const hung = assemble(scene, parent, (shop) => { for (let i = 0; i < 3; i++) shop.ring(boat.hose, 0.6 - i * 0.05, 0.03, spot(x, 1.75, 7.82 - 0.024 * i).asArray(), [PI / 2, 0, 0], 20); });
    add('hoses', 'hose', [x, 1.45, 7.7], { hung, of: n ? '' : 'dourado', via: [[7.25, 7.3], [7.2, 5.4]], stand: [x, 7.3] });
  }
  return stock;
}

/* ---------- Gente ---------- */

const OUTFITS = ['orange', 'blue', 'bibBlue', 'bibOrange'];
const HATS = ['#e9e3d2', '#2f8f4a', '#22242a', '#d9a322', '#b3261e', '#3f7fc0', '#e9e3d2', '#22242a'];

/** motors: o da arte e o do dourado, que se guardam cá (motor.js). */
export function createLoba(scene, groundAt, motors) {
  const mats = createMaterials(scene);
  buildHouse(scene, mats);
  let inside = null; // material e homens
  const on = ([x, z]) => ({ x: CORNER.x + x, z: CORNER.z + z });

  function furnish() {
    const root = new BABYLON.TransformNode('loba-inside', scene);
    const men = Array.from({ length: TEAMS * 2 }, (_, i) => createWorker(scene, root, OUTFITS[(i * 3 + (i >> 2)) % 4], { walks: true, wear: { simple: true, hat: HATS[i % HATS.length] } }));
    const crowd = fuseParts(scene, 'loba-carriers', men.flatMap((man) => man.meshes), root);
    const ground = (x, z) => (x > CORNER.x + HOUSE.from - 0.8 ? FLOOR : groundAt(x, z));
    const stage = createDockers(men, placeOf(null, () => 0, ground));
    const teams = Array.from({ length: TEAMS }, (_, i) => ({ men: [stage.men[i * 2], stage.men[i * 2 + 1]], busy: false }));
    inside = { root, crowd, parts: men.reduce((sum, man) => sum + man.meshes.length, 0), stage, teams, stock: createStock(scene, mats, root, motors, stage), queue: [], wait: 0, toBoat: true };
  }

  /** Mostra a peça arrumada em casa, ou já fora dela. */
  function shelve(one, home) {
    const { load } = one;
    one.away = !home;
    one.busy = false;
    inside.stage.fix(load, inside.stage.land, one.home, one.turn);
    Object.assign(load, { by: [], placed: false, moving: false });
    if (one.kind === 'motor') {
      load.pose = load.was = turnsOf().upright;
      if (!one.active) return;
      if (home) one.load.put(one.home);
      else motors[one.of || 'arte'].outboard.node.setEnabled(false);
    } else show(one, home);
  }
  /** hung: pendurada na parede; senão, como vai nas mãos. */
  function show(one, home) {
    one.load.node.setEnabled(one.active && home && !one.hung);
    one.hung?.setEnabled(one.active && home);
  }
  function hold(one) {
    one.load.node?.setEnabled(true);
    one.hung?.setEnabled(false);
  }

  /** Para os barcos: entram de mãos vazias, pegam-lhe e saem com ela. */
  function* take(team, one) {
    const { stage } = inside;
    const { load, home } = one;
    const inward = [...LANES.in, ...[...one.via].reverse()].map(on);
    const outward = [...one.via, ...LANES.out].map(on);
    if (one.kind === 'motor') {
      const z = home.z - CORNER.z;
      yield* together(...team.map((man, i) => stage.walk(man, [...inward, on(i ? [11.1, z + 0.3] : [9.1, z + 0.5])])));
      stage.grab(team, load);
      yield* during(0.4);
      yield* stage.tilt(load, 1.6, stage.land, [CORNER.x + 9.9, FLOOR + 0.72, home.z], 'level', -PI / 2);
    } else if (one.stand) {
      const [man] = team;
      const stand = on(one.stand);
      yield* stage.walk(man, [...inward, stand]);
      hold(one);
      stage.grab([man], load);
      yield* during(0.3);
      const way = Math.atan2(home.x - stand.x, home.z - stand.z);
      const reach = one.kind === 'hose' ? 0.64 : 0.34;
      yield* stage.shift(load, 0.7, stage.land, v3(stand.x + reach * Math.sin(way), FLOOR + GOODS[one.kind].carry, stand.z + reach * Math.cos(way)), way);
    } else yield* together(...team.map((man, i) => (function* go() {
      yield* during(i * 0.35);
      yield* stage.walk(man, inward);
    })()));
    yield* stage.carry(team, load, outward);
    one.away = true;
    stage.release(team, load);
    load.node?.setEnabled(false);
    if (one.kind === 'motor') motors[one.of || 'arte'].outboard.node.setEnabled(false);
    yield* together(...team.map((man) => stage.walk(man, [on(AROUND)])));
  }

  /** De volta a casa: trazem-na e arrumam-na no lugar. */
  function* store(team, one) {
    const { stage } = inside;
    const { load, home } = one;
    const from = on(AROUND);
    const inward = [...LANES.in, ...[...one.via].reverse()].map(on);
    const outward = [...one.via, ...LANES.out].map(on);
    stage.fix(load, stage.land, v3(from.x, groundAt(from.x, from.z) + (one.kind === 'motor' ? 0.42 : 0), from.z), PI);
    if (one.kind === 'motor') load.pose = load.was = turnsOf().level;
    hold(one);
    const end = one.kind === 'motor' ? [on([9.9, home.z - CORNER.z])] : one.stand ? [on(one.stand)] : [{ x: home.x, z: home.z }];
    yield* stage.carry(team, load, [...inward, ...end]);
    if (one.kind === 'motor') yield* stage.tilt(load, 1.8, stage.land, home.asArray(), 'upright', PI / 2);
    else yield* stage.shift(load, 0.8, stage.land, home, one.kind === 'drum' ? load.turn : one.turn);
    stage.release(team, load);
    show(one, true);
    one.away = false;
    yield* together(...team.map((man) => stage.walk(man, [...outward, on(AROUND)])));
  }

  /** O que se segue para este par: uma coisa pesada para os dois, ou uma leve para cada um. */
  function send(team) {
    const { queue, stage, toBoat } = inside;
    const job = toBoat ? take : store;
    const one = queue.shift();
    const light = GOODS[one.kind].men === 1;
    const other = light ? queue.findIndex((next) => GOODS[next.kind].men === 1) : -1;
    const two = other >= 0 ? queue.splice(other, 1)[0] : null;
    team.busy = true;
    for (const man of team.men) if (!man.shown) stage.set(man, stage.land, [on(AROUND).x, on(AROUND).z]);
    stage.run((function* go() {
      if (!light) yield* job(team.men, one);
      else yield* together(...[one, two].filter(Boolean).map((next, i) => (function* alone() {
        yield* during(i * 0.9);
        yield* job([team.men[i]], next);
      })()));
      team.busy = false;
    })());
  }

  return {
    spot: LOBA_SPOT,
    /** toBoat: o material está em casa e vai para os barcos; senão, está nos barcos e vem para casa. moving(peça): é uma das que se levam agora; has(peça): esta rapa tem-na; home(peça): das outras, está em casa. */
    open(toBoat, { moving, has, home }) {
      if (!inside) furnish();
      const { root, stage, teams, stock } = inside;
      root.setEnabled(true);
      Object.assign(inside, { toBoat, queue: [], wait: 0 });
      stage.clear();
      for (const man of stage.men) stage.hide(man);
      for (const team of teams) team.busy = false;
      for (const one of stock) {
        one.active = has(one);
        one.moves = one.active && moving(one);
        shelve(one, one.moves ? toBoat : home(one));
      }
    },
    close() { inside?.root.setEnabled(false); },
    /** Manda os homens tratar deste material. */
    move(id) { inside.queue.push(...inside.stock.filter((one) => one.moves && one.id === id)); },
    /** Passa à frente: está tudo no destino. */
    skip() {
      const { stage, stock, teams, toBoat } = inside;
      stage.clear();
      inside.queue = [];
      for (const team of teams) team.busy = false;
      for (const man of stage.men) stage.hide(man);
      for (const one of stock) if (one.moves) shelve(one, !toBoat);
    },
    /** Quantas cargas deste material já estão no destino: [feitas, todas]. */
    progress(id) {
      const mine = inside.stock.filter((one) => one.moves && one.id === id);
      return [mine.filter((one) => one.away === inside.toBoat).length, mine.length];
    },
    /** Sítio de cada material, para se lhe tocar. */
    places: () => inside.stock.filter((one) => one.moves).map(({ id, home }) => ({ id, at: home.add(v3(0, 0.35, 0)) })),
    view(portrait) {
      const [eye, aim] = portrait ? [spot(-6.6, 4.2, 1.6), spot(9, 1.1, 3.8)] : [spot(-4.5, 3.6, 0.4), spot(9, 0.9, 4.6)];
      return { eye: eye.asArray(), aim: aim.asArray() };
    },
    update(dt) {
      if (!inside?.root.isEnabled()) return;
      const { stage, teams, stock, queue, toBoat } = inside;
      inside.wait -= dt;
      const free = teams.find((team) => !team.busy);
      if (free && queue.length && inside.wait <= 0) {
        send(free);
        inside.wait = GAP; // saem uns a seguir aos outros
      }
      stage.update(dt);
      if (toBoat) for (const one of stock) if (one.load.moving && one.load.at.x < CORNER.x + GONE) one.away = true;
      stage.draw();
      inside.crowd.sync(0, inside.parts);
    },
  };
}
