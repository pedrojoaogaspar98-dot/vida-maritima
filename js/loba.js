// A lobá: a casa arrendada na praia onde se guarda o material da empresa, com um quintal onde cabe uma rede grande.
// A casa e os muros estão sempre lá; o material e os homens só se fazem na primeira vez que se lá entra.
import { boatMaterials, createWorkshop } from './arte.js';
import { createWorker } from './crew.js';
import { buildGenerator } from './cuba.js';
import { buildLampCrate } from './lamps.js';
import { LOBA } from './motor.js';
import { fuseParts } from './puppets.js';

const CORNER = { x: 76, z: -228 }; // canto da entrada; x para terra e z para norte
export const FLOOR = 1.84;
const HOUSE = { from: 7, to: 13, south: 0, north: 8, high: 3 };
const YARD = { west: 0, east: 13, south: -12, north: 8 };
const GATE = { south: 0.6, north: 7 }; // abertura para a praia
const TEAMS = 4;       // de dois homens
const PACE = 3.2;      // m/s
const APART = 0.68;    // m, de cada homem ao meio do par
const HANDLING = 0.5;  // s a pegar ou a pousar
const OUTSIDE = [-3, 11.5]; // para onde vão os barcos, já fora da vista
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
    screen: plain('screen', '#17406e'),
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

