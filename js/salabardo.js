// Gente de pé no dourado: dois homens no salabardo, a passar o peixe da cova para o monte, e um com a pá a espalhá-lo.
// Medidas do dourado: +x é estibordo, o lado da cova.
import { HOLD_Y } from './arte.js';
import { createSwarm } from './catch.js';
import { createWorker } from './crew.js';
import { DUMP } from './pile.js';

export const DUMP_AT = 0.74;   // parte da volta em que o peixe cai no monte
const POLE = 2.9;              // m do cabo do salabardo
export const HOOP = 0.32;             // m, raio do arco
// Em viagem vão sentados, dois no banco do meio e um no da proa, com o salabardo deitado em cima dos bancos.
const SEATS = [[-0.4, 1.15, -0.5], [0.22, 1.15, -0.5], [-0.15, 1.2, 1.1]];
const LAID = [-0.84, 1.26, 1.65];
const RAIL = { x: 1.36, y: 1.27 }; // o cabo corre por cima da borda
const MEN = { x: 0.27, z: [DUMP.z - 0.4, DUMP.z + 0.4] };
const DEEP = [0.2, 0.5];       // m: quanto se enterram no peixe e até onde sobem com ele
const FISH = 14;
const SHAFT = 1.45;            // m do cabo da pá

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const smooth = (t) => t * t * (3 - 2 * t);
const between = (k, from, to) => smooth(clamp01((k - from) / (to - from)));

function plain(scene, name, hex) {
  const material = new BABYLON.StandardMaterial(`tool-${name}`, scene);
  material.diffuseColor = BABYLON.Color3.FromHexString(hex);
  material.specularColor = BABYLON.Color3.Black();
  return material;
}

/** Vara direita, posta entre dois pontos com aim. */
function createStick(scene, parent, material, length, diameter) {
  const mesh = BABYLON.MeshBuilder.CreateCylinder('stick', { height: length, diameter, tessellation: 8 }, scene);
  mesh.material = material;
  mesh.parent = parent;
  mesh.isPickable = false;
  mesh.rotationQuaternion = new BABYLON.Quaternion();
  return {
    mesh,
    aim(from, along) {
      mesh.position.copyFrom(from.add(along.scale(length / 2)));
      BABYLON.Quaternion.FromUnitVectorsToRef(BABYLON.Vector3.UpReadOnly, along, mesh.rotationQuaternion);
    },
  };
}

/** Salabardo: arco, saco de malha e cabo comprido de madeira. */
export function createScoop(scene, parent, wood) {
  const node = new BABYLON.TransformNode('scoop', scene);
  node.parent = parent;
  const hoop = BABYLON.MeshBuilder.CreateTorus('scoop-hoop', { diameter: HOOP * 2, thickness: 0.05, tessellation: 20 }, scene);
  hoop.material = plain(scene, 'iron', '#7d868c');
  const bag = BABYLON.MeshBuilder.CreateSphere('scoop-bag', { diameter: HOOP * 1.95, segments: 7, slice: 0.5 }, scene);
  bag.rotation.x = Math.PI;
  bag.scaling.y = 1.3;
  bag.material = plain(scene, 'net', '#1d2226');
  bag.material.wireframe = true;
  const fish = createSwarm(scene, 'scoop-fish', FISH);
  for (let i = 0; i < FISH; i++) {
    const [angle, away] = [i * 2.4, 0.03 * Math.sqrt(i)];
    fish.put(i, Math.cos(angle) * away, -0.27 + 0.022 * i, Math.sin(angle) * away, i * 1.9, 0.25 * Math.sin(i * 3), i * 0.7);
  }
  fish.flush();
  for (const mesh of [hoop, bag, fish.mesh]) {
    mesh.parent = node;
    mesh.isPickable = false;
  }
  return { node, fish, pole: createStick(scene, parent, wood, POLE, 0.055), meshes: [hoop, bag] };
}

