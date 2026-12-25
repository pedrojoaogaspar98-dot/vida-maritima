// Dourado: barco de transporte do peixe. Tem o casco da arte, um pouco menor e sem
// equipamento: só motor, combustível e areia. O interior fica livre para o peixe.
// Está encalhado na beira, amarrado a uma estaca. Só aparência, por enquanto.
import {
  HOLD_Y, MOTOR_MOUNT, boatMaterials, bowDeckY, buildBallast, buildBowFloor, buildHull, buildOutboard,
  buildStern, closestSection, createFuelHose, createWorkshop, crossPlank, paintHull, widthAt,
} from './arte.js';

const SCALE = 0.9;       // tamanho face à arte
const KEEL_Z = 3.6;      // ponto da quilha que assenta na areia
const KEEL_Y = -0.36;
const BOW_UP = 0.075;    // rad, proa levantada pela areia
const BOW_FLOOR_Z = 3.7; // o piso da proa vai daqui até ao pico: mais curto do que o da arte
const BENCH_Z = 0.1;     // banco atravessado, a meio do barco
const STAKE = 7;         // m, da ponta que assenta até à estaca

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** Casco com a pintura da arte, ainda sem nome. */
function createHullMaterials(scene) {
  const mats = boatMaterials(scene);
  const hull = mats.hullRight.clone('dourado-hull');
  hull.diffuseTexture = paintHull(scene, 'dourado', 1024, { name: false });
  return { ...mats, hullRight: hull, hullLeft: hull };
}

/** Piso da proa, banco ao meio e, à direita, madeiras compridas como as do guincho da arte. */
function buildWoodwork(shop, mats) {
  buildBowFloor(shop, mats, BOW_FLOOR_Z);

  const bench = closestSection(BENCH_Z).rail - 0.05;
  crossPlank(shop, mats.trim, mats, BENCH_Z, bench, 0.36, 0.06);

  // Quatro tábuas lado a lado, encostadas à borda: pousam no banco e no piso da proa.
  const [width, gap, thick] = [0.11, 0.12, 0.038];
  const edge = (z, y) => widthAt(closestSection(z), y) - 0.07;
  const ends = [
    [BENCH_Z - 0.12, bench + 0.03],
    [BOW_FLOOR_Z + 0.3, bowDeckY(BOW_FLOOR_Z + 0.3)],
  ].map(([z, y]) => v3(edge(z, y) - width / 2, y + thick / 2 + 0.004, z));
  const along = ends[1].subtract(ends[0]);
  const turn = Math.atan2(along.x, along.z);
  const tilt = -Math.asin(along.y / along.length());
  for (let i = 0; i < 4; i++) {
    const shift = v3(-Math.cos(turn), 0, Math.sin(turn)).scale(i * gap);
    const at = (k) => BABYLON.Vector3.Lerp(ends[0], ends[1], k).add(shift);
    shop.box(mats.deck, [width, thick, along.length()], at(0.5).asArray(), [tilt, turn, 0]);
    for (const k of [0.03, 0.97]) {
      const bolt = at(k);
      shop.cylinder(mats.metal, [0.024, 0.024, 0.012], [bolt.x, bolt.y + thick / 2 + 0.004, bolt.z], [0, 0, 0], 6);
    }
  }
}

/** Estaca na areia e corda, da roda de proa até ela, descaída com o próprio peso. */
function buildMooring(scene, mats, from, stake, groundAt) {
  const shop = createWorkshop(scene);
  const ground = groundAt(stake.x, stake.z);
  shop.cylinder(mats.rust, [0.13, 0.16, 1.5], [stake.x, ground + 0.3, stake.z], [0, 0, 0.12], 10);
  const knot = v3(stake.x, ground + 0.62, stake.z);
  const rope = Array.from({ length: 25 }, (_, i) => {
    const k = i / 24;
    const at = BABYLON.Vector3.Lerp(from, knot, k);
    at.y = Math.max(at.y - 1.1 * Math.sin(Math.PI * k), groundAt(at.x, at.z) + 0.05);
    return at;
  });
  shop.tube(mats.rope, rope, 0.028);
  for (const y of [-0.05, 0, 0.05]) shop.ring(mats.rope, 0.18, 0.05, [knot.x, knot.y + y, knot.z], [0, 0, 0.12], 12);
  // Ponta que sobra, caída na areia.
  const tail = [[0, 0], [0.25, 0.3], [0.7, 0.35], [0.9, -0.1], [0.6, -0.4]].map(([dx, dz], i) => {
    const [x, z] = [knot.x + dx, knot.z + dz];
    return v3(x, i ? groundAt(x, z) + 0.04 : knot.y, z);
  });
  shop.tube(mats.rope, BABYLON.Curve3.CreateCatmullRomSpline(tail, 6).getPoints(), 0.028);
  for (const mesh of shop.finish(null)) mesh.freezeWorldMatrix();
}