/** Cada carga é o que dois homens, ou um só (hands 'alone'), levam de uma vez: como está arrumada e como vai nas mãos. */
function createStock(scene, mats, parent, motor) {
  const boat = boatMaterials(scene);
  const loads = [];
  /** rest: arrumada em casa. single: levada entre os dois; pair: uma peça igual para cada um. */
  const add = (id, stand, rest, carried, hands) => {
    const nodes = carried.map((node) => {
      node.setEnabled(false);
      return node;
    });
    loads.push({ id, stand, rest, nodes, hands, away: false });
  };

  // Cavalete do motor da arte. O do dourado nunca sai de lá.
  assemble(scene, parent, (shop) => {
    const top = 1.44;
    for (const z of [0.95, 3.05]) {
      for (const dx of [-0.35, 0.35]) shop.box(mats.wood, [0.09, 1.55, 0.09], spot(11.7 + dx, top / 2, z).asArray(), [0, 0, dx * 0.5]);
    }
    shop.box(mats.wood, [0.1, 0.24, 2.4], spot(11.7, top + 0.02, 2).asArray());
  });
  // Há um só motor (motor.js): aqui só se diz onde ele fica, no cavalete, nas mãos dos homens ou à beira, à espera.
  const rack = new BABYLON.TransformNode('motor-rack', scene);
  const hands = new BABYLON.TransformNode('motor-carried', scene);
  rack.parent = hands.parent = parent;
  const turned = (x, y, z) => BABYLON.Quaternion.FromEulerAngles(x, y, z);
  // Deitado: a tampa de um lado, a coluna do outro.
  const PLACES = {
    rack: [rack, spot(11.3, 1.42, 2), turned(0, PI / 2, 0)],
    hands: [hands, v3(0, 0.76, 0.2), turned(PI / 2, 0, PI)],
    beach: [parent, spot(OUTSIDE[0], 0.1, OUTSIDE[1]), turned(PI / 2, 0, PI)],
  };
  add('motors', [9.9, 2], rack, [hands], 'between');
  loads.at(-1).hold = (where) => motor.lay(LOBA, ...PLACES[where]);

  const drum = (shop, [x, y, z]) => {
    shop.cylinder(boat.blue, [0.36, 0.38, 0.6], [x, y + 0.3, z], [0, 0, 0], 16);
    for (const up of [0.2, 0.42]) shop.ring(boat.blue, 0.37, 0.035, [x, y + up, z], [0, 0, 0], 16);
    shop.cylinder(boat.white, [0.09, 0.09, 0.06], [x - 0.1, y + 0.62, z], [0, 0, 0], 10);
    shop.tube(boat.rubber, [v3(x, y + 0.6, z - 0.1), v3(x, y + 0.7, z - 0.06), v3(x, y + 0.7, z + 0.06), v3(x, y + 0.6, z + 0.1)], 0.014, 6);
  };
  for (let i = 0; i < 3; i++) {
    const z = 3.85 + i * 0.86;
    const rest = assemble(scene, parent, (shop) => {
      for (const dx of [0, 0.42]) for (const dz of [0, 0.42]) drum(shop, spot(11.6 + dx, 0.02, z + dz).asArray());
    });
    add('drums', [10.6, z + 0.2], rest, [0, 1].map(() => assemble(scene, parent, (shop) => {
      for (const side of [-1, 1]) drum(shop, [side * 0.38, 0.11, 0.02]);
    })), 'sides');
  }

  // Coletes: um por homem, nos dois barcos.
  const vest = (shop, [x, y, z], flat) => {
    if (flat) {
      shop.rounded(mats.vest, [0.5, 0.09, 0.42], [x, y, z], 0.5);
      shop.box(mats.strap, [0.51, 0.03, 0.05], [x, y + 0.035, z]);
      return;
    }
    for (const side of [-1, 1]) shop.rounded(mats.vest, [0.1, 0.52, 0.17], [x, y, z + side * 0.095], 0.5);
    shop.box(mats.strap, [0.115, 0.045, 0.37], [x, y - 0.08, z]);
  };
  const vests = assemble(scene, parent, (shop) => {
    for (let i = 0; i < 20; i++) vest(shop, spot(12.8, 1.35 + 0.62 * (i % 2), 3.7 + 0.42 * Math.floor(i / 2)).asArray());
  });
  add('vests', [10.5, 6.3], vests, [0, 1].map(() => assemble(scene, parent, (shop) => {
    for (let i = 0; i < 6; i++) vest(shop, [0.02 * Math.sin(i * 2), 0.98 + i * 0.085, 0.42], true);
  })), 'arms');

  // Um gerador para cada cuba e, a caixa das luzes dela.
  const generator = () => assemble(scene, parent, (shop) => {
    buildGenerator(shop, boat);
    for (let i = 0; i < 4; i++) shop.ring(boat.rubber, 0.3 - i * 0.02, 0.022, [0.29 + i * 0.012, 0.42, 0.05], [0, 0, PI / 2], 16);
  });
  const lights = () => assemble(scene, parent, (shop) => buildLampCrate(shop, boat));
  for (const [x, make] of [[8.3, generator], [9.05, lights], [9.8, generator], [10.55, lights]]) {
    const parked = make();
    parked.position.copyFrom(spot(x, 0.03, 7.25));
    parked.rotation.y = make === lights ? PI / 2 : -0.2;
    const lifted = new BABYLON.TransformNode('generator-carried', scene);
    lifted.parent = parent;
    const inner = make();
    inner.parent = lifted;
    inner.position.y = 0.2;
    add('generator', [x - 0.5, 6.1], parked, [lifted], 'between');
  }

  // Bancada com a sonda.
  assemble(scene, parent, (shop) => {
    shop.box(mats.wood, [1.9, 0.07, 0.6], spot(9.8, 0.92, 0.5).asArray());
    for (const dx of [-0.85, 0.85]) shop.box(mats.wood, [0.08, 0.95, 0.5], spot(9.8 + dx, 0.45, 0.5).asArray());
  });
  const sonar = (shop, [x, y, z], turn) => {
    shop.box(boat.rubber, [0.42, 0.3, 0.14], [x, y + 0.19, z], [0, turn, 0]);
    shop.box(mats.screen, [0.34, 0.22, 0.145], [x + Math.sin(turn) * 0.003, y + 0.2, z + Math.cos(turn) * 0.003], [0, turn, 0]);
    shop.box(boat.metal, [0.3, 0.04, 0.16], [x, y + 0.02, z], [0, turn, 0]);
  };
  const cable = (shop, [x, y, z]) => {
    for (let i = 0; i < 4; i++) shop.ring(boat.rubber, 0.34 - i * 0.015, 0.025, [x, y + 0.03 + i * 0.025, z], [0, 0, 0], 18);
    shop.rounded(boat.metal, [0.12, 0.08, 0.2], [x + 0.05, y + 0.14, z], 0.6);
  };
  const instruments = assemble(scene, parent, (shop) => {
    sonar(shop, spot(9.35, 0.95, 0.55).asArray(), -PI / 2 + 0.5);
    cable(shop, spot(10.2, 0.95, 0.5).asArray());
  });
  // Um homem só: o aparelho numa mão, pela pega, e o cabo na outra.
  add('sonar', [9.4, 1.55], instruments, [assemble(scene, parent, (shop) => {
    sonar(shop, [0.34, 0.45, 0.02], PI / 2);
    shop.tube(boat.rubber, [v3(0.34, 0.77, -0.09), v3(0.34, 0.85, -0.06), v3(0.34, 0.85, 0.1), v3(0.34, 0.77, 0.13)], 0.012, 6);
    for (let i = 0; i < 4; i++) shop.ring(boat.rubber, 0.32 - i * 0.015, 0.022, [-0.31 - i * 0.02, 0.7, 0.02], [0, 0, PI / 2], 18);
  })], 'alone');

  // As mangueiras dos dois motores, pequenas: penduradas na parede do lado, e cada uma leva-se numa mão.
  const HOSE_SIZE = 0.32;
  const hoses = assemble(scene, parent, (shop) => {
    for (const x of [8.7, 9.2]) {
      const { x: at, y, z } = spot(x, 1.62, 7.82);
      for (let i = 0; i < 3; i++) shop.ring(boat.hose, HOSE_SIZE - i * 0.02, 0.022, [at, y, z - 0.024 * i], [PI / 2, 0, 0], 20);
    }
  });
  add('hoses', [8.9, 6.6], hoses, [assemble(scene, parent, (shop) => {
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) shop.ring(boat.hose, HOSE_SIZE - i * 0.02, 0.022, [side * (0.31 + i * 0.024), 0.7, 0.02], [0, 0, PI / 2], 20);
  })], 'alone');
  return loads;
}

