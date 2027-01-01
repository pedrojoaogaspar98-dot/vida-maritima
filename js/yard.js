// A venda vista na praia: junta os homens da casa (hands.js), quem compra (clients.js) e as luzes da noite, e escolhe donde se vê cada fase.
// Quem manda no tempo é sale.js. Só se constrói na primeira venda.
import { boatMaterials, createWorkshop } from './arte.js';
import { CENTRE, createClients } from './clients.js';
import { createHands } from './hands.js';
import { glowMaterial } from './lamps.js';

// Luzes para vender de noite, em pés altos: m para terra e m para norte da popa, e m para norte a que se inclina a luz.
const LAMPS = [[5.6, 6.4, -2.2], [16.6, -9.6, 2.2]];
const LAMP = { height: 3.1, range: 22, glow: 2.6, power: 0.85, from: 0.55 }; // from: escuridão a que se acendem, já de noite
const TURN = 1.7; // 1/s: pressa da câmara a mudar de sítio
/** Donde se vê cada fase, a partir da popa do dourado: [m para terra, altura, m para norte]. De longe, com pouca abertura e quase à altura dos olhos: de cima e de perto, a gente em pé parecia inclinada. */
const VIEWS = {
  beach: { eye: [11, 3.6, -18], aim: [3.2, 0.8, -0.6], fov: 0.58 },
  ask: { eye: [2.8, 2.6, -18], aim: [9.6, 0.95, -4.2], fov: 0.5 },
  near: { eye: [5.4, 2.1, -13.4], aim: [11, 0.95, -4.6], fov: 0.52 },
  unload: { eye: [4.6, 4, -20], aim: [6.5, 0.6, -2], fov: 0.51 },
};
const FOV = 0.75; // na boia
const BUOY = { eye: [-9.5, 4.6, 5.5], aim: [-1.2, 0.7, -0.6] }; // vista da arte: m para estibordo, altura e m para a proa

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** As luzes da venda, só acesas com o escuro. lit: malhas que elas alumiam. */
function createYardLamps(scene, root, { stern }, groundAt, lit) {
  const mats = boatMaterials(scene);
  const bulb = mats.white.clone('lamp-yard');
  bulb.emissiveColor = BABYLON.Color3.Black();
  const shop = createWorkshop(scene);
  const heads = LAMPS.map(([dx, dz]) => {
    const [x, z] = [stern.x + dx, stern.z + dz];
    const y = groundAt(x, z);
    shop.cylinder(mats.metal, [0.05, 0.07, LAMP.height + 0.4], [x, y + LAMP.height / 2 - 0.2, z], [0, 0, 0], 8);
    shop.cylinder(mats.white, [0.08, 0.4, 0.16], [x, y + LAMP.height, z], [0, 0, 0], 14);
    shop.sphere(bulb, 0.2, [x, y + LAMP.height - 0.1, z], 8);
    return v3(x, y + LAMP.height - 0.15, z);
  });
  shop.finish(root);
  const shines = heads.map((at, i) => {
    const glow = BABYLON.MeshBuilder.CreatePlane('lamp-glow', { size: LAMP.glow }, scene);
    glow.material = glowMaterial(scene);
    glow.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    glow.position.copyFrom(at);
    glow.isPickable = false;
    glow.parent = root;
    const light = new BABYLON.PointLight('yard-light', at.add(v3(0, 0, LAMPS[i][2])), scene);
    light.diffuse = BABYLON.Color3.FromHexString('#ffdf9e');
    light.specular = BABYLON.Color3.Black();
    light.range = LAMP.range;
    light.includedOnlyMeshes = lit;
    return { glow, light };
  });
  let on = null;
  return {
    set(next) {
      if (next === on) return;
      on = next;
      bulb.emissiveColor = BABYLON.Color3.FromHexString(on ? '#fff2c4' : '#000000');
      for (const { glow, light } of shines) {
        glow.setEnabled(on);
        light.intensity = LAMP.power;
        light.setEnabled(on);
      }
    },
  };
}

