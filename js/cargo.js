// O material que vai e vem da lobá: o modelo de cada coisa, quantos homens a levam e por onde se agarra.
// O mesmo modelo serve na lobá, nas mãos dos homens e já no lugar, para nada mudar de forma nem saltar de sítio.
import { boatMaterials, createWorkshop } from './arte.js';
import { buildGenerator } from './cuba.js';
import { buildDeepLamp, buildLampCrate, buildLight } from './lamps.js';

export const STACK = 6; // coletes que um homem leva de uma vez, e em cada monte a bordo
const { PI } = Math;
const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/**
 * men: quantos a levam. half: meia-largura e meio-comprimento, em m. grip: altura a que se agarra, da base. carry: altura da base, a andar.
 * tons: o que pesa.
 */
export const GOODS = {
  drum: { men: 2, half: [0.19, 0.19], grip: 0.5, carry: 0.2, tons: 0.05 },
  generator: { men: 2, half: [0.25, 0.42], grip: 0.58, carry: 0.2, tons: 0.05 },
  crate: { men: 2, half: [0.28, 0.43], grip: 0.26, carry: 0.42, tons: 0.03 },
  motor: { men: 2, half: [0.24, 0.9], grip: 0, carry: 0.72, tons: 0.08 },
  vests: { men: 1, half: [0.25, 0.21], grip: 0.05, carry: 0.84, tons: 0.005 },
  sonar: { men: 1, half: [0.22, 0.09], grip: 0.12, carry: 0.86, tons: 0.005 },
  hose: { men: 1, half: [0.3, 0.3], grip: 0.04, carry: 0.84, tons: 0.003 },
  can: { men: 1, half: [0.12, 0.16], grip: 0.08, carry: 0.8, tons: 0.02 },
  deep: { men: 1, half: [0.2, 0.14], grip: 0.14, carry: 0.8, tons: 0.01 },
  lamp: { men: 1, half: [0.05, 0.05], grip: 0.1, carry: 0.9, tons: 0.001 },
  box: { men: 2, half: [0.28, 0.43], grip: 0.26, carry: 0.42, tons: 0.01 },
};

const extra = new WeakMap();
function materials(scene) {
  if (extra.has(scene)) return extra.get(scene);
  const plain = (name, hex) => {
    const m = new BABYLON.StandardMaterial(`cargo-${name}`, scene);
    m.diffuseColor = BABYLON.Color3.FromHexString(hex);
    m.specularColor = new BABYLON.Color3(0.03, 0.03, 0.03);
    return m;
  };
  const mats = { ...boatMaterials(scene), vest: plain('vest', '#f06a1d'), strap: plain('strap', '#e8e4d8'), screen: plain('screen', '#17406e') };
  extra.set(scene, mats);
  return mats;
}

/** Coletes deitados, uns em cima dos outros. */
function buildVests(shop, mats) {
  for (let i = 0; i < STACK; i++) {
    const [x, y] = [0.02 * Math.sin(i * 2), 0.045 + i * 0.085];
    shop.rounded(mats.vest, [0.5, 0.09, 0.42], [x, y, 0], 0.5);
    shop.box(mats.strap, [0.51, 0.03, 0.05], [x, y + 0.035, 0]);
  }
}

const MODELS = {
  /** Igual aos que estão na popa dos barcos (buildStern). */
  drum(shop, mats) {
    shop.cylinder(mats.blue, [0.36, 0.38, 0.6], [0, 0.3, 0], [0, 0, 0], 18);
    for (const y of [0.2, 0.42]) shop.ring(mats.blue, 0.37, 0.035, [0, y, 0]);
    shop.cylinder(mats.white, [0.09, 0.09, 0.06], [-0.08, 0.62, 0]);
  },
  generator: (shop, mats) => buildGenerator(shop, mats),
  crate: (shop, mats) => buildLampCrate(shop, mats),
  vests: buildVests,
  /** O aparelho, com o cabo enrolado por trás. */
  sonar(shop, mats) {
    shop.box(mats.rubber, [0.42, 0.3, 0.14], [0, 0.19, 0]);
    shop.box(mats.screen, [0.34, 0.22, 0.145], [0, 0.2, -0.004]);
    shop.box(mats.metal, [0.3, 0.04, 0.16], [0, 0.02, 0]);
    for (let i = 0; i < 3; i++) shop.ring(mats.rubber, 0.24 - i * 0.02, 0.022, [0, 0.16, 0.1 + i * 0.02], [PI / 2, 0, 0], 16);
  },
  hose(shop, mats) {
    for (let i = 0; i < 3; i++) shop.ring(mats.hose, 0.6 - i * 0.05, 0.03, [0, 0.02 + i * 0.022, 0], [0, 0, 0], 22);
  },
  can(shop, mats) {
    shop.rounded(mats.blue, [0.23, 0.13, 0.32], [0, 0.065, 0], 0.3);
    shop.cylinder(mats.white, [0.05, 0.05, 0.04], [0.06, 0.075, 0.175], [PI / 2, 0, 0], 10);
    shop.tube(mats.blue, [v3(-0.09, 0.075, 0.15), v3(-0.07, 0.075, 0.195), v3(0, 0.075, 0.195), v3(0.02, 0.075, 0.15)], 0.012, 6);
  },
  /** Deitada, como vai no piso da proa. */
  deep(shop, mats, scene) {
    const lying = new BABYLON.TransformNode('deep-lying', scene);
    lying.position.set(0.17, 0.14, 0);
    lying.rotation.z = PI / 2;
    const lamp = createWorkshop(scene);
    buildDeepLamp(lamp, mats, mats.white);
    shop.place(lamp, lying);
    lying.dispose();
  },
  lamp: (shop, mats) => buildLight(shop, mats, { x: 0, y: 0, z: 0, side: 1 }, mats.white),
  box: (shop, mats) => buildLampCrate(shop, mats, false),
};

