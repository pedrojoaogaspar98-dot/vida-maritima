// Dourado: barco de transporte do peixe. Tem o casco da arte, um pouco menor e sem
// equipamento: só motor, combustível e areia. O interior fica livre para o peixe.
// Está na beira para a venda: a popa quase na areia, para descarregar sem ir à água funda, e a proa a
// flutuar, virada para o mar. Segura-o um cabo da popa a um poste. Só aparência, por enquanto.
import {
  HOLD_Y, MOTOR_MOUNT, boatMaterials, bowDeckY, buildBallast, buildBowFloor, buildHull, buildOutboard,
  buildStern, closestSection, createFuelHose, createWorkshop, crossPlank, paintHull, widthAt,
} from './arte.js';
import { createBoatman } from './crew.js';
import { restOnWaves } from './ocean.js';
import { createRope, sagOf } from './ropes.js';

const SCALE = 0.9;       // tamanho face à arte
const HALF_LENGTH = 3.2; // m, pontos de apoio na água
const HALF_BEAM = 1.15;
const BOW_FLOOR_Z = 3.7; // o piso da proa vai daqui até ao pico: mais curto do que o da arte
const BENCH_Z = 0.1;     // banco atravessado, a meio do barco
const FORE_BENCH_Z = 2.2; // segundo banco, mais à proa
const ANCHOR = [-0.08, 4.38]; // x e z da âncora, em cima do piso da proa
const STERN_WALL = -2.98; // popa mais curta do que a da arte: a divisão recua até aos bidões
const BITT = { x: 0.9, foot: 1.22, z: -4.36, height: 0.3 }; // cabeços curtos da popa, um de cada lado
const JOINT = 0.24;      // parte do caminho até ao poste onde os dois cabos se juntam num só
const ROPE_RANGE = 220;  // m: de mais longe não se vê o cabo mexer
const DRAUGHT = 0.4;     // m, altura da origem do barco acima da areia quando a popa pousa
const PLAY = 0.5;        // m, folga até a areia o travar
// O que mexe o barco: a encosta da onda empurra-o, a ressaca puxa-o para o mar e o cabo segura-o.
const GRAVITY = 9.81;
const BACKWASH = 0.22;   // m/s²
const STRETCH = 7;       // 1/s², força do cabo quando estica
const DAMPING = 1.6;     // 1/s, o que o cabo esticado trava
const DRAG = 0.45;       // 1/s, ao comprido
const SIDE_DRAG = 1.3;   // 1/s, de lado a água resiste mais
const SIDE_HOLD = 0.35;  // 1/s², o lancheiro mantém-no a direito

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

/** Dois cabeços de madeira, bem curtos, em cima da borda da popa, com o cabo amarrado às voltas. */
function buildBitts(shop, mats) {
  const { x, foot, z, height } = BITT;
  for (const side of [-1, 1]) {
    shop.cylinder(mats.trim, [0.13, 0.14, height], [side * x, foot + height / 2, z], [0, 0, 0], 14);
    shop.cylinder(mats.trim, [0.15, 0.17, 0.04], [side * x, foot + height, z], [0, 0, 0], 14);
    // Voltas seguidas, de baixo para cima.
    const turns = Array.from({ length: 4 * 14 + 1 }, (_, i) => {
      const angle = (i / 14) * 2 * Math.PI;
      return v3(side * x + 0.105 * Math.cos(angle), foot + 0.05 + 0.17 * (i / 56), z + 0.105 * Math.sin(angle));
    });
    shop.tube(mats.rope, turns, 0.036, 7);
  }
}

