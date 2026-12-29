// O mastro da arte, na proa: dois tubos em escada, mais juntos em cima, com travessas, e no topo o pilo-pilo,
// a luzinha que pisca de noite. As medidas vêm das fotografias reais do utilizador.
import { glowMaterial } from './lamps.js';

const HALF = { foot: 0.17, top: 0.08 }; // meia distância entre os tubos
const TOP = 3.72;       // onde acabam os dois tubos
const TIP = 4.42;       // ponta da vara
const RUNGS = [0.2, 0.5]; // travessas da escada
const CROSS = 0.74;     // travessa comprida, com os dois cestos
const BLINK = [1.3, 0.35]; // s: de quanto em quanto tempo pisca, e quanto dura

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** z: onde fica o mastro; deck: altura do piso. Devolve onde se prendem os cabos: o da frente e os dois dos lados. */
export function buildMast(shop, mats, z, deck) {
  const foot = deck + 0.08;
  const leg = (side, k) => v3(side * (HALF.foot + (HALF.top - HALF.foot) * k), foot + (TOP - foot) * k, z);
  const bar = (k, half, radius) => {
    const { y } = leg(1, k);
    shop.tube(mats.mast, [v3(-half, y, z), v3(half, y, z)], radius);
    return y;
  };
  // Pregado em cima do piso por uma base; não o atravessa.
  shop.box(mats.trim, [0.52, 0.08, 0.3], [0, deck + 0.04, z]);
  for (const side of [-1, 1]) {
    shop.tube(mats.mast, [leg(side, 0), leg(side, 1)], 0.03, 12);
    shop.box(mats.metal, [0.12, 0.016, 0.14], [side * HALF.foot, foot + 0.008, z]);
    for (const dz of [-0.05, 0.05]) shop.cylinder(mats.motorTrim, [0.024, 0.024, 0.016], [side * (HALF.foot + 0.035), foot + 0.022, z + dz], [0, 0, 0], 6);
  }
  for (const k of RUNGS) bar(k, leg(1, k).x, 0.02);

  // Travessa comprida, com um cesto de arame em cada ponta.
  const cross = bar(CROSS, 0.3, 0.024);
  for (const side of [-1, 1]) {
    const x = side * 0.215;
    for (const [y, size] of [[0.02, 0.055], [0.1, 0.07], [0.19, 0.08]]) shop.ring(mats.metal, 2 * size, 0.009, [x, cross + y, z], [0, 0, 0], 12);
    for (let i = 0; i < 6; i++) {
      const [c, s] = [Math.cos((i * Math.PI) / 3), Math.sin((i * Math.PI) / 3)];
      shop.tube(mats.metal, [v3(x + 0.055 * c, cross + 0.02, z + 0.055 * s), v3(x + 0.08 * c, cross + 0.19, z + 0.08 * s)], 0.005, 5);
    }
  }

  // Em cima, a verga, amarrada aos tubos, e a vara fina do pilo-pilo.
  const yard = leg(1, 1).y;
  shop.tube(mats.mast, [v3(-0.46, yard + 0.02, z), v3(0.46, yard + 0.02, z)], 0.024);
  shop.tube(mats.rubber, [v3(-0.47, yard + 0.02, z), v3(-0.3, yard + 0.02, z)], 0.032);
  for (const side of [-1, 1]) for (const dx of [-0.02, 0.02]) shop.ring(mats.rope, 0.075, 0.016, [side * HALF.top + dx, yard + 0.02, z], [0, 0, Math.PI / 2], 12);
  shop.tube(mats.mast, [v3(0, yard - 0.1, z), v3(0, TIP, z)], 0.016);
  shop.tube(mats.rubber, [v3(0, TIP - 0.16, z), v3(0, TIP + 0.01, z)], 0.026);
  return { front: v3(0, yard - 0.02, z + 0.03), sides: [-1, 1].map((side) => leg(side, 0.97).add(v3(side * 0.03, 0, 0))) };
}

/** O pilo-pilo: corpo verde e a ponta de vidro, que pisca de noite. */
export function createPiloPilo(scene, shop, mats, parent, z) {
  const bulb = mats.white.clone('pilo-pilo');
  shop.cylinder(mats.green, [0.045, 0.05, 0.16], [0, TIP + 0.09, z], [0, 0, 0], 12);
  const lens = BABYLON.MeshBuilder.CreateSphere('pilo-pilo', { diameterX: 0.05, diameterY: 0.09, diameterZ: 0.05, segments: 8 }, scene);
  lens.material = bulb;
  lens.parent = parent;
  lens.position.set(0, TIP + 0.2, z);
  const glow = BABYLON.MeshBuilder.CreatePlane('pilo-pilo-glow', { size: 0.9 }, scene);
  glow.material = glowMaterial(scene);
  glow.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
  glow.isPickable = false;
  glow.parent = lens;
  glow.setEnabled(false);
  let time = 0;
  let lit = false;
  return {
    update(dt, night) {
      time = (time + dt) % BLINK[0];
      const on = night && time < BLINK[1];
      if (on === lit) return;
      lit = on;
      bulb.emissiveColor.set(on ? 1 : 0, on ? 0.95 : 0, on ? 0.75 : 0);
      glow.setEnabled(on);
    },
  };
}