const molds = new WeakMap();
/** Uma peça deste material, com a base em (0, 0, 0). As iguais partilham a mesma forma. */
export function createProp(scene, kind, parent = null) {
  if (!molds.has(scene)) molds.set(scene, {});
  const made = molds.get(scene);
  if (!made[kind]) {
    const mold = new BABYLON.TransformNode(`mold-${kind}`, scene);
    const shop = createWorkshop(scene);
    MODELS[kind](shop, materials(scene), scene);
    for (const mesh of shop.finish(mold)) {
      mesh.isVisible = false; // só as cópias se veem
      mesh.isPickable = false;
    }
    made[kind] = mold;
  }
  const node = new BABYLON.TransformNode(`cargo-${kind}`, scene);
  node.parent = parent;
  for (const mesh of made[kind].getChildMeshes()) {
    const copy = mesh.createInstance(`cargo-${kind}`);
    copy.parent = node;
    copy.position.copyFrom(mesh.position);
    copy.isPickable = false;
  }
  return node;
}

/** Peça que fica sempre no barco, no sítio dela: sem cópias, para pesar pouco. */
export function buildStock(scene, root, pieces) {
  const nodes = {};
  for (const [name, list] of Object.entries(pieces)) {
    const node = new BABYLON.TransformNode(`stock-${name}`, scene);
    node.parent = root;
    const whole = createWorkshop(scene);
    for (const { kind, at, turn = 0 } of list) {
      const spot = new BABYLON.TransformNode('stock-spot', scene);
      spot.position.set(...at);
      spot.rotation.y = turn;
      const part = createWorkshop(scene);
      MODELS[kind](part, materials(scene), scene);
      whole.place(part, spot);
      spot.dispose();
    }
    whole.finish(node);
    nodes[name] = node;
  }
  return nodes;
}

// Deitado de cara para baixo: a tampa para trás, a coluna para a frente e um pouco levantada, por cima do banco da cuba.
const TILT = 0.175;
const axes = (x, y, z) => BABYLON.Quaternion.RotationQuaternionFromAxis(v3(...x), v3(...y), v3(...z));
/** Como o motor vai virado. lying e level: deitado, a andar para +z; across: atravessado na popa, com a tampa a estibordo; astern: com a coluna para trás; upright: em pé, montado. */
let turns = null;
export const turnsOf = () => (turns ??= {
  lying: axes([-1, 0, 0], [0, -Math.sin(TILT), -Math.cos(TILT)], [0, -Math.cos(TILT), Math.sin(TILT)]),
  level: axes([-1, 0, 0], [0, 0, -1], [0, -1, 0]),
  across: axes([0, 0, -1], [1, 0, 0], [0, -1, 0]),
  astern: axes([1, 0, 0], [0, 0, 1], [0, -1, 0]),
  upright: BABYLON.Quaternion.Identity(),
});

/** Os cabos que amarram o motor, de borda a borda da cuba. xs: onde estão os motores; edge e rail: a borda. */
export function buildLashing(scene, root, { edge, rail }, xs) {
  const mats = materials(scene);
  const node = new BABYLON.TransformNode('motor-lashing', scene);
  node.parent = root;
  const shop = createWorkshop(scene);
  // Um por cima da tampa e outro por cima da coluna, com uma volta na borda.
  for (const [z, top, half] of [[-0.55, 0.99, 0.2], [0.25, 0.83, 0.07]]) {
    const over = xs.flatMap((x) => [v3(x - half, top - 0.05, z), v3(x - half * 0.5, top, z), v3(x + half * 0.5, top, z), v3(x + half, top - 0.05, z)]);
    const side = edge - 0.015;
    shop.tube(mats.rope, [v3(-side - 0.07, rail - 0.1, z), v3(-side - 0.06, rail + 0.01, z), v3(-side + 0.06, rail + 0.02, z), ...over, v3(side - 0.06, rail + 0.02, z), v3(side + 0.06, rail + 0.01, z), v3(side + 0.07, rail - 0.1, z)], 0.016, 6);
    for (const s of [-1, 1]) for (const dz of [-0.05, 0.05]) shop.tube(mats.rope, [v3(s * (side + 0.07), rail - 0.12, z + dz), v3(s * (side + 0.06), rail + 0.012, z + dz), v3(s * (side - 0.1), rail + 0.012, z + dz)], 0.016, 6);
  }
  shop.finish(node);
  node.setEnabled(false);
  return node;
}