/* ---------- Gente ---------- */

const OUTFITS = ['orange', 'blue', 'bibBlue', 'bibOrange'];
const HATS = ['#e9e3d2', '#2f8f4a', '#22242a', '#d9a322', '#b3261e', '#3f7fc0', '#e9e3d2', '#22242a'];

/** Pares que levam o material de um lado para o outro. O que é pequeno leva-o um só. */
function createCarriers(scene, parent, groundAt) {
  const men = Array.from({ length: TEAMS * 2 }, (_, i) => createWorker(scene, parent, OUTFITS[(i * 3 + (i >> 2)) % 4], { walks: true, wear: { simple: true, hat: HATS[i] } }));
  const crowd = fuseParts(scene, 'loba-carriers', men.flatMap((man) => man.meshes), parent);
  const each = men[0].meshes.length;
  const teams = Array.from({ length: TEAMS }, (_, i) => ({ men: [men[i * 2], men[i * 2 + 1]], index: i, job: null }));
  const groundOf = (p) => (p.x < CORNER.x + HOUSE.from - 0.8 ? groundAt(p.x, p.z) : FLOOR);

  function hide(team) {
    for (const man of team.men) man.holder.scaling.setAll(0);
    crowd.sync(team.index * 2 * each, (team.index * 2 + 2) * each);
  }

  /** Põe um homem a esta distância no caminho. way: 1 para dentro, -1 para fora. */
  function place(man, path, metres, way, hands, walked) {
    const s = Math.max(0, Math.min(path.length, metres));
    const [here, ahead] = [path.at(s), path.at(Math.min(path.length, s + 0.4))];
    const behind = path.at(Math.max(0, s - 0.4));
    const turn = Math.atan2((ahead.x - behind.x) * way, (ahead.z - behind.z) * way);
    const y = groundOf(here) + (walked === null ? 0 : 0.02 * Math.abs(Math.sin((walked / 0.56) * PI)));
    man.holder.scaling.setAll(1);
    man.face(turn);
    man.stand(here.x, y, here.z);
    man.walk(walked);
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const point = ([side, up, front]) => v3(here.x + side * cos + front * sin, y + up, here.z - side * sin + front * cos);
    const swing = walked === null ? 0 : 0.2 * Math.sin((walked / 1.12) * 2 * PI);
    const [left, right] = hands ?? [[-0.27, 0.86, swing], [0.27, 0.86, -swing]];
    man.reach(point(left), point(right), hands ? 0.05 : 0.02);
    return { x: here.x, y, z: here.z, turn };
  }
  return { teams, hide, place, sync: (team) => crowd.sync(team.index * 2 * each, (team.index * 2 + 2) * each) };
}