/** Poste fincado na beira, com as voltas do cabo e a ponta que sobra na areia. Devolve o nó. */
function buildStake(scene, mats, { x, z }, groundAt) {
  const shop = createWorkshop(scene);
  const ground = groundAt(x, z);
  shop.cylinder(mats.rust, [0.17, 0.21, 1.9], [x, ground + 0.35, z], [0, 0, -0.1], 12);
  const knot = v3(x, ground + 0.7, z);
  for (const y of [-0.09, 0, 0.09]) shop.ring(mats.rope, 0.25, 0.085, [x, knot.y + y, z], [0, 0, -0.1], 14);
  const tail = [[0, 0], [0.25, 0.3], [0.7, 0.35], [0.9, -0.1], [0.6, -0.4]].map(([dx, dz], i) => (
    v3(x + dx, i ? groundAt(x + dx, z + dz) + 0.05 : knot.y, z + dz)));
  shop.tube(mats.rope, BABYLON.Curve3.CreateCatmullRomSpline(tail, 6).getPoints(), 0.045);
  for (const mesh of shop.finish(null)) mesh.freezeWorldMatrix();
  return knot;
}

/**
 * Cabo grosso da popa: sai das duas pontas de trás do barco, junta-se num só e vai até ao poste.
 * Descai com a folga e pousa na água e na areia.
 */
function createSternCable(scene, mats, root, knot, length, surfaceAt) {
  const legs = [-1, 1].map((side) => ({ side, rope: createRope(scene, mats.rope, 0.036) }));
  const main = createRope(scene, mats.rope, 0.05);
  const splice = BABYLON.MeshBuilder.CreateSphere('cable-splice', { diameterX: 0.2, diameterY: 0.17, diameterZ: 0.2, segments: 6 }, scene);
  splice.material = mats.rope;
  splice.isPickable = false;
  const { x, z } = BITT;
  const y = BITT.foot + 0.13;
  return () => {
    const matrix = root.computeWorldMatrix(true);
    const cleats = legs.map(({ side }) => BABYLON.Vector3.TransformCoordinates(v3(side * x, y, z), matrix));
    const middle = BABYLON.Vector3.Center(...cleats);
    const sag = sagOf(BABYLON.Vector3.Distance(middle, knot), length);
    const at = (k, from) => {
      const point = BABYLON.Vector3.Lerp(middle, knot, k);
      if (from) point.addInPlace(from.subtract(middle).scale(1 - k / JOINT));
      point.y -= 4 * sag * k * (1 - k);
      if (k > 0.02 && k < 0.99) point.y = Math.max(point.y, surfaceAt(point.x, point.z) + 0.04);
      return point;
    };
    legs.forEach(({ rope }, n) => rope.draw(Array.from({ length: 13 }, (_, i) => at((JOINT * i) / 12, cleats[n]))));
    main.draw(Array.from({ length: 25 }, (_, i) => at(JOINT + ((1 - JOINT) * i) / 24)));
    splice.position.copyFrom(at(JOINT));
  };
}

