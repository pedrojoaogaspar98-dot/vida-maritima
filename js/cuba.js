// A cuba: um dourado mais pequenino, com o mesmo casco e a mesma pintura, mas sem a proa elevada nem motor. Leva o gerador e
// dois homens: um à ginga, o remo da popa, e outro nas luzes, que vão à parte (ver lamps.js).
import { MID_RAIL, HOLD_Y, buildHull, closestSection, createWorkshop, crossPlank, railAt } from './arte.js';
import { createWorker } from './crew.js';
import { buildBattens, hullMaterials } from './dourado.js';
import { fuseParts } from './puppets.js';

export const CUBA_SCALE = 0.55; // tamanho face à arte; o dourado tem 0,9
const STERN_WALL = -3.1;        // no casco da arte, como no dourado
const BENCH_Z = 0.6;            // banco de quem leva as luzes
const KEEL = -0.62;             // daqui para cima, o casco baixa até à borda ficar direita
const NOTCH = [0, 0.72, -2.46]; // m: onde o remo assenta, por cima do corte da popa
const OAR = { inside: 1.25, outside: 2.5 };
const { PI } = Math;
const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** Gerador numa armação de ferro, com o depósito vermelho em cima. */
export function buildGenerator(shop, mats) {
  shop.rounded(mats.red, [0.42, 0.24, 0.5], [0, 0.56, 0], 0.35);
  shop.cylinder(mats.metal, [0.07, 0.07, 0.04], [0, 0.69, 0.08], [0, 0, 0], 10);
  shop.rounded(mats.metal, [0.34, 0.32, 0.6], [0, 0.29, 0], 0.4);
  shop.box(mats.rubber, [0.36, 0.2, 0.04], [0, 0.32, 0.31]);
  shop.cylinder(mats.rust, [0.12, 0.12, 0.26], [0.12, 0.36, -0.36], [PI / 2, 0, 0], 12);
  for (const side of [-1, 1]) {
    shop.tube(mats.rubber, [v3(side * 0.25, 0.05, 0.42), v3(side * 0.25, 0.66, 0.42), v3(side * 0.25, 0.66, -0.42), v3(side * 0.25, 0.05, -0.42), v3(side * 0.25, 0.05, 0.42)], 0.02, 6);
    for (const [y, z] of [[0.05, 0.42], [0.05, -0.42], [0.66, 0.42], [0.66, -0.42]]) shop.cylinder(mats.rubber, [0.035, 0.035, 0.5], [0, y, z], [0, 0, PI / 2], 6);
  }
}

/** Baixa a proa: a borda fica à mesma altura da popa à ponta, e o resto do casco acompanha-a. */
function level(meshes) {
  for (const mesh of meshes) {
    const points = mesh.getVerticesData('position');
    for (let i = 0; i < points.length; i += 3) {
      const [y, z] = [points[i + 1], points[i + 2]];
      if (y > KEEL) points[i + 1] = KEEL + ((y - KEEL) * (MID_RAIL - KEEL)) / (railAt(z) - KEEL);
    }
    mesh.setVerticesData('position', points);
    mesh.refreshBoundingInfo();
  }
}

function buildShell(scene, mats, root) {
  const shell = new BABYLON.TransformNode('cuba-shell', scene);
  shell.parent = root;
  shell.scaling.setAll(CUBA_SCALE);
  const shop = createWorkshop(scene);
  buildHull(shop, mats, { sternWall: STERN_WALL, bowWall: false, bulwark: false });
  buildBattens(shop, mats);
  crossPlank(shop, mats.trim, mats, BENCH_Z, 0.86, 0.44, 0.07);
  shop.box(mats.trim, [0.11, 0.8 - HOLD_Y, 0.11], [0, (0.8 + HOLD_Y) / 2, BENCH_Z]);
  // Remate da ponta da proa, onde prende o cabo do reboque.
  const peak = closestSection(3.55);
  shop.surface(mats.trim, [3.35, 3.6, 3.9, 4.18].map((z) => [-1, 1].map((side) => v3(side * closestSection(z).beam, closestSection(z).rail + 0.05, z))));
  shop.ring(mats.metal, 0.2, 0.045, [0, peak.rail + 0.13, 3.55], [PI / 2, 0, 0], 14);
  level(shop.finish(shell));
}