/** size: tamanho das pessoas face ao barco. pile: o monte, para saberem onde pisam. floor: numa cuba, o piso, e sem o homem da pá; null: o dourado. */
export function createUnloaders(scene, parent, size, pile, floor = null) {
  const wood = plain(scene, 'wood', '#a5814f');
  const scoop = createScoop(scene, parent, wood);
  const shaft = createStick(scene, parent, wood, SHAFT, 0.045);
  const blade = BABYLON.MeshBuilder.CreateBox('shovel-blade', { width: 0.27, height: 0.34, depth: 0.025 }, scene);
  blade.material = plain(scene, 'blade', '#6d767c');
  blade.parent = parent;
  blade.isPickable = false;
  blade.rotationQuaternion = new BABYLON.Quaternion();

  const [aft, fore] = ['orange', 'bibBlue'].map((outfit) => createWorker(scene, parent, outfit, { turn: Math.PI / 2, size }));
  const digger = createWorker(scene, parent, 'blue', { turn: 0, size });
  const everything = [
    ...aft.meshes, ...fore.meshes, ...scoop.meshes, scoop.pole.mesh,
  ];
  const shovel = [...digger.meshes, shaft.mesh, blade];
  if (floor === null) everything.push(...shovel);
  else for (const mesh of shovel) mesh.setEnabled(false);
  let time = 0;
  let up = 0;       // 0: sentados, em viagem; 1: de pé, no trabalho
  let out = 0;      // 0: salabardo metido dentro; 1: pronto a trabalhar
  let dig = 0;      // golpe da pá
  let busy = 0;     // quanto o homem da pá está a trabalhar
  let place = -1.4; // z do homem da pá

  /** De pé neste sítio ou, em viagem, sentado no seu lugar. Devolve true se está de pé. */
  function settle(man, i, x, y, z) {
    const standing = up > 0.5;
    const [sx, sy, sz] = SEATS[i];
    const k = smooth(up);
    if (standing) {
      man.sit(false);
      man.face(i === 2 ? 0 : Math.PI / 2);
      man.stand(x + (sx - x) * (1 - k), y, z + (sz - z) * (1 - k));
    } else man.rest(sx + (x - sx) * k, sy, sz + (z - sz) * k, Math.PI);
    return standing;
  }

  /** Pés em cima do fundo ou metidos no peixe. */
  const footing = (x, z) => floor ?? Math.max(HOLD_Y, Math.min(DEEP[1], pile.topAt(x, z) - DEEP[0]));

  /** Onde está o arco e para onde sai o cabo. */
  function carry(k, cova) {
    const stowed = v3(1.05, 1.44, DUMP.z);
    const ready = v3(1.95, 1.2, DUMP.z);
    const over = v3(DUMP.x + 0.06, Math.max(1.42, pile.topAt(DUMP.x, DUMP.z) + 0.75), DUMP.z);
    let at = BABYLON.Vector3.Lerp(stowed, ready, smooth(out));
    if (k > 0) {
      const low = v3(cova.x, cova.y - 0.2, DUMP.z * 0.5 + cova.z * 0.5);
      const drag = low.add(v3(-0.35, 0, 0.1)); // arrasta pela cova, a encher
      const up = v3(1.75, 1.66, DUMP.z);
      at = BABYLON.Vector3.Lerp(ready, low, between(k, 0, 0.14));
      at = BABYLON.Vector3.Lerp(at, drag, between(k, 0.14, 0.26));
      at = BABYLON.Vector3.Lerp(at, up, between(k, 0.26, 0.52));
      at = BABYLON.Vector3.Lerp(at, over, between(k, 0.52, 0.64));
      at = BABYLON.Vector3.Lerp(at, ready, between(k, 0.86, 1));
    }
    // Do lado de fora o cabo apoia-se na borda; dentro, sobe por trás dos homens.
    const inside = clamp01((1.75 - at.x) / 0.7);
    const leaning = v3(RAIL.x, RAIL.y, DUMP.z).subtract(at);
    if (at.x < RAIL.x + 0.2) leaning.set(-1, 0.1, 0);
    const along = BABYLON.Vector3.Lerp(leaning.normalize(), v3(-0.86, k > 0 ? 0.5 : 0.02, 0).normalize(), smooth(inside)).normalize();
    if (up < 1) {
      at = BABYLON.Vector3.Lerp(v3(...LAID), at, smooth(up));
      along.copyFrom(BABYLON.Vector3.Lerp(v3(0, -0.01, -1), along, smooth(up)).normalize());
    }
    return { at, along };
  }

  function drawScoop(k, cova) {
    const { at, along } = carry(k, cova);
    const tip = between(k, 0.66, 0.74) * (1 - between(k, 0.82, 0.92));
    scoop.node.position.copyFrom(at);
    scoop.node.rotation.set(-tip * 2.3, 0, 0);
    scoop.pole.aim(at.add(along.scale(HOOP * 0.9)), along);
    scoop.fish.show(k > 0.2 && k < DUMP_AT ? FISH : 0);

    // A levantar puxam os dois pelo cabo. No despejo o da proa larga-o e vira o arco.
    // Cada um agarra o troço do cabo que lhe passa mais perto do peito, as mãos de um entre as do outro.
    const grip = (z, away) => {
      const chest = v3(MEN.x + 0.32, footing(MEN.x, z) + 1.2 * size, z);
      const near = BABYLON.Vector3.Dot(chest.subtract(at), along) + away;
      return at.add(along.scale(Math.max(HOOP + 0.06, Math.min(HOOP + POLE - 0.1, near))));
    };
    const effort = between(k, 0.24, 0.32) * (1 - between(k, 0.5, 0.6));
    const heave = effort * (0.03 * Math.sin(time * 9));
    const lean = 0.12 - 0.3 * effort + heave;
    const working = [aft, fore].map((man, i) => settle(man, i, MEN.x, footing(MEN.x, MEN.z[i]), MEN.z[i]));
    if (!working[0]) return;
    aft.reach(grip(MEN.z[0], 0.02), grip(MEN.z[0], 0.3), lean);
    const turning = between(k, 0.58, 0.65) * (1 - between(k, 0.88, 0.96));
    const rim = (side) => at.add(v3(0.55 * HOOP * side, Math.sin(tip * 2.3) * HOOP * 0.8, Math.cos(tip * 2.3) * HOOP * 0.8));
    fore.reach(BABYLON.Vector3.Lerp(grip(MEN.z[1], 0.16), rim(-1), turning), BABYLON.Vector3.Lerp(grip(MEN.z[1], -0.12), rim(1), turning), lean);
  }

  /** A pá entra no cocuruto, puxa para a popa e volta. Parada, fica apoiada no fundo. */
  function drawShovel(dt, k) {
    const wanted = pile.bump > 0.02 && !(k > 0.55 && k < 0.8) ? 1 : 0;
    busy += (wanted - busy) * (1 - Math.exp(-5 * dt));
    if (wanted || dig % 1 > 0.05) dig += dt / 1.15;
    if (wanted) pile.spread(dt);
    // Trabalha da popa do banco para a proa, e recua à medida que o monte cresce.
    place += (Math.max(-2.35, Math.min(-1.25, pile.aft - 0.35)) - place) * (1 - Math.exp(-dt));
    const [x, z] = [-0.3, place];
    const foot = footing(x, z);
    const working = settle(digger, 2, x, foot, z);
    const swing = dig % 1;
    const push = between(swing, 0, 0.35) - between(swing, 0.45, 0.8); // vai à frente e puxa
    const lift = between(swing, 0.72, 0.84) * (1 - between(swing, 0.86, 1));
    const reachZ = z + 0.72 + 0.42 * push;
    const digging = v3(x + 0.12, Math.max(HOLD_Y + 0.1, pile.topAt(x, reachZ) + 0.04) + 0.2 * lift, reachZ);
    const resting = v3(x + 0.38, foot + 0.18, z + 0.3);
    const tipAt = BABYLON.Vector3.Lerp(resting, digging, busy);
    const along = BABYLON.Vector3.Lerp(v3(0, 1, -0.05), v3(0.08, 0.78, -0.62 - 0.12 * push).normalize(), busy).normalize();
    shaft.aim(tipAt, along);
    blade.position.copyFrom(tipAt.subtract(along.scale(0.1)));
    BABYLON.Quaternion.FromUnitVectorsToRef(BABYLON.Vector3.UpReadOnly, along, blade.rotationQuaternion);
    if (working) digger.reach(tipAt.add(along.scale(1.32)), tipAt.add(along.scale(0.86)), 0.1 + 0.2 * busy);
  }

  return {
    show(on) {
      if (everything[0].isEnabled(false) === on) return;
      for (const mesh of everything) mesh.setEnabled(on);
      if (!on) scoop.fish.show(0);
    },
    /** k: volta do salabardo, de 0 a 1; cova: o meio dela, nas medidas do barco; ready: encostado à arte. */
    update(dt, k, cova, ready) {
      time += dt;
      const wanted = ready || cova || pile.bump > 0.02 ? 1 : 0;
      up = Math.max(0, Math.min(1, up + (wanted ? 1 : -1) * dt * 1.2));
      out += ((ready ? 1 : 0) - out) * (1 - Math.exp(-1.5 * dt));
      drawScoop(cova ? k : 0, cova);
      if (floor === null) drawShovel(dt, k);
    },
  };
}
