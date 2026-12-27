// A cuba: um dourado mais pequenino, com o mesmo casco e a mesma pintura, mas sem a proa elevada, sem motor e sem divisões: só
// um piso, para se estar de pé e gingar. Leva dois homens: um à ginga e outro nas luzes. De noite leva também o gerador e as luzes à
// volta, na borda; de dia não, que com claridade não fazem efeito.
import { MID_RAIL, HOLD_Y, buildHull, closestSection, createWorkshop, railAt } from './arte.js';
import { createWorker } from './crew.js';
import { buildBattens, hullMaterials } from './dourado.js';
import { createLamps } from './lamps.js';
import { fuseParts } from './puppets.js';

export const CUBA_SCALE = 0.46; // tamanho face à arte; o dourado tem 0,9
const LAMPS_Z = [-2.7, -0.95, 0.8, 2.4]; // no casco da arte: uma luz de cada lado em cada um destes sítios
const KEEL = -0.62;             // daqui para cima, o casco baixa até à borda ficar direita
const NOTCH = [0, 0.64, -2.04]; // m: onde o remo assenta, em cima da popa
const OAR = { inside: 1.2, outside: 2.2 };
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
  buildHull(shop, mats, { sternWall: null, bowWall: false, bulwark: false, motor: false });
  buildBattens(shop, mats);
  // Remate da ponta da proa, onde prende o cabo do reboque.
  const peak = closestSection(3.55);
  shop.surface(mats.trim, [3.35, 3.6, 3.9, 4.18].map((z) => [-1, 1].map((side) => v3(side * closestSection(z).beam, closestSection(z).rail + 0.05, z))));
  shop.ring(mats.metal, 0.2, 0.045, [0, peak.rail + 0.13, 3.55], [PI / 2, 0, 0], 14);
  level(shop.finish(shell));
}

/** index: 0 ou 1, para os homens não serem iguais. */
export function createCuba(scene, index) {
  const mats = hullMaterials(scene);
  const root = new BABYLON.TransformNode(`cuba-${index}`, scene);
  buildShell(scene, mats, root);

  const floor = HOLD_Y * CUBA_SCALE;
  const shop = createWorkshop(scene);
  // Os dois toletes do remo, em cima da popa.
  for (const x of [-0.07, 0.07]) shop.cylinder(mats.trim, [0.035, 0.045, 0.2], [x, NOTCH[1] + 0.04, NOTCH[2]], [0, 0, 0], 8);
  shop.finish(root);

  // Só de noite.
  const rig = new BABYLON.TransformNode('cuba-rig', scene);
  rig.parent = root;
  const power = createWorkshop(scene);
  const place = new BABYLON.TransformNode('cuba-generator', scene);
  place.position.set(0, floor, -0.06);
  const generator = createWorkshop(scene);
  buildGenerator(generator, mats);
  power.place(generator, place);
  place.dispose();
  power.finish(rig);

  // As luzes, à volta, em cima da borda e viradas para a água.
  const rail = (MID_RAIL + 0.085) * CUBA_SCALE;
  const spots = LAMPS_Z.flatMap((z) => [-1, 1].map((side) => ({
    x: side * (closestSection(z).beam - 0.055) * CUBA_SCALE, y: rail, z: z * CUBA_SCALE, side,
  })));
  const lamps = createLamps(scene, rig, spots, v3(0.2, floor + 0.35, -0.02));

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
  lighter.stand(0.02, floor, 0.86);
  lighter.face(-0.35);
  rower.stand(0.2, floor, -0.92);
  rower.face(PI + 0.25);

  let drawn = '';
  return {
    root,
    lamps,
    half: 2.05, // m, da ponta ao meio
    /** Olhais do cabo de reboque: à proa e à popa. */
    bow: v3(0, 0.61, 1.65),
    stern: v3(0.34, 0.58, -2.02),
    /** Leva o gerador e as luzes, ou não. */
    rig(on) {
      rig.setEnabled(on);
      if (on) lighter.reach(v3(-0.3, floor + 0.95, 1.12), v3(0.1, floor + 0.95, 1.24), 0.12);
      else lighter.reach(v3(-0.26, floor + 0.72, 0.98), v3(0.3, floor + 0.72, 1.08), 0.04); // de folga
      men.sync(rower.meshes.length, rower.meshes.length + lighter.meshes.length);
    },
    /** Os homens só lá estão no mar. */
    man(on) { men.mesh.setEnabled(on); },
    /** Ginga: stroke é o vaivém do remo, em rad; null: remo fora de água, a reboque. */
    scull(stroke) {
      const pose = stroke === null ? 'up' : stroke.toFixed(2);
      if (pose === drawn) return;
      drawn = pose;
      const swing = stroke === null ? 0 : 0.34 * Math.sin(stroke);
      const twist = stroke === null ? 0 : 0.7 * Math.cos(stroke);
      oar.rotation.set(stroke === null ? 0.02 : -0.4, swing, twist);
      const hand = (along) => BABYLON.Vector3.TransformCoordinates(v3(0, 0, along), BABYLON.Matrix.RotationYawPitchRoll(swing, oar.rotation.x, 0)).add(v3(...NOTCH));
      if (stroke === null) rower.reach(v3(0.48, floor + 0.8, -1.02), v3(-0.06, floor + 0.8, -1.06), 0.04); // de folga
      else rower.reach(hand(1.12), hand(0.84), 0.08);
      men.sync(0, rower.meshes.length);
    },
  };
}
