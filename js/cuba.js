// A cuba: um dourado mais pequeno e mais baixo e mais estreito, com o mesmo casco e a mesma pintura, mas sem a proa elevada, sem motor e sem divisões. Tem
// um piso pequeno na popa, onde o chateiro ginga de pé, outro na proa e um só banco atravessado. Leva um ou dois homens: o chateiro à ginga e, havendo mais, outro nas luzes. De noite leva também o gerador e as luzes à
// volta, na borda; de dia não, que com claridade não fazem efeito.
import { MID_RAIL, HOLD_Y, buildHull, closestSection, createWorkshop, crossPlank, railAt, widthAt } from './arte.js';
import { createWorker } from './crew.js';
import { buildBattens, hullMaterials } from './dourado.js';
import { STERN_HITCH, lashBow, lineAboard } from './lashing.js';
import { buildDeepLamp, buildLampCrate, createLamps } from './lamps.js';
import { fuseParts } from './puppets.js';
import { CUBA } from './weight.js';

const { wide: WIDE, high: HIGH, long: LONG } = CUBA;
const LAMPS_Z = [-2.7, -0.95, 0.8, 2.4]; // no casco da arte: uma luz de cada lado em cada um destes sítios
const KEEL = -0.62;             // daqui para cima, o casco baixa até à borda ficar direita
const NOTCH = [0.06, 0.67, -2.54]; // m: onde o remo assenta, no corte da forquilha
const FORK = { half: 0.1, slot: 0.045, low: 0.34, bend: 0.62, top: 0.75, thick: 0.05 }; // m: a tábua com corte em U (fotografia real)
export const ROPE = 0.032;      // m de raio, o cabo do reboque
const OAR = { inside: 1.2, outside: 2.2 };
const STOWED = 1.1;             // m que o remo entra para dentro, a reboque
const DIP = 0.6;                // rad: quanto o remo desce para a água
// Nas medidas do casco da arte: os dois pisos, de z a z e a que altura, e o banco.
const DECKS = { y: 0.66, stern: [-4.22, -2.3], bow: [2.55, 3.72] };
const BENCH = { y: 1.02, z: 1.12 };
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

/** Piso pequeno, de z a z. A altura é a que fica depois de a proa baixar. */
function buildDeck(shop, mats, [from, to], face) {
  const at = (z) => KEEL + ((DECKS.y - KEEL) * (railAt(z) - KEEL)) / (MID_RAIL - KEEL);
  const rows = Array.from({ length: 10 }, (_, i) => {
    const z = from + ((to - from) * i) / 9;
    const half = Math.max(0.01, widthAt(closestSection(z), at(z)) + 0.02);
    return [-1, -0.5, 0, 0.5, 1].map((n) => v3(n * half, at(z), z));
  });
  shop.surface(mats.deck, rows, 1, 1);
  crossPlank(shop, mats.trim, mats, face, at(face) - 0.045, 0.07, 0.11);
}

/** Forquilha da ginga: tábua alta pregada por fora da popa, um pouco a estibordo, com um corte em U no topo. */
function buildFork(shop, mats) {
  const { half, slot, low, bend, top, thick } = FORK;
  const ROUND = 0.03; // cantos do topo
  const steps = Array.from({ length: 9 }, (_, i) => (i / 8) * PI / 2);
  // De baixo para cima, em cada metade: a altura, a beira do corte e a beira de fora.
  const levels = [
    [low, 0, half],
    ...steps.map((a) => [bend - slot * Math.cos(a), slot * Math.sin(a), half]),
    ...steps.map((a) => [top - ROUND + ROUND * Math.sin(a), slot, half - ROUND + ROUND * Math.cos(a)]),
  ];
  for (const side of [-1, 1]) {
    const edge = (n, z) => levels.map((level) => v3(NOTCH[0] + side * level[n], level[0], NOTCH[2] + z));
    const corners = [edge(1, -thick / 2), edge(2, -thick / 2), edge(2, thick / 2), edge(1, thick / 2)];
    corners.forEach((line, i) => shop.surface(mats.trim, [line, corners[(i + 1) % 4]], 0.2, 0.2));
  }
}