/** stern: onde fica a popa, na água rasa. stake: o poste, na beira. A proa fica virada para o mar. */
export function createDourado(scene, { stern, stake }, groundAt, ocean) {
  const mats = createHullMaterials(scene);
  const root = new BABYLON.TransformNode('dourado', scene);
  root.scaling.setAll(SCALE);

  const shop = createWorkshop(scene);
  buildHull(shop, mats, { sternWall: STERN_WALL, bowWall: false });
  buildStern(shop, mats);
  buildBattens(shop, mats);
  buildWoodwork(shop, mats);
  buildAnchor(shop, mats);
  // Sacos de areia só na popa, um de cada lado, entalados entre os bidões e o casco.
  buildBallast(shop, mats, [-1, 1].map((side) => [side * 0.82, 0.4, -3.38, side * 0.06, side * 1.25]));
  // Roda de proa a fechar o casco, de cima até à quilha.
  const forefoot = [3.8, 4.2, 4.6, 5, 5.25, 5.42].map((d) => v3(0, closestSection(d).keel, d));
  shop.tube(mats.trim, [...forefoot, v3(0, 0.75, 5.5), v3(0, 1.4, 5.5), v3(0, 2.05, 5.5)], 0.05);
  buildBitts(shop, mats);
  shop.finish(root);

  const outboard = buildOutboard(scene, mats, { raised: true });
  outboard.node.parent = root;
  outboard.node.position.copyFrom(MOTOR_MOUNT);
  for (const mesh of outboard.submerged) mesh.setEnabled(false);
  createFuelHose(scene, mats, root, outboard);
  createBoatman(scene, root, v3(-0.1, 1.205, STERN_WALL), SCALE);

  // Parado, o cabo está quase esticado e a popa aponta para o poste.
  const aft = -BITT.z * SCALE;
  const seaward = Math.atan2(stern.x - stake.x, stern.z - stake.z);
  const home = v3(stern.x + Math.sin(seaward) * aft, 0, stern.z + Math.cos(seaward) * aft);
  const reach = Math.hypot(stern.x - stake.x, stern.z - stake.z);
  const knot = buildStake(scene, mats, stake, groundAt);
  const length = Math.hypot(reach, knot.y - (BITT.foot + 0.13) * SCALE);
  const surfaceAt = (x, z) => Math.max(ocean.heightAt(x, z), groundAt(x, z));
  const support = { heightAt: (x, z) => Math.max(ocean.heightAt(x, z), groundAt(x, z) + DRAUGHT) }; // água ou areia
  const drawCable = createSternCable(scene, mats, root, knot, length, surfaceAt);

  const position = root.position.copyFrom(home);
  const speed = { x: 0, z: 0 };
  let heading = seaward;
  let [pitch, roll] = [0, 0];

  /** A vaga leva-o e trá-lo, menos junto à areia; o cabo só puxa quando estica. */
  function drift(dt) {
    const slope = (dx, dz) => (ocean.heightAt(position.x + dx, position.z + dz) - ocean.heightAt(position.x - dx, position.z - dz)) / 6;
    const [sx, sz] = [position.x - Math.sin(heading) * aft - stake.x, position.z - Math.cos(heading) * aft - stake.z];
    const distance = Math.hypot(sx, sz);
    const away = { x: sx / distance, z: sz / distance };
    const leaving = speed.x * away.x + speed.z * away.z;
    let pull = 0;
    if (distance > reach) pull = (distance - reach) * STRETCH + Math.max(0, leaving) * DAMPING;
    else if (distance < reach - PLAY) pull = (distance - reach + PLAY) * 6; // a areia não o deixa subir
    speed.x += (away.x * (BACKWASH - pull) - GRAVITY * slope(3, 0) - speed.x * DRAG) * dt;
    speed.z += (away.z * (BACKWASH - pull) - GRAVITY * slope(0, 3) - speed.z * SIDE_DRAG - (position.z - home.z) * SIDE_HOLD) * dt;
    position.x += speed.x * dt;
    position.z += speed.z * dt;
    const outward = Math.atan2(position.x - stake.x, position.z - stake.z);
    heading += (outward - heading) * (1 - Math.exp(-0.8 * dt));
  }

  return {
    /** Retângulo sólido, com o cabo, para os outros barcos não o atravessarem. */
    collider: { minX: home.x - 5.9 * SCALE, maxX: stake.x, minZ: home.z - 1.9, maxZ: home.z + 1.9 },

    /** A flutuar: sobe, desce, balança e anda preso ao cabo. */
    update(dt) {
      drift(dt);
      const rest = restOnWaves(support, position, heading, HALF_LENGTH, HALF_BEAM);
      const follow = (from, to, rate) => from + (to - from) * (1 - Math.exp(-rate * dt));
      position.y = follow(position.y, rest.level, 8);
      pitch = follow(pitch, rest.pitch, 5);
      roll = follow(roll, rest.roll, 4);
      root.rotation.set(pitch, heading, roll);
      ocean.moor({ x: position.x, z: position.z, heading, scale: SCALE, level: position.y / SCALE, pitch, roll });
      if (BABYLON.Vector3.Distance(scene.activeCamera.position, position) < ROPE_RANGE) drawCable();
    },
  };
}
