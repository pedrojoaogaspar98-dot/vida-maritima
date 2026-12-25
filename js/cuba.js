// A cuba: barquinho de luz, com um gerador e as lâmpadas dele. Leva dois homens: um à ginga, o remo da popa, e outro nas luzes.
import { boatMaterials, createWorkshop } from './arte.js';
import { createWorker } from './crew.js';
import { fuseParts } from './puppets.js';

const HALF = 2.1;           // m, meio comprimento
const FLOOR = 0.17;         // piso acima da linha de água
const NOTCH = [0, 0.66, -2.06]; // onde o remo assenta, na popa
const OAR = { inside: 1.25, outside: 2.35 };
const { PI } = Math;
const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

// Fatias do casco: z, meia-largura na borda, altura da borda, meia-largura e altura do fundo.
const SLICES = [
  [-2.05, 0.5, 0.6, 0.36, -0.1], [-1.5, 0.66, 0.56, 0.5, -0.2], [-0.6, 0.76, 0.54, 0.6, -0.24], [0.4, 0.74, 0.56, 0.56, -0.24],
  [1.2, 0.58, 0.63, 0.4, -0.2], [1.75, 0.33, 0.74, 0.18, -0.08], [2.1, 0.05, 0.86, 0.03, 0.16],
];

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

/** Lâmpada com o prato por cima. */
export function buildLamp(shop, mats, [x, y, z], bulb = mats.yellow) {
  shop.cylinder(mats.white, [0.08, 0.34, 0.14], [x, y, z], [0, 0, 0], 16);
  shop.cylinder(mats.rubber, [0.07, 0.07, 0.1], [x, y + 0.1, z], [0, 0, 0], 10);
  shop.sphere(bulb, 0.17, [x, y - 0.09, z], 8);
}

function buildHull(shop, mats) {
  const lerp = (a, b, k) => a + (b - a) * k;
  // Cada fatia vai de uma borda à outra pelo fundo; a parte de baixo é vermelha.
  const strip = (material, from, to, sides) => sides.forEach((side) => shop.surface(material, SLICES.map(([z, top, high, low, deep]) => (
    [from, to].map((k) => v3(side * lerp(low, top, k), lerp(deep, high, k), z))))));
  strip(mats.wall, 0.36, 1, [-1, 1]);
  strip(mats.red, 0, 0.36, [-1, 1]);
  shop.surface(mats.red, SLICES.map(([z, , , low, deep]) => [v3(-low, deep, z), v3(low, deep, z)]));
  const widthAt = (z) => {
    const i = Math.max(1, SLICES.findIndex(([at]) => at >= z));
    const [a, b] = [SLICES[i - 1], SLICES[i]];
    const k = (z - a[0]) / (b[0] - a[0]);
    const [top, high, low, deep] = [1, 2, 3, 4].map((n) => lerp(a[n], b[n], k));
    return lerp(low, top, (FLOOR - deep) / (high - deep));
  };
  const deck = [-2.04, -1.5, -0.6, 0.4, 1.2, 1.75, 1.98];
  shop.surface(mats.deck, deck.map((z) => [v3(-widthAt(z), FLOOR, z), v3(widthAt(z), FLOOR, z)]), 3, 1);
  const [stern] = SLICES;
  shop.surface(mats.wall, [[v3(-stern[1], stern[2], stern[0]), v3(stern[1], stern[2], stern[0])], [v3(-stern[3], stern[4], stern[0]), v3(stern[3], stern[4], stern[0])]]);
  // Borda, banco e o apoio do remo.
  for (const side of [-1, 1]) {
    shop.tube(mats.trim, BABYLON.Curve3.CreateCatmullRomSpline(SLICES.map(([z, top, high]) => v3(side * top, high, z)), 5).getPoints(), 0.045, 8);
    shop.box(mats.trim, [0.06, 0.2, 0.07], [side * 0.08, 0.68, NOTCH[2]]);
  }
  shop.box(mats.trim, [1.05, 0.08, 0.08], [0, 0.6, NOTCH[2]]);
  shop.box(mats.deck, [1.24, 0.05, 0.3], [0, 0.47, 0.78]);
}