function buildShell(scene, mats, root) {
  const shell = new BABYLON.TransformNode('cuba-shell', scene);
  shell.parent = root;
  shell.scaling.set(WIDE, HIGH, LONG);
  const shop = createWorkshop(scene);
  buildHull(shop, mats, { sternWall: null, bowWall: false, bulwark: false, motor: false });
  buildBattens(shop, mats);
  buildDeck(shop, mats, DECKS.stern, DECKS.stern[1]);
  buildDeck(shop, mats, DECKS.bow, DECKS.bow[0]);
  crossPlank(shop, mats.trim, mats, BENCH.z, BENCH.y, 0.34, 0.06);
  // Remate da ponta da proa.
  shop.surface(mats.trim, [3.35, 3.6, 3.9, 4.18].map((z) => [-1, 1].map((side) => v3(side * closestSection(z).beam, closestSection(z).rail + 0.05, z))));
  level(shop.finish(shell));
}

/** index: 0 ou 1, para os homens não serem iguais. */
export function createCuba(scene, index) {
  const mats = hullMaterials(scene);
  const root = new BABYLON.TransformNode(`cuba-${index}`, scene);
  buildShell(scene, mats, root);
  const tie = lashBow(scene, root, mats, ROPE); // o cabo do reboque, amarrado no bico

  const floor = HOLD_Y * HIGH;
  const deck = DECKS.y * HIGH;
  const stern = v3(...STERN_HITCH.cuba);
  const towLine = lineAboard(scene, root, mats, [stern, v3(-0.3, 0.69, -2.5), v3(-0.3, 0.67, -2.4), v3(-0.3, deck + 0.06, -2.33), v3(-0.34, deck + 0.035, -2.2)], ROPE, 0.17);
  towLine.setEnabled(false);
  const shop = createWorkshop(scene);
  buildFork(shop, mats);
  shop.finish(root);

  // Só de noite. O gerador vai em cima do banco do meio; com peixe a bordo, passa para o piso da popa.
  const SPOTS = { dry: [0, (BENCH.y + 0.03) * HIGH, BENCH.z * LONG], wet: [-0.34, deck, -1.78] };
  const plugAt = ([x, y, z]) => v3(x, y + 0.35, z);
  const rigs = Object.fromEntries(Object.entries(SPOTS).map(([name, at]) => {
    const node = new BABYLON.TransformNode(`cuba-rig-${name}`, scene);
    node.parent = root;
    const power = createWorkshop(scene);
    const place = new BABYLON.TransformNode('cuba-generator', scene);
    place.position.set(...at);
    if (name === 'dry') place.rotation.y = PI / 2; // ao comprido do banco
    const generator = createWorkshop(scene);
    buildGenerator(generator, mats);
    power.place(generator, place);
    place.dispose();
    power.finish(node);
    return [name, node];
  }));

  // O material da outra, guardado nesta enquanto a arte está na boia: o gerador atravessado atrás do banco e a caixa das luzes à frente dele.
  const spare = new BABYLON.TransformNode('cuba-spare', scene);
  spare.parent = root;
  const stowed = createWorkshop(scene);
  for (const [build, y, z] of [[buildGenerator, floor, -0.9], [buildLampCrate, floor, 1.08]]) {
    const spot = new BABYLON.TransformNode('cuba-stowed', scene);
    spot.position.set(0, y, z);
    spot.rotation.y = PI / 2;
    const goods = createWorkshop(scene);
    build(goods, mats);
    stowed.place(goods, spot);
    spot.dispose();
  }
  stowed.finish(spare);

  // As luzes, à volta, em cima da borda e viradas para a água.
  const rail = (MID_RAIL + 0.085) * HIGH;
  const spots = LAMPS_Z.flatMap((z) => [-1, 1].map((side) => ({
    x: side * (closestSection(z).beam - 0.04) * WIDE, y: rail, z: z * LONG, side,
  })));
  const around = new BABYLON.TransformNode('cuba-leds', scene);
  around.parent = root;
  const lamps = createLamps(scene, around, spots, { dry: plugAt(SPOTS.dry), wet: plugAt(SPOTS.wet) });

  const SIDE_Z = -0.04; // na borda, entre duas luzes
  const edge = (closestSection(SIDE_Z / LONG).beam - 0.02) * WIDE;
  const seats = { bench: (BENCH.y + 0.03) * HIGH, benchZ: BENCH.z * LONG, rail, edge }; // m: onde se sentam

  // A luz do fundo: deitada no piso da proa, em viagem; dentro de água, a estibordo, presa por um cabo à borda.
  const bulb = mats.white.clone('deep-bulb');
  const DEEP_Z = -0.42;
  const leads = {}; // o cabo dela, conforme o sítio do gerador
  const deep = Object.fromEntries([['stowed', [0.21, deck + 0.14, 1.65], PI / 2], ['sunk', [edge + 0.26, -1.5, DEEP_Z], 0]].map(([name, at, lying]) => {
    const node = new BABYLON.TransformNode(`cuba-deep-${name}`, scene);
    node.parent = root;
    const lamp = new BABYLON.TransformNode('deep-lamp', scene);
    lamp.position.set(...at);
    lamp.rotation.z = lying;
    const [goods, whole] = [createWorkshop(scene), createWorkshop(scene)];
    buildDeepLamp(goods, mats, bulb);
    whole.place(goods, lamp);
    lamp.dispose();
    if (name === 'sunk') {
      const over = closestSection(DEEP_Z / LONG).beam * WIDE;
      const path = (inner, out) => BABYLON.Curve3.CreateCatmullRomSpline([...inner, v3(over - 0.05, rail + 0.02, DEEP_Z + out), v3(over + 0.06, rail - 0.03, DEEP_Z + out), v3(at[0], 0, DEEP_Z + out), v3(at[0], at[1] + 0.42, DEEP_Z)], 6).getPoints();
      whole.tube(mats.rope, path([v3(0.3, seats.bench, DEEP_Z - 0.2)], 0), 0.014, 6);
      for (const [where, at] of Object.entries(SPOTS)) {
        const lead = createWorkshop(scene);
        const own = new BABYLON.TransformNode(`cuba-deep-lead-${where}`, scene);
        own.parent = node;
        lead.tube(mats.rubber, path([plugAt(at)], 0.07), 0.012, 5);
        lead.finish(own);
        leads[where] = own;
      }
    }
    whole.finish(node);
    node.setEnabled(false);
    return [name, node];
  }));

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
  const everyone = rower.meshes.length + lighter.meshes.length;

  /** O chateiro de pé no piso da popa, com o remo. */
  function standUp() {
    rower.sit(false);
    rower.stand(lit && filled ? 0.3 : 0.13, deck, -1.73);
    rower.face(PI + 0.25);
  }

  let drawn = '';
  let mode = '';
  let lit = false; // leva as suas luzes
  let filled = 0;  // parte cheia de peixe
  /** Põe o gerador e os cabos no sítio certo. */
  function arrange() {
    const spot = filled > 0 ? 'wet' : 'dry';
    for (const [name, node] of Object.entries(rigs)) node.setEnabled(lit && name === spot);
    for (const [name, node] of Object.entries(leads)) node.setEnabled(name === spot);
    lamps.plug(spot);
  }
  let sunk = '';
  let alone = false; // só o chateiro, sem ninguém a ajudar
  return {
    root,
    lamps,
    half: 2.45, // m, da ponta ao meio
    /** Donde parte o cabo de reboque, amarrado em voltas no bico da proa. */
    bow: tie.at,
    /** Por onde sai o cabo da que vem atrás: por cima da borda da popa, ao lado da forquilha. */
    stern,
    /** Leva outra atrás: vê-se o cabo dela a bordo. */
    hitched(on) { towLine.setEnabled(on); },
    /** sets: 0 sem gerador nem luzes; 1 com os seus; 2 com os da outra cuba também. leds: leva as luzes da borda. */
    rig(sets, leds = true) {
      const on = sets > 0;
      around.setEnabled(on && leds);
      spare.setEnabled(sets > 1);
      lit = on;
      arrange();
    },
    /** Parte cheia de peixe, de 0 a 1. */
    fill(share) {
      if (share === filled) return;
      filled = share;
      arrange();
      if (mode) this.pose(mode.split(' ')[0]);
    },
    seats,
    /** Onde vai cada luz, na borda: { x, y, z, side }. */
    spots,
    /** A luz do fundo: '' não vai nesta cuba, 'stowed' arrumada, 'sunk' dentro de água; on: acesa. */
    sink(where, on) {
      const key = `${where}${on}`;
      if (key === sunk) return;
      sunk = key;
      for (const [name, node] of Object.entries(deep)) node.setEnabled(name === where);
      bulb.emissiveColor.set(on ? 0.75 : 0, on ? 1 : 0, on ? 0.85 : 0);
    },
    /**
     * Onde vai cada um dos dois, com o peso ao meio. 'tow': a reboque, os dois no banco, lado a lado, ou um em cada borda se o gerador lá vai. 'post': fixa, um sentado
     * e o outro nas luzes. 'row': o chateiro à ginga e o outro no banco. 'ferry': o outro na ponta da proa, a dar lugar.
     */
    pose(next) {
      const working = next === 'post' && lit;
      const heap = lit || filled ? Math.max(0, 0.48 * filled - 0.18) : 0; // m a que pisam, enterrados no peixe
      const key = `${next} ${working}${alone}${lit}${heap.toFixed(2)}`;
      if (key === mode) return;
      mode = key;
      drawn = '';
      const crowded = lit && !filled; // o gerador ocupa o banco
      const tend = (man) => {
        man.sit(false);
        man.stand(filled ? -0.3 : 0.1, floor + heap, filled ? -0.9 : 0.06);
        man.face(filled ? PI : 0);
        if (filled) man.reach(v3(-0.2, deck + 0.72, -1.4), v3(-0.46, deck + 0.7, -1.4), 0.3);
        else man.reach(v3(-0.1, seats.bench + 0.7, 0.47), v3(0.22, seats.bench + 0.7, 0.47), 0.12);
      };
      lighter.holder.scaling.setAll(alone ? 0 : 1);
      if (working && alone) tend(rower);
      else if (next === 'tow' || next === 'post') {
        if (crowded) rower.rest(-edge, seats.rail, SIDE_Z, PI / 2);
        else rower.rest(alone ? 0 : -0.33, seats.bench, seats.benchZ, alone ? 0 : 0.5);
      }
      else standUp();
      if (working) tend(lighter);
      else if (next === 'ferry') lighter.rest(0, seats.rail, 1.9, PI);
      else if (crowded) lighter.rest(edge, seats.rail, SIDE_Z, -PI / 2);
      else if (next === 'row') lighter.rest(0, seats.bench, seats.benchZ, 0);
      else lighter.rest(0.33, seats.bench, seats.benchZ, -0.5);
      men.sync(0, everyone);
    },
    /** Quantos vão nela: um ou dois. */
    staff(n) { alone = n < 2; },
    /** Os homens só lá estão no mar. */
    man(on) { men.mesh.setEnabled(on); },
    /** Ginga: stroke é o vaivém do remo, em rad; null: remo fora de água, a reboque. */
    scull(stroke) {
      const pose = stroke === null ? 'up' : stroke.toFixed(2);
      if (pose === drawn) return;
      drawn = pose;
      const swing = stroke === null ? 0 : 0.34 * Math.sin(stroke);
      const twist = stroke === null ? 0 : 0.7 * Math.cos(stroke);
      oar.position.z = NOTCH[2] + (stroke === null ? STOWED : 0);
      oar.rotation.set(stroke === null ? 0.02 : -DIP, swing, twist);
      const hand = (along) => BABYLON.Vector3.TransformCoordinates(v3(0, 0, along), BABYLON.Matrix.RotationYawPitchRoll(swing, oar.rotation.x, 0)).add(v3(...NOTCH));
      if (stroke === null && /^(tow|post)/.test(mode)) return; // sentado
      if (stroke === null) rower.reach(v3(0.4, deck + 0.8, -1.83), v3(-0.14, deck + 0.8, -1.87), 0.04); // de folga
      else rower.reach(hand(0.8), hand(0.54), 0.1);
      men.sync(0, rower.meshes.length);
    },
  };
}
