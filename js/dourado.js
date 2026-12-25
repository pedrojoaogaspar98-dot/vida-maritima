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
const FORE_BENCH_Z = 2.2; // segundo banco, mais à proa
const ANCHOR = [-0.08, 4.38]; // x e z da âncora, em cima do piso da proa
// Popa mais curta do que a da arte: a divisão recua e os bidões ficam juntos ao motor.
const STERN = { wall: -2.98, drums: [-3.93, -3.555, -3.18], inUse: 1, deckEnd: -3.815 };
const STAKE = 7;         // m, da ponta que assenta até à estaca

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** Casco com a pintura da arte, ainda sem nome. */
function createHullMaterials(scene) {
  const mats = boatMaterials(scene);
  const hull = mats.hullRight.clone('dourado-hull');
  hull.diffuseTexture = paintHull(scene, 'dourado', 1024, { name: false });
  const iron = mats.metal.clone('dourado-iron');
  iron.diffuseColor = BABYLON.Color3.FromHexString('#4a5157');
  return { ...mats, hullRight: hull, hullLeft: hull, iron };
}

/** Ripas ao comprido, por dentro do casco, por cima das cavernas. */
function buildBattens(shop, mats) {
  const sections = Array.from({ length: 24 }, (_, i) => closestSection(-4.3 + (9.2 * i) / 23));
  for (const side of [-1, 1]) {
    for (const drop of [0.24, 0.5]) {
      const strip = (dy) => sections.map((s) => v3(side * (widthAt(s, s.rail - drop + dy) - 0.14), s.rail - drop + dy, s.z));
      const back = (dy) => strip(dy).map((p) => v3(p.x + side * 0.06, p.y, p.z));
      for (const face of [[strip(0.045), strip(-0.045)], [strip(0.045), back(0.045)], [strip(-0.045), back(-0.045)]]) {
        shop.surface(mats.deck, face);
      }
    }
  }
}

/** Piso da proa, dois bancos atravessados e, à direita, uma tábua larga e comprida em cima deles. */
function buildWoodwork(shop, mats) {
  buildBowFloor(shop, mats, BOW_FLOOR_Z);

  // Banco do meio, com um pé ao centro.
  const bench = closestSection(BENCH_Z).rail - 0.05;
  crossPlank(shop, mats.trim, mats, BENCH_Z, bench, 0.36, 0.06);
  shop.box(mats.trim, [0.11, bench - HOLD_Y, 0.11], [0, (bench + HOLD_Y) / 2, BENCH_Z]);

  // Tábua do lado: vai do banco do meio ao piso da proa, encostada à borda.
  const [width, thick] = [0.4, 0.05];
  const edge = (z, y) => widthAt(closestSection(z), y) - 0.08;
  const [aft, fore] = [
    [BENCH_Z - 0.12, bench + 0.03],
    [BOW_FLOOR_Z + 0.3, bowDeckY(BOW_FLOOR_Z + 0.3)],
  ].map(([z, y]) => v3(edge(z, y) - width / 2, y + thick / 2 + 0.004, z));
  const along = fore.subtract(aft);
  const turn = Math.atan2(along.x, along.z);
  const tilt = -Math.asin(along.y / along.length());
  const middle = BABYLON.Vector3.Center(aft, fore);
  shop.box(mats.deck, [width, thick, along.length()], middle.asArray(), [tilt, turn, 0]);
  for (const k of [0.03, 0.97]) {
    for (const side of [-0.14, 0.14]) {
      const bolt = BABYLON.Vector3.Lerp(aft, fore, k).add(v3(side * Math.cos(turn), thick / 2 + 0.004, -side * Math.sin(turn)));
      shop.cylinder(mats.metal, [0.024, 0.024, 0.012], bolt.asArray(), [0, 0, 0], 6);
    }
  }

  // Segundo banco, mais à proa, por baixo da tábua e a segurá-la.
  const under = aft.y + (along.y * (FORE_BENCH_Z - aft.z)) / along.z - thick / 2;
  crossPlank(shop, mats.trim, mats, FORE_BENCH_Z, under - 0.03, 0.3, 0.06);
}