/** index: 0 ou 1, para os homens não serem iguais. side: lado para onde põe as luzes, 1 é estibordo. */
export function createCuba(scene, index, side) {
  const mats = hullMaterials(scene);
  const root = new BABYLON.TransformNode(`cuba-${index}`, scene);
  buildShell(scene, mats, root);

  const floor = HOLD_Y * CUBA_SCALE;
  const shop = createWorkshop(scene);
  // Travessa por cima do corte da popa, com os dois toletes do remo.
  shop.box(mats.trim, [0.62, 0.06, 0.09], [0, NOTCH[1] - 0.06, NOTCH[2]]);
  for (const x of [-0.07, 0.07]) shop.cylinder(mats.trim, [0.035, 0.045, 0.2], [x, NOTCH[1] + 0.04, NOTCH[2]], [0, 0, 0], 8);
  const place = new BABYLON.TransformNode('cuba-generator', scene);
  place.position.set(0, floor, -0.42);
  const generator = createWorkshop(scene);
  buildGenerator(generator, mats);
  shop.place(generator, place);
  place.dispose();
  shop.finish(root);

  const oar = new BABYLON.TransformNode('ginga', scene);
  oar.parent = root;
  oar.position.set(...NOTCH);
  const wood = createWorkshop(scene);
  wood.cylinder(mats.rope, [0.05, 0.06, OAR.inside + OAR.outside], [0, 0, (OAR.inside - OAR.outside) / 2], [PI / 2, 0, 0], 8);
  wood.box(mats.rope, [0.17, 0.025, 0.75], [0, 0, 0.3 - OAR.outside]);
  wood.finish(oar);

  const frame = new BABYLON.TransformNode('cuba-frame', scene); // parado na origem: as medidas são as da cuba
  const rower = createWorker(scene, frame, ['bibBlue', 'orange'][index], { turn: PI, wear: { simple: true, hat: ['#d9a322', '#2f8f4a'][index] } });
  const lighter = createWorker(scene, frame, ['bibOrange', 'blue'][index], { turn: 0, wear: { simple: true } });
  const men = fuseParts(scene, `cuba-men-${index}`, [...rower.meshes, ...lighter.meshes], root);
  const bench = BENCH_Z * CUBA_SCALE;
  lighter.sit(true);
  lighter.stand(0, 0.495, bench - 0.04);
  lighter.reach(v3(-0.16, 0.72, bench + 0.36), v3(0.16, 0.72, bench + 0.36), 0.1);
  men.sync(rower.meshes.length, rower.meshes.length + lighter.meshes.length);
  rower.stand(0.24, floor, -1.2);
  rower.face(PI + 0.25);

  let drawn = '';
  return {
    root,
    side,
    half: 2.5, // m, da ponta ao meio
    /** Olhais do cabo de reboque: à proa e à popa. */
    bow: v3(0, 0.72, 1.98),
    stern: v3(0.42, 0.68, -2.4),
    /** As luzes: arrumadas à proa, na água ao lado, e onde o cabo delas sai do gerador. */
    lampRest: v3(0, floor + 0.15, 1.14),
    lampSpot: v3(side * 2.3, 0, 0.6),
    plug: v3(side * 0.2, floor + 0.55, -0.08),
    /** Ginga: stroke é o vaivém do remo, em rad; null: remo fora de água, a reboque. */
    scull(stroke) {
      const pose = stroke === null ? 'up' : stroke.toFixed(2);
      if (pose === drawn) return;
      drawn = pose;
      const swing = stroke === null ? 0 : 0.34 * Math.sin(stroke);
      const twist = stroke === null ? 0 : 0.7 * Math.cos(stroke);
      oar.rotation.set(stroke === null ? 0.02 : -0.4, swing, twist);
      const hand = (along) => BABYLON.Vector3.TransformCoordinates(v3(0, 0, along), BABYLON.Matrix.RotationYawPitchRoll(swing, oar.rotation.x, 0)).add(v3(...NOTCH));
      if (stroke === null) rower.reach(v3(0.52, floor + 0.8, -1.3), v3(-0.02, floor + 0.8, -1.34), 0.04); // de folga
      else rower.reach(hand(1.18), hand(0.9), 0.08);
      men.sync(0, rower.meshes.length);
    },
  };
}