/** index: 0 ou 1, para os homens não serem iguais. */
export function createCuba(scene, index) {
  const mats = boatMaterials(scene);
  const root = new BABYLON.TransformNode(`cuba-${index}`, scene);
  const shop = createWorkshop(scene);
  buildHull(shop, mats);

  // Poste das luzes à proa, com duas lâmpadas de cada lado viradas para a água.
  shop.cylinder(mats.metal, [0.06, 0.06, 1.75], [0, 1.05, 1.42], [0, 0, 0], 10);
  shop.cylinder(mats.metal, [0.045, 0.045, 2.1], [0, 1.85, 1.42], [0, 0, PI / 2], 8);
  const bulb = mats.white.clone(`cuba-bulb-${index}`);
  const lamps = [-0.95, -0.5, 0.5, 0.95].map((x) => [x, 1.72, 1.42]);
  for (const at of lamps) buildLamp(shop, mats, at, bulb);
  shop.tube(mats.rubber, [v3(0.1, 0.55, 0.3), v3(0.3, FLOOR + 0.04, 0.6), v3(0.2, FLOOR + 0.04, 1.2), v3(0.05, 0.4, 1.38), v3(0.04, 1.8, 1.38)], 0.014, 6);
  const place = new BABYLON.TransformNode('cuba-generator', scene);
  place.position.set(0, FLOOR, -0.15);
  const generator = createWorkshop(scene);
  buildGenerator(generator, mats);
  shop.place(generator, place);
  place.dispose();
  shop.finish(root);

  const glowTexture = new BABYLON.DynamicTexture('cuba-glow', { width: 64, height: 64 }, scene, false);
  const ctx = glowTexture.getContext();
  const spread = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  [[0, 'rgba(255,246,205,1)'], [0.25, 'rgba(255,232,160,.5)'], [1, 'rgba(255,220,130,0)']].forEach(([at, color]) => spread.addColorStop(at, color));
  ctx.fillStyle = spread;
  ctx.fillRect(0, 0, 64, 64);
  glowTexture.hasAlpha = true;
  glowTexture.update();
  const shine = new BABYLON.StandardMaterial('cuba-shine', scene);
  shine.emissiveTexture = shine.opacityTexture = glowTexture;
  shine.disableLighting = true;
  shine.disableDepthWrite = true;
  const glows = lamps.map(([x, y, z]) => {
    const plane = BABYLON.MeshBuilder.CreatePlane('cuba-glow', { size: 0.95 }, scene);
    plane.material = shine;
    plane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    plane.parent = root;
    plane.position.set(x, y - 0.08, z);
    plane.isPickable = false;
    return plane;
  });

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
  lighter.sit(true);
  lighter.stand(0, 0.48, 0.74);
  lighter.reach(v3(-0.16, 0.75, 1.12), v3(0.16, 0.75, 1.12), 0.1);
  men.sync(rower.meshes.length, rower.meshes.length + lighter.meshes.length);
  rower.stand(0.24, FLOOR, -0.92);
  rower.face(PI + 0.25);

  let drawn = '';
  let lit = null;
  return {
    root,
    half: HALF,
    /** Olhais do cabo de reboque: à proa e à popa. */
    bow: v3(0, 0.62, 2.02),
    stern: v3(0.3, 0.6, -2.05),
    light(on) {
      if (on === lit) return;
      lit = on;
      bulb.emissiveColor.set(on ? 1 : 0, on ? 0.93 : 0, on ? 0.68 : 0);
      for (const glow of glows) glow.setEnabled(on);
    },
    /** Ginga: stroke é o vaivém do remo, em rad; null: remo fora de água, a reboque. */
    scull(stroke) {
      const pose = stroke === null ? 'up' : stroke.toFixed(2);
      if (pose === drawn) return;
      drawn = pose;
      const swing = stroke === null ? 0 : 0.34 * Math.sin(stroke);
      const twist = stroke === null ? 0 : 0.7 * Math.cos(stroke);
      oar.rotation.set(stroke === null ? 0.02 : -0.46, swing, twist);
      const hand = (along) => BABYLON.Vector3.TransformCoordinates(v3(0, 0, along), BABYLON.Matrix.RotationYawPitchRoll(swing, oar.rotation.x, 0)).add(v3(...NOTCH));
      if (stroke === null) rower.reach(v3(0.52, 0.98, -1.02), v3(-0.02, 0.98, -1.06), 0.04); // de folga
      else rower.reach(hand(1.12), hand(0.84), 0.08);
      men.sync(0, rower.meshes.length);
    },
  };
}