/** Âncora grande, só do dourado: em cima do piso da proa, pousada no seu cabo comprido e já atada a ele. */
function buildAnchor(shop, mats) {
  const [cx, cz] = ANCHOR;
  const on = (x, z, lift) => v3(x, bowDeckY(z) + lift, z);
  const smooth = (points, steps) => BABYLON.Curve3.CreateCatmullRomSpline(points, steps).getPoints();

  // Âncora deitada: haste para a proa, braços para a popa.
  const [crown, eye] = [on(cx, cz - 0.46, 0.18), on(cx, cz + 0.6, 0.13)];
  shop.tube(mats.iron, [crown, eye], 0.038, 10);
  const arms = [-1, -0.8, -0.45, 0, 0.45, 0.8, 1]
    .map((k) => crown.add(v3(k * 0.43, 0.01, 0.34 * Math.abs(k) ** 1.8)));
  shop.tube(mats.iron, smooth(arms, 5), 0.042, 10);
  for (const side of [-1, 1]) {
    const tip = crown.add(v3(side * 0.43, 0.01, 0.34));
    // Pata: chapa em ponta, virada para a haste.
    shop.surface(mats.iron, [
      [tip.add(v3(side * 0.08, 0.03, -0.13)), tip.add(v3(side * 0.02, 0.03, 0.13))],
      [tip.add(v3(-side * 0.16, 0.03, -0.05)), tip.add(v3(side * 0.02, 0.03, 0.13))],
    ]);
  }
  const stock = BABYLON.Vector3.Lerp(crown, eye, 0.84);
  shop.tube(mats.iron, [stock.add(v3(-0.22, 0.045, 0)), stock.add(v3(0.22, 0.045, 0))], 0.026, 8);
  shop.ring(mats.iron, 0.11, 0.022, [eye.x, eye.y, eye.z + 0.04], [0.3, 0, 0], 14);

  // Cabo comprido, com folga: voltas largas e desiguais no piso, até ao nó no anete.
  const coil = Array.from({ length: 7 * 14 + 1 }, (_, i) => {
    const angle = (i / 14) * 2 * Math.PI;
    const lap = Math.floor(i / 14);
    const size = 0.9 + 0.1 * Math.sin(i * 0.31) - 0.075 * (lap % 4);
    const z = cz - 0.06 + 0.4 * size * Math.sin(angle);
    const room = Math.min(0.38, widthAt(closestSection(z), bowDeckY(z)) - 0.08);
    return on(cx + room * size * Math.cos(angle), z, 0.03 + 0.011 * lap + 0.008 * Math.sin(i * 1.7));
  });
  const knot = v3(eye.x, eye.y + 0.01, eye.z + 0.08);
  shop.tube(mats.rope, smooth([...coil, on(cx + 0.24, cz + 0.36, 0.1), on(cx + 0.12, cz + 0.6, 0.12), knot], 3), 0.022, 7);
  for (const dz of [0, 0.03, 0.06]) shop.ring(mats.rope, 0.055, 0.026, [knot.x, knot.y, knot.z - dz + 0.02], [Math.PI / 2, 0, 0], 10);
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
  buildHull(shop, mats, { sternWall: STERN.wall, bowWall: false });
  buildStern(shop, mats, STERN);
  buildBattens(shop, mats);
  buildWoodwork(shop, mats);
  buildAnchor(shop, mats);
  buildBallast(shop, mats, [
    [0, HOLD_Y, -3.34, -0.1],     // popa, ao meio
    [0.5, HOLD_Y, -0.6, 0.05],     // meio, à direita
    [-0.3, HOLD_Y, 2.9, 0.1],    // proa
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
  createFuelHose(scene, mats, body, outboard.node, STERN.drums[STERN.inUse]);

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