const HANDS = {
  between: [[[-0.2, 0.74, -0.14], [0.2, 0.74, -0.14]], [[-0.2, 0.74, 0.3], [0.2, 0.74, 0.3]]], // o da frente e o de trás
  sides: Array(2).fill([[-0.36, 0.83, 0.02], [0.36, 0.83, 0.02]]),
  alone: [[[-0.32, 0.86, 0.02], [0.33, 0.86, 0.02]], null],
  arms: Array(2).fill([[-0.2, 0.97, 0.38], [0.2, 0.97, 0.38]]),
};

/** Caminho da praia até ao pé do material, e quanto se andou nele. */
function createPath([x, z], lane) {
  const points = BABYLON.Curve3.CreateCatmullRomSpline([
    spot(...[OUTSIDE[0], 0, OUTSIDE[1]]), spot(-2.2, 0, 7.8), spot(-0.4, 0, 4.6 + lane), spot(3.5, 0, 3.6 + lane), spot(6.8, 0, 2.2 + z * 0.4), spot(x, 0, z),
  ], 10).getPoints();
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + BABYLON.Vector3.Distance(points[i - 1], points[i]));
  return {
    length: lengths.at(-1),
    at(s) {
      const i = Math.max(1, lengths.findIndex((l) => l >= s));
      const k = (s - lengths[i - 1]) / Math.max(1e-6, lengths[i] - lengths[i - 1]);
      return BABYLON.Vector3.Lerp(points[i - 1], points[i], Math.max(0, Math.min(1, k)));
    },
  };
}