/** x e z: onde a proa toca na areia. O barco fica com a proa para terra (+x). */
export function createDourado(scene, { x, z }, groundAt, ocean) {
  const mats = createHullMaterials(scene);

  // O nó está na ponta que assenta: é à volta dela que o barco baloiça.
  const root = new BABYLON.TransformNode('dourado', scene);
  root.position.set(x, groundAt(x, z) - 0.06, z); // um pouco enterrado
  root.rotation.set(-BOW_UP, Math.PI / 2, 0);
  root.scaling.setAll(SCALE);
  const body = new BABYLON.TransformNode('dourado-body', scene);
  body.parent = root;
  body.position.set(0, -KEEL_Y, -KEEL_Z);

  const shop = createWorkshop(scene);
  buildHull(shop, mats, { bowWall: false });
  buildStern(shop, mats);
  buildWoodwork(shop, mats);
  buildBallast(shop, mats, [
    [0, HOLD_Y, -2.86, -0.1],     // popa, ao meio
    [0.5, HOLD_Y, 0.3, 0.05],     // meio, à direita
    [-0.12, HOLD_Y, 3.3, 0.1],    // proa
  ]);
  // Roda de proa a fechar o casco, de cima até à quilha.
  const forefoot = [3.8, 4.2, 4.6, 5, 5.25, 5.42].map((d) => v3(0, closestSection(d).keel, d));
  shop.tube(mats.trim, [...forefoot, v3(0, 0.75, 5.5), v3(0, 1.4, 5.5), v3(0, 2.05, 5.5)], 0.05);
  // Corda dada à volta da roda de proa.
  for (const y of [0, 0.05]) shop.ring(mats.rope, 0.27, 0.05, [0, 1.95 + y, 5.6], [0.42, 0, 0], 14);
  shop.finish(body);

  const outboard = buildOutboard(scene, mats);
  outboard.node.parent = body;
  outboard.node.position.copyFrom(MOTOR_MOUNT);
  for (const mesh of outboard.submerged) mesh.setEnabled(false);
  createFuelHose(scene, mats, body, outboard.node);

  const bow = BABYLON.Vector3.TransformCoordinates(v3(0, 1.97, 5.66), body.computeWorldMatrix(true));
  buildMooring(scene, mats, bow, { x: x + STAKE, z: z + 1.6 }, groundAt);

  const middle = x - KEEL_Z * SCALE;

  return {
    /** Retângulo sólido, para os outros barcos não o atravessarem. */
    collider: { minX: middle - 4.6 * SCALE, maxX: x + 2, minZ: z - 1.3 * SCALE, maxZ: z + 1.3 * SCALE },
    /** A popa está na água e mexe um pouco com as ondas; a proa fica presa na areia. */
    update() {
      const wave = ocean.heightAt(x - 7, z);
      root.rotation.x = -BOW_UP + wave * 0.035;
      root.rotation.z = (ocean.heightAt(x - 5, z + 1) - ocean.heightAt(x - 5, z - 1)) * 0.04;
      const pitch = root.rotation.x;
      ocean.moor({
        x: middle, z, heading: Math.PI / 2, scale: SCALE,
        level: root.position.y / SCALE - KEEL_Y + pitch * KEEL_Z, pitch,
      });
    },
  };
}