/** stern: onde fica a popa do dourado, na beira. boat: o dourado, para as luzes da noite também o alumiarem. */
export function createYard(scene, { stern }, groundAt, boat) {
  const root = new BABYLON.TransformNode('yard', scene);
  const at = (dx, dz) => [stern.x + dx, groundAt(stern.x + dx, stern.z + dz), stern.z + dz];
  at.stern = stern;
  const clients = createClients(scene, root, at);
  const hands = createHands(scene, root, at);
  const centre = at(...CENTRE);
  const lamps = createYardLamps(scene, root, { stern }, groundAt, [...root.getChildMeshes(), ...boat.getChildMeshes(), ...scene.meshes.filter((mesh) => /^beach-/.test(mesh.material?.name ?? ''))]);
  let dark = 0;
  let arte = null;   // a arte, enquanto se está na boia
  let deals = [];
  let eye = null;    // onde está a câmara; null: ainda não se pôs
  let aim = null;
  let fov = FOV;
  let shot = 'beach';
  root.setEnabled(false);

  const spotOf = ([x, y, z]) => [stern.x + x, y, stern.z + z];

  return {
    /** carrier: { root, small, heap, knot, hold }, o barco com o peixe, o nó do poste e onde seguram o cabo; from: a arte, se está na boia, ou null; other: a cuba presa a ela; sale: ver market.js; carts: carros à espera. */
    begin({ carrier, from, other, sale, carts }) {
      root.setEnabled(true);
      lamps.set(dark > LAMP.from);
      [deals, eye, shot] = [sale.deals, null, 'beach'];
      clients.gather(sale.people, deals, carts);
      hands.begin(carrier, from, other);
    },
    /** k: 0 de dia, 1 de noite. */
    setNight(k) {
      dark = k;
      lamps.set(root.isEnabled() && dark > LAMP.from);
    },
    hide() {
      root.setEnabled(false);
      hands.hide();
      lamps.set(false);
      arte = null;
    },
    get crossing() { return hands.crossing; },
    /** Na boia, com t segundos. Devolve quantos homens já saíram da arte. */
    buoy(t, from) {
      arte = from;
      return hands.cross(t);
    },
    /** A praia, antes da descarga: ver ashore em hands.js. view: uma de VIEWS. */
    ashore(t, sample, view) {
      arte = null;
      shot = view;
      hands.ashore(t, sample, sample === null ? null : centre);
    },
    /** Reparte o trabalho; devolve { first, last, gone }: s do primeiro e do último despejo, e s a que a última banheira já vai à cabeça. */
    plan() {
      const { first, last, dumps } = hands.plan(deals, clients.drops(deals));
      return { first, last, gone: clients.schedule(deals, dumps) };
    },
    /** A descarga, com t segundos; left: parte do peixe ainda a bordo. */
    unload(t, left) {
      shot = 'unload';
      hands.unload(t, left);
      clients.work(t);
    },
    /** mood e speaking: ver clients.js. */
    update(dt, mood, speaking) {
      if (!root.isEnabled()) return;
      hands.update(dt);
      if (!arte) clients.update(dt, mood, speaking);
      const goal = arte ? null : VIEWS[shot];
      if (!goal) {
        const frame = arte.computeWorldMatrix(true);
        const see = ([x, y, z]) => {
          const p = BABYLON.Vector3.TransformCoordinates(v3(x, 0, z), frame);
          return [p.x, y, p.z];
        };
        [eye, aim, fov] = [see(BUOY.eye), see(BUOY.aim), FOV];
        return;
      }
      const k = eye ? 1 - Math.exp(-TURN * dt) : 1;
      const [to, look] = [spotOf(goal.eye), spotOf(goal.aim)];
      if (eye && Math.hypot(eye[0] - to[0], eye[2] - to[2]) > 60) eye = null; // vem da boia: corta-se
      fov = eye ? fov + (goal.fov - fov) * k : goal.fov;
      eye = eye ? eye.map((n, i) => n + (to[i] - n) * k) : to;
      aim = eye === to ? look : aim.map((n, i) => n + (look[i] - n) * k);
    },
    view: () => ({ eye: eye ?? spotOf(VIEWS.beach.eye), aim: aim ?? spotOf(VIEWS.beach.aim), fov }),
  };
}