/** motor: o da arte, que se guarda cá (motor.js). */
export function createLoba(scene, groundAt, motor) {
  const mats = createMaterials(scene);
  buildHouse(scene, mats);
  let inside = null; // material e homens

  function furnish() {
    const root = new BABYLON.TransformNode('loba-inside', scene);
    inside = { root, loads: createStock(scene, mats, root, motor), carriers: createCarriers(scene, root, groundAt), queue: [], wait: 0 };
    inside.carriers.teams.forEach(inside.carriers.hide);
    // Dentro de casa quase nada muda de sítio: não vale a pena calcular tudo a cada imagem.
    for (const { rest } of inside.loads) for (const mesh of rest.getChildMeshes()) mesh.freezeWorldMatrix();
  }

  /** Mostra a carga arrumada em casa ou não. */
  function shelve(load, home) {
    load.away = !home;
    load.rest.setEnabled(home);
    for (const node of load.nodes) node.setEnabled(false);
    load.hold?.(home ? 'rack' : 'beach');
  }

  function drive(team, dt) {
    const { carriers } = inside;
    const { job } = team;
    const { load, path, toBoat } = job;
    job.time += dt;
    const walk = path.length / PACE;
    const going = job.time < walk;                       // para dentro
    const leaving = job.time - walk - HANDLING;          // para fora
    const mid = going ? job.time * PACE : path.length - Math.max(0, leaving) * PACE;
    const way = leaving > 0 ? -1 : 1;
    const loaded = toBoat ? job.time > walk + HANDLING / 2 : job.time < walk + HANDLING / 2;
    if (loaded !== job.loaded) {
      job.loaded = loaded;
      load.rest.setEnabled(!loaded && (!toBoat || job.time < walk));
      for (const node of load.nodes) node.setEnabled(loaded);
      load.hold?.(loaded ? 'hands' : job.time < walk && !toBoat ? 'beach' : 'rack');
      if (!loaded && !toBoat) load.away = false;
    }
    const walked = going ? job.time * PACE : leaving > 0 ? leaving * PACE : null;
    const alone = load.hands === 'alone';
    if (alone) team.men[1].holder.scaling.setAll(0);
    const at = team.men.slice(0, alone ? 1 : 2).map((man, i) => carriers.place(man, path, mid - APART + way * (i ? -APART : APART), way, loaded ? HANDS[load.hands][i] : null, walked === null ? null : walked + i * 0.3));
    if (loaded && load.nodes.length === 1 && !alone) {
      const [front, back] = at;
      const [node] = load.nodes;
      node.position.set((front.x + back.x) / 2, (front.y + back.y) / 2 + 0.05, (front.z + back.z) / 2);
      node.rotation.y = Math.atan2(front.x - back.x, front.z - back.z);
    } else if (loaded) {
      load.nodes.forEach((node, i) => {
        node.position.set(at[i].x, at[i].y, at[i].z);
        node.rotation.y = at[i].turn;
      });
    }
    // Material para os barcos: conta como entregue quando passa o portão.
    if (toBoat && leaving > 0 && mid < path.length * 0.55) load.away = true;
    if (leaving * PACE > path.length) {
      for (const node of load.nodes) node.setEnabled(false);
      load.hold?.(toBoat ? 'beach' : 'rack');
      carriers.hide(team);
      team.job = null;
    } else carriers.sync(team);
  }

  return {
    spot: LOBA_SPOT,
    /** toBoat: o material está em casa e vai para os barcos; senão, está nos barcos e vem para casa. moving: o que se leva agora; home: o que, do resto, está em casa. */
    open(toBoat, moving, home) {
      if (!inside) furnish();
      inside.root.setEnabled(true);
      inside.queue = [];
      inside.wait = 0;
      for (const team of inside.carriers.teams) {
        team.job = null;
        inside.carriers.hide(team);
      }
      for (const load of inside.loads) shelve(load, moving.includes(load.id) ? toBoat : home.includes(load.id));
      inside.toBoat = toBoat;
    },
    close() { inside?.root.setEnabled(false); },
    /** Manda os homens tratar deste material. */
    move(id) { inside.queue.push(...inside.loads.filter((load) => load.id === id)); },
    /** Quantas cargas deste material já estão no destino: [feitas, todas]. */
    progress(id) {
      const loads = inside.loads.filter((load) => load.id === id);
      return [loads.filter((load) => load.away === inside.toBoat).length, loads.length];
    },
    /** Sítio de cada material, para se lhe tocar. */
    places: () => inside.loads.map(({ id, stand: [x, z] }) => ({ id, at: spot(x + 1.6, 1, z) })),
    view(portrait) {
      const [eye, aim] = portrait ? [spot(-6.6, 4.2, 1.6), spot(9, 1.1, 3.8)] : [spot(-4.5, 3.6, 0.4), spot(9, 0.9, 4.6)];
      return { eye: eye.asArray(), aim: aim.asArray() };
    },
    update(dt) {
      if (!inside?.root.isEnabled()) return;
      inside.wait -= dt;
      const free = inside.carriers.teams.find((team) => !team.job);
      if (free && inside.queue.length && inside.wait <= 0) {
        const load = inside.queue.shift();
        free.job = { load, toBoat: inside.toBoat, time: 0, loaded: null, path: createPath(load.stand, (free.index - 1.5) * 0.85) };
        inside.wait = 0.75; // saem uns a seguir aos outros
      }
      for (const team of inside.carriers.teams) if (team.job) drive(team, dt);
    },
  };
}
