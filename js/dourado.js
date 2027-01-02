// Dourado: barco de transporte do peixe. Tem o casco da arte, um pouco menor e sem
// equipamento: só motor, combustível e areia. O interior fica livre para o peixe.
// Está na beira para a venda: a popa quase na areia, para descarregar sem ir à água funda, e a proa a
// flutuar, virada para o mar. Segura-o um cabo da popa a um poste. Na alagem é chamado, encosta à arte por
// bombordo, recebe o peixe e volta para a beira.
import {
  BALLAST, FLOAT_Y, FOOTREST, HOLD_Y, MOTOR_MOUNT, STERN_BEARING_Y, STERN_PLANK, boatMaterials, bowDeckY, buildBallast, buildBowFloor, buildHull, buildOutboard,
  buildStern, closestSection, createFuelHose, createWorkshop, crossPlank, paintHull, widthAt,
} from './arte.js';
import { createBoatman, createBoatmanAtHelm } from './crew.js';
import { createSwarm } from './catch.js';
import { buildStock } from './cargo.js';
import { DOURADO_HULL, createCubaWater } from './cubawater.js';
import { createEscort } from './escort.js';
import { restOnWaves } from './ocean.js';
import { settleTo, weighCuba, weighDourado } from './weight.js';
import { FULL_BOXES } from './fish.js';
import { createPile } from './pile.js';
import { STERN_HITCH, lashBow, lineAboard } from './lashing.js';
import { createRope, sagOf } from './ropes.js';
import { createUnloaders } from './salabardo.js';
import { rock } from './towing.js';

const SCALE = 0.9;       // tamanho face à arte
const HALF_LENGTH = 3.2; // m, pontos de apoio na água
const HALF_BEAM = 1.15;
const BOW_FLOOR_Z = 2.35; // o piso da proa vai daqui até ao pico: mais curto do que o da arte
const BENCH_Z = -0.5;    // banco atravessado, a meio do barco
const FORE_BENCH_Z = 1.1; // segundo banco, mais à proa
const ANCHOR = [-0.1, 3.08]; // x e z da âncora, em cima do piso da proa
const PLANK = { width: 0.34, thick: 0.05, aft: -4.12, fore: 2.5 }; // a madeira comprida de estibordo: do piso da proa à popa, numa peça só
const STERN_WALL = -2.98; // popa mais curta do que a da arte: a divisão recua até aos bidões
const BITT = { x: 0.9, foot: 1.265, z: -4.36, height: 0.3 }; // cabeços curtos da popa, um de cada lado
const STRAP_Z = -3.86;   // alças da borda onde os cabos do encalhe se amarram, à beira da tábua da popa
const HAULED = 1.012;    // comprimento do cabo para a distância, a encalhar: quase esticado
const JOINT = 0.24;      // parte do caminho até ao poste onde os dois cabos se juntam num só
const ROPE_RANGE = 220;  // m: de mais longe não se vê o cabo mexer
const DRAUGHT = 0.2;     // m, altura da origem do barco acima da areia quando a popa pousa
const PLAY = 0.5;        // m, folga até a areia o travar
// O que mexe o barco: a encosta da onda empurra-o, a ressaca puxa-o para o mar e o cabo segura-o.
const GRAVITY = 9.81;
const BACKWASH = 0.22;   // m/s²
const STRETCH = 7;       // 1/s², força do cabo quando estica
const DAMPING = 1.6;     // 1/s, o que o cabo esticado trava
const DRAG = 0.45;       // 1/s, ao comprido
const SIDE_DRAG = 1.3;   // 1/s, de lado a água resiste mais
const SIDE_HOLD = 0.35;  // 1/s², o lancheiro mantém-no a direito

// Viagem até à arte.
const ARRIVAL = 13;      // s, a vir de longe
const BRINGS = 4.2;      // m/s, mais ou menos, a vir encostar de ao pé da arte
const START = [-26, -85]; // m, de onde aparece, à popa da arte
const CRUISE = 7;        // m/s de volta à beira
const SCOPE = 13;         // m à frente da proa a que o cabo se perde de vista
const GONE = 170;        // m da arte: já se perdeu de vista
const AWAY = 26;         // m da arte: até aí afasta-se a direito, a caminho da beira
const BEHIND = [7, -14]; // m, da arte: numa rapa sem dourado, onde está o que faz as contas dele
const APART = { open: [36, -30], closed: [30, -30] }; // onde espera durante o lanço, a estibordo e fora do cerco
// O balanço dele, fora de ritmo com a arte: rad/s, e quanto amortece parado e a andar; proa: rad que ela levanta a andar; vaivem: rad, parado; puxao: rad por cada m/s² a arrancar ou a travar.
const ROCK = { roll: 1.9, pitch: 2.3, still: 0.2, going: 0.5, proa: 0.045, vaivem: 0.035, puxao: 0.03 };
const NEAR = 60;         // m da arte: daqui já vai direto encostar
const FISH = 520;        // peixes à vista por cima do monte
const BEACHED = -0.48;    // m da linha da popa do dourado ao meio da cuba: ela encalha de proa, já em cima da areia
const ON_SAND = 0.6;     // parte do afundamento com a popa quase na areia, que o segura
const ROWED = 4;         // m/s, no máximo, a cuba a chegar-se à arte
const OFFSHORE = 15;     // m da beira a que se começa a vê-lo encalhar
const JUMP = 8;          // m numa só imagem: mudou de sítio, não navegou
const HULL = { half: 4.45, beam: 1.36 }; // m, nas medidas da arte: meio comprimento e meia largura, contra outros barcos
const CREW_RANGE = 150;  // m: de mais longe não se vê quem está de pé

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** Casco com a pintura da arte, ainda sem nome. As cubas usam a mesma. */
const painted = new WeakMap();
export function hullMaterials(scene) {
  if (painted.has(scene)) return painted.get(scene);
  const mats = boatMaterials(scene);
  const hull = mats.hullRight.clone('dourado-hull');
  hull.diffuseTexture = paintHull(scene, 'dourado', 1024, { name: false });
  const iron = mats.metal.clone('dourado-iron');
  iron.diffuseColor = BABYLON.Color3.FromHexString('#4a5157');
  painted.set(scene, { ...mats, hullRight: hull, hullLeft: hull, iron });
  return painted.get(scene);
}

/** Ripas ao comprido, por dentro do casco, por cima das cavernas. */
export function buildBattens(shop, mats) {
  const sections = Array.from({ length: 24 }, (_, i) => closestSection(-4.2 + (7.6 * i) / 23));
  for (const side of [-1, 1]) {
    for (const drop of [0.24, 0.5]) {
      const strip = (dy) => sections.map((s) => v3(side * Math.max(0.01, widthAt(s, s.rail - drop + dy) - 0.14), s.rail - drop + dy, s.z));
      const back = (dy) => strip(dy).map((p) => v3(p.x + side * 0.06, p.y, p.z));
      for (const face of [[strip(0.045), strip(-0.045)], [strip(0.045), back(0.045)], [strip(-0.045), back(-0.045)]]) {
        shop.surface(mats.deck, face);
      }
    }
  }
}

/** A altura da madeira comprida de estibordo, pousada nos dois bancos, no piso da proa e na divisão da popa. */
function plankRise() {
  const [bench, bow] = [closestSection(BENCH_Z).rail - 0.02, bowDeckY(PLANK.fore)];
  return (z) => bench + ((bow - bench) * (z - BENCH_Z)) / (PLANK.fore - BENCH_Z);
}

/** Os salva-vidas do dourado, em cima do piso da proa. */
export const VESTS_SPOT = () => ({ kind: 'vests', at: [0.3, bowDeckY(2.66) + 0.02, 2.66], turn: 0.2 });

/** Uma só, contínua, encostada à borda direita e a acompanhar a curva dela. */
function buildSidePlank(shop, material, yAt) {
  const rows = Array.from({ length: 25 }, (_, i) => {
    const z = PLANK.aft + ((PLANK.fore - PLANK.aft) * i) / 24;
    const low = yAt(z) + 0.004;
    const out = widthAt(closestSection(z), low) - 0.08;
    return { out, inn: out - PLANK.width, low, top: low + PLANK.thick, z };
  });
  const line = (x, y) => rows.map((row) => v3(row[x], row[y], row.z));
  shop.surface(material, [line('inn', 'top'), line('out', 'top')]);
  shop.surface(material, [line('inn', 'low'), line('out', 'low')]);
  for (const x of ['inn', 'out']) shop.surface(material, [line(x, 'low'), line(x, 'top')]);
  for (const { out, inn, low, top, z } of [rows[0], rows.at(-1)]) shop.surface(material, [[v3(inn, low, z), v3(out, low, z)], [v3(inn, top, z), v3(out, top, z)]]);
}

/** Piso da proa, dois bancos atravessados, cada um com o pé ao centro e uma travessa por baixo, e as réguas do fundo. */
function buildWoodwork(shop, mats, plankAt) {
  buildBowFloor(shop, mats, BOW_FLOOR_Z);

  const bench = (z, y, depth) => {
    crossPlank(shop, mats.trim, mats, z, y, depth, 0.06);
    shop.box(mats.trim, [0.11, y - HOLD_Y, 0.11], [0, (y + HOLD_Y) / 2, z]);
    const low = (y + HOLD_Y) / 2;
    crossPlank(shop, mats.trim, mats, z, low, 0.06, 0.13);
  };
  bench(BENCH_Z, closestSection(BENCH_Z).rail - 0.05, 0.36);
  bench(FORE_BENCH_Z, plankAt(FORE_BENCH_Z) - 0.03, 0.3);

  // Réguas grossas ao comprido do fundo: uma ao meio e uma de cada lado, até onde o fundo tem largura.
  for (const [x, fore] of [[0, 2.2], [-0.48, 1.95], [0.48, 1.95]]) {
    const aft = STERN_WALL + 0.06;
    shop.box(mats.trim, [0.1, 0.06, fore - aft], [x, HOLD_Y + 0.03, (aft + fore) / 2]);
  }
}

/** Cabo largado num monte solto: voltas desiguais, umas por cima das outras. floorAt(x, z): onde pousa. */
function looseRope(shop, material, [cx, cz], [across, along], laps, radius, floorAt, seed) {
  const points = Array.from({ length: laps * 9 + 1 }, (_, i) => {
    const angle = (i / 9) * 2 * Math.PI;
    const size = 0.72 + 0.28 * Math.sin(i * 0.83 + seed);
    const x = cx + across * size * Math.cos(angle) + 0.05 * Math.sin(i * 0.37 + seed * 3);
    const z = cz + along * size * Math.sin(angle) + 0.05 * Math.sin(i * 0.29 + seed);
    return v3(x, floorAt(x, z) + radius + (i / 9 / laps) * radius * 2 * Math.sqrt(laps) + radius * (1 + Math.sin(i * 1.9 + seed)), z);
  });
  shop.tube(material, BABYLON.Curve3.CreateCatmullRomSpline(points, 3).getPoints(), radius, 6);
}

/** Os cabos largados a bombordo do piso da proa, cor de corda e verdes, e o amarelo em cima do saco de areia da popa. */
function buildLooseRopes(shop, mats) {
  const deck = (x, z) => bowDeckY(z);
  looseRope(shop, mats.rope, [-0.46, 2.72], [0.33, 0.3], 11, 0.024, deck, 1);
  looseRope(shop, mats.hawser, [-0.38, 2.6], [0.27, 0.18], 7, 0.016, (x, z) => deck(x, z) + 0.07, 4);
  const [x, y, z] = BALLAST[0];
  looseRope(shop, mats.yellow, [x + 0.04, z + 0.1], [0.17, 0.22], 6, 0.018, () => y + 0.1, 2);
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

/** Dois cabeços de madeira, bem curtos, em cima da borda da popa: o cabo do encalhe passa-lhes por fora. */
function buildBitts(shop, mats) {
  const { x, foot, z, height } = BITT;
  for (const side of [-1, 1]) {
    shop.cylinder(mats.trim, [0.13, 0.14, height], [side * x, foot + height / 2, z], [0, 0, 0], 14);
    shop.cylinder(mats.trim, [0.15, 0.17, 0.04], [side * x, foot + height, z], [0, 0, 0], 14);
  }
}

/** Onde os cabos do encalhe se amarram: a alça que abraça a borda, vista do meio dela. */
function strapAt(side) {
  const s = closestSection(STRAP_Z);
  return v3(side * (s.beam - 0.055), s.rail + 0.038, STRAP_Z);
}

/** Alça de cabo grosso à volta da borda, de cada lado da popa, com o nó por dentro e a ponta desfiada. */
function buildStraps(shop, mats) {
  const smooth = (points, steps) => BABYLON.Curve3.CreateCatmullRomSpline(points, steps).getPoints();
  for (const side of [-1, 1]) {
    const middle = strapAt(side);
    // Duas voltas encostadas: por cima, por fora, por baixo e por dentro da borda.
    for (const dz of [-0.035, 0.035]) {
      const round = Array.from({ length: 25 }, (_, i) => {
        const angle = (i / 24) * 2 * Math.PI;
        const square = (n) => Math.sign(n) * Math.abs(n) ** 0.5;
        return middle.add(v3(0.145 * square(Math.cos(angle)), 0.078 * square(Math.sin(angle)), dz + 0.012 * Math.sin(angle)));
      });
      shop.tube(mats.rope, round, 0.032, 8);
    }
    // Nó: três voltas curtas, apertadas umas contra as outras.
    const knot = middle.add(v3(-side * 0.19, -0.07, 0));
    for (const [tilt, dy] of [[0.5, 0.035], [-0.4, 0], [0.9, -0.03]]) {
      shop.ring(mats.rope, 0.09, 0.055, [knot.x, knot.y + dy, knot.z], [tilt, 0, side * 0.4], 12);
    }
    // Ponta desfiada: fios finos, a abrir para baixo.
    for (let i = 0; i < 9; i++) {
      const open = (i - 4) / 4;
      shop.tube(mats.rope, smooth([
        knot.add(v3(0, -0.03, open * 0.02)),
        knot.add(v3(-side * 0.03, -0.12, open * 0.05)),
        knot.add(v3(-side * (0.03 + 0.03 * Math.sin(i * 2.3)), -0.25 - 0.05 * Math.sin(i * 1.7), open * 0.1)),
      ], 4), 0.007, 4);
    }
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
 * Cabo grosso da popa: sai das duas alças da borda, passa por fora dos cabeços, junta-se num só e vai até ao poste.
 * Descai com a folga e pousa na água e na areia.
 */
function createSternCable(scene, mats, root, knot, length, surfaceAt) {
  const legs = [-1, 1].map((side) => ({ side, rope: createRope(scene, mats.rope, 0.036) }));
  const main = createRope(scene, mats.rope, 0.05);
  const splice = BABYLON.MeshBuilder.CreateSphere('cable-splice', { diameterX: 0.2, diameterY: 0.17, diameterZ: 0.2, segments: 6 }, scene);
  splice.material = mats.rope;
  splice.isPickable = false;
  const { z } = BITT;
  const [x, y] = [BITT.x + 0.115, BITT.foot + 0.06];
  /** held: onde os rabuteiros o seguram, enquanto encalha; null: amarrado no poste. */
  const draw = (held) => {
    const matrix = root.computeWorldMatrix(true);
    const onBoat = (point) => BABYLON.Vector3.TransformCoordinates(point, matrix);
    const cleats = legs.map(({ side }) => onBoat(v3(side * x, y, z)));
    const middle = BABYLON.Vector3.Center(...cleats);
    const end = held ?? knot;
    const far = BABYLON.Vector3.Distance(middle, end);
    const sag = sagOf(far, held ? far * HAULED : length);
    const at = (k, from) => {
      const point = BABYLON.Vector3.Lerp(middle, end, k);
      if (from) point.addInPlace(from.subtract(middle).scale(1 - k / JOINT));
      point.y -= 4 * sag * k * (1 - k);
      if (k > 0.02 && k < 0.99) point.y = Math.max(point.y, surfaceAt(point.x, point.z) + 0.04);
      return point;
    };
    legs.forEach(({ side, rope }, n) => rope.draw([
      onBoat(strapAt(side).add(v3(0, 0.12, 0))),
      ...Array.from({ length: 13 }, (_, i) => at((JOINT * i) / 12, cleats[n])),
    ]));
    main.draw(Array.from({ length: 25 }, (_, i) => at(JOINT + ((1 - JOINT) * i) / 24)));
    splice.position.copyFrom(at(JOINT));
  };
  return {
    draw,
    show(on) {
      for (const rope of [main, ...legs.map((leg) => leg.rope)]) rope.show(on);
      splice.setEnabled(on);
    },
  };
}

/**
 * stern: onde fica a popa, na água rasa. stake: o poste, na beira. A proa fica virada para o mar.
 * Numa rapa sem dourado (small), este barco não se vê: faz só as contas de quem recebe o peixe, e é uma das cubas que anda onde ele diz (ver tow.js).
 */
export function createDourado(scene, { stern, stake }, groundAt, ocean, motor) {
  const mats = hullMaterials(scene);
  const root = new BABYLON.TransformNode('dourado', scene);
  root.scaling.setAll(SCALE);

  const shop = createWorkshop(scene);
  buildHull(shop, mats, { sternWall: STERN_WALL, sternPlank: STERN_PLANK, bowWall: false });
  const drumShop = createWorkshop(scene);
  buildStern(shop, mats, { wide: true, drums: drumShop });
  buildBattens(shop, mats);
  const plankAt = plankRise();
  buildWoodwork(shop, mats, plankAt);
  buildSidePlank(shop, mats.deck, plankAt);
  buildBallast(shop, mats, BALLAST);
  buildBitts(shop, mats);
  buildStraps(shop, mats);
  buildLooseRopes(shop, mats);
  shop.finish(root);
  const drums = new BABYLON.TransformNode('dourado-drums', scene);
  drums.parent = root;
  drumShop.finish(drums);
  const { gear: vests } = buildStock(scene, root, { gear: [VESTS_SPOT()] });
  // A âncora e o cabo dela só estão no piso da proa enquanto não está fundeado.
  const stowed = new BABYLON.TransformNode('dourado-anchor', scene);
  stowed.parent = root;
  const bower = createWorkshop(scene);
  buildAnchor(bower, mats);
  bower.finish(stowed);
  const chain = createRope(scene, mats.rope, 0.034);
  const tie = lashBow(scene, root, mats, 0.034 / SCALE);
  const showChain = (on) => {
    chain.show(on);
    tie.node.setEnabled(on);
  };
  // O cabo do reboque: da alça de bombordo, por fora do cabeço e por cima da borda da popa.
  const towLine = lineAboard(scene, root, mats, [strapAt(-1).add(v3(0, 0.08, 0)), v3(-BITT.x - 0.115, BITT.foot + 0.06, BITT.z), v3(...STERN_HITCH.dourado)], 0.032 / SCALE);
  towLine.setEnabled(false);
  showChain(false);

  // Na beira tem o motor levantado e o lancheiro virado para terra; em viagem, o motor na água e a mão na cana.
  let [fitted, plugged] = [true, true]; // tem o motor montado; a mangueira está ligada
  const [landed, sailing] = [true, false].map((raised) => {
    const outboard = buildOutboard(scene, mats, { raised });
    outboard.node.parent = root;
    outboard.node.position.set(...MOTOR_MOUNT);
    for (const mesh of outboard.submerged) mesh.setEnabled(false);
    const hose = createFuelHose(scene, mats, root, outboard);
    const man = raised ? createBoatman(scene, root, v3(-0.1, STERN_BEARING_Y, STERN_WALL), SCALE)
      : createBoatmanAtHelm(scene, root, outboard.node, SCALE, FOOTREST);
    return {
      steer(rudder) {
        outboard.node.rotation.y = -rudder * 0.5;
        hose.follow();
        man.follow();
      },
      /** manned: com o lancheiro lá. */
      show(on = this.on, manned = this.manned ?? true) {
        Object.assign(this, { on, manned });
        outboard.node.setEnabled(on && fitted);
        hose.mesh.setEnabled(on && fitted && plugged);
        for (const mesh of man.meshes) mesh.setEnabled(on && manned);
      },
    };
  });
  sailing.show(false);
  motor.belongs(root, (on) => {
    fitted = on;
    landed.show();
    sailing.show();
  });
  const pile = createPile(createSwarm(scene, 'hold-fish', FISH), FISH, root);
  const men = createUnloaders(scene, root, 1 / SCALE, pile);
  let scooping = { k: 0, from: null };

  // Parado, o cabo está quase esticado e a popa aponta para o poste.
  let size = SCALE;
  let swell = 1;       // vezes que cresce na vista de cima, tanto como a arte. Só aparência
  let small = null;
  let aft = -BITT.z * size;
  const seaward = Math.atan2(stern.x - stake.x, stern.z - stake.z);
  const home = v3(0, 0, 0);
  const berthAt = () => home.set(stern.x + Math.sin(seaward) * aft, 0, stern.z + Math.cos(seaward) * aft);
  berthAt();
  const halfWidth = () => (small ? 1.4 * small.size.wide : 1.3 * size * swell);
  const reach = Math.hypot(stern.x - stake.x, stern.z - stake.z);
  const knot = buildStake(scene, mats, stake, groundAt);
  const length = Math.hypot(reach, knot.y - (BITT.foot + 0.06) * SCALE);
  const surfaceAt = (x, z) => Math.max(ocean.heightAt(x, z), groundAt(x, z));
  const support = { heightAt: (x, z) => Math.max(ocean.heightAt(x, z), groundAt(x, z) + DRAUGHT) }; // água ou areia
  const cable = createSternCable(scene, mats, root, knot, length, surfaceAt);

  const position = root.position.copyFrom(home);
  const speed = { x: 0, z: 0 };
  let heading = seaward;
  let [pitch, roll] = [0, 0];
  let mode = 'moored';  // alongside (ao lado da arte, na boia, a receber os homens), beaching (a encalhar), moored, anchored (fundeado ao largo, sem ninguém), escort (a seguir a arte), coming, beside, leaving, led (levado pelo embarque, ver loading.js)
  let tied = false;      // levado e preso ao poste da beira
  let host = null;      // () => { position, heading, side }: a arte e a que distância fica o casco dele
  let trip = 0;         // parte da viagem já feita
  let from = START;     // de onde vem encostar, visto da arte
  let away = false;     // já longe da arte, a caminho da beira
  let held = null;      // onde os rabuteiros seguram o cabo, a encalhar
  let spot = null;      // onde espera, durante o lanço
  let lance = '';       // '', 'open' ou 'closed': como está a rede da arte
  const ship = { x: 0, z: 0, heading: 0, speed: 0, rudder: 0 }; // ele a navegar (ver escort.js)
  const captain = createEscort(ship);
  const water = createCubaWater(scene, ocean, [DOURADO_HULL]);
  const sway = { roll: { at: 0, v: 0 }, pitch: { at: 0, v: 0 } };
  const shove = { x: 0, z: 0, off: { x: 0, z: 0 }, spin: 0, turned: 0 }; // m/s e m que outro casco o empurrou
  let traffic = []; // os barcos das outras rapas, para se desviar deles
  let was = null;       // onde estava na imagem anterior
  let knots = 0;        // m/s a que se mexe para a frente, amaciado
  let posts = [];       // as cubas largadas, para as contornar
  let berth = null;     // onde está fundeado: { x, z }
  let manned = false;   // fundeado, mas já com os homens dele
  let concealed = false; // na beira ou fundeado, com a arte tão longe que não se vê
  let time = 0;
  const settled = { at: 0, v: 0 }; // m que o peso o afunda, agora
  const cargo = { boxes: 0, net: 0 };
  const hull = { pace: 1, thirst: 1 }; // o que o casco estragado lhe tira (ver hulls.js)
  let weight = weighDourado(cargo);

  /** O dourado encalha de popa; uma cuba, de proa: vira-se ao contrário. */
  const bearing = () => heading + (small && (mode === 'moored' || mode === 'beaching') ? Math.PI : 0);

  function sail(next) {
    mode = next;
    if (small) return;
    const away = next !== 'moored';
    const idle = next === 'anchored';
    landed.show(!away || idle, !idle);
    sailing.show(away && !idle);
    stowed.setEnabled(!idle);
    showChain(idle);
    cable.show(!away || next === 'beaching');
  }

  /** Vem pela popa da arte e acaba paralelo a ela, a bombordo. */
  function approach(dt) {
    const arte = host();
    trip = Math.min(1, trip + dt / (from.seconds ?? ARRIVAL));
    const t = from.close && !small ? trip * trip * (3 - 2 * trip) : 1 - (1 - trip) ** 2; // de ao pé arranca devagar
    const x = -(arte.side + halfWidth());
    const along = (k) => {
      const u = 1 - k;
      return [u * u * from[0] + 2 * u * k * x + k * k * x, u * u * from[1] + 2 * u * k * -36 + k * k * -0.3];
    };
    const [here, next] = [along(t), along(Math.min(1, t + 0.01))];
    const [sin, cos] = [Math.sin(arte.heading), Math.cos(arte.heading)];
    position.x = arte.position.x + here[0] * cos + here[1] * sin;
    position.z = arte.position.z - here[0] * sin + here[1] * cos;
    const bend = t < 0.99 ? Math.atan2(next[0] - here[0], next[1] - here[1]) : 0;
    heading += wrap(arte.heading + bend - heading) * (from.close ? 1 - Math.exp(-2.5 * dt) : 1);
    sailing.steer(Math.max(-1, Math.min(1, -bend * 2)));
    if (trip === 1) mode = 'beside';
  }

  /** Um ponto visto da arte: side para estibordo, ahead para a proa. */
  function byArte([side, ahead]) {
    const arte = host();
    const [sin, cos] = [Math.sin(arte.heading), Math.cos(arte.heading)];
    return { x: arte.position.x + side * cos + ahead * sin, z: arte.position.z - side * sin + ahead * cos };
  }

  /** Encostado à arte, por bombordo. */
  function rideAlong() {
    const arte = host();
    Object.assign(position, byArte([-(arte.side + halfWidth() + (small?.apart ?? 0)), -0.3]));
    heading = arte.heading;
  }

  /** Como a arte vai, para ele a acompanhar. */
  const arteNow = () => {
    const { position: at, heading: way, speed = 0 } = host();
    return { x: at.x, z: at.z, heading: way, speed };
  };
  /** Força do motor e resposta ao leme, com o que leva e com o casco que tem. */
  const force = () => ({ pull: weight.pace * hull.pace, answer: weight.turn });
  const aboard = () => Object.assign(ship, { x: position.x, z: position.z, heading });
  function sailOn() {
    position.x = ship.x;
    position.z = ship.z;
    heading = ship.heading;
    sailing.steer(ship.rudder);
  }

  /** Acompanha a arte, por si; com a rede na água, espera afastado, ao sabor da corrente. */
  function escort(dt) {
    if (small) return void Object.assign(position, byArte(BEHIND)); // vai na cuba, a reboque da arte
    if (!lance) spot = null;
    else if (lance === 'open') {
      spot ??= byArte(APART.open);
      spot.x += ocean.current.x * dt;
      spot.z += ocean.current.z * dt;
    } else spot = byArte(APART.closed);
    aboard();
    captain.keep(dt, { arte: arteNow(), spot, shun: [...posts, ...traffic], swell, ...force(), top: weight.pace * hull.pace });
    sailOn();
  }

  /** Afasta-se a direito e depois dá a volta para a beira. */
  function depart(dt) {
    const arte = host();
    const far = Math.hypot(position.x - arte.position.x, position.z - arte.position.z);
    away ||= far > AWAY;
    aboard();
    captain.head(dt, away ? Math.atan2(home.x - position.x, home.z - position.z) : heading, CRUISE * weight.pace * hull.pace, force());
    sailOn();
    if (far < GONE && position.x < home.x - 12) return;
    land();
  }

  function land() {
    position.copyFrom(home);
    speed.x = speed.z = 0;
    heading = seaward;
    sail('moored');
  }

  /** O que outro casco lhe deu, a desfazer-se. Fundeado, a âncora trá-lo outra vez para o lugar. */
  function yieldTo(dt) {
    const held = mode === 'anchored';
    for (const axis of ['x', 'z']) {
      if (held) {
        shove.off[axis] += shove[axis] * dt;
        shove[axis] -= (0.9 * shove[axis] + 0.35 * shove.off[axis]) * dt;
      } else {
        shove.off[axis] = 0;
        shove[axis] *= Math.exp(-1.1 * dt);
        if (mode === 'escort' || mode === 'leaving') position[axis] += shove[axis] * dt;
      }
    }
    shove.turned += (shove.spin - 0.25 * shove.turned) * dt;
    shove.spin *= Math.exp(-1.2 * dt);
    if (!held) shove.turned = shove.spin = 0;
  }

  /** Fundeado, com a proa à vaga e a rondar devagar à volta da âncora. */
  function swing(dt) {
    time += dt;
    heading = -Math.PI / 2 + 0.2 * Math.sin(time * 0.11) + 0.05 * Math.sin(time * 0.37) + shove.turned;
    position.x = berth.x - Math.sin(heading) * 6 + shove.off.x;
    position.z = berth.z - Math.cos(heading) * 6 + shove.off.z;
    if (small) return;
    const bow = BABYLON.Vector3.TransformCoordinates(tie.at, root.computeWorldMatrix(true));
    const [x, z] = [bow.x + Math.sin(heading) * SCOPE, bow.z + Math.cos(heading) * SCOPE];
    const deep = v3(x, groundAt(x, z), z);
    chain.draw(Array.from({ length: 13 }, (_, i) => {
      const point = BABYLON.Vector3.Lerp(bow, deep, i / 12);
      point.y -= 1.2 * Math.sin((Math.PI * i) / 12);
      return point;
    }));
  }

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
    root,
    position,
    get called() { return mode === 'coming' || mode === 'beside'; },
    get moored() { return mode === 'moored'; },
    get beside() { return mode === 'beside'; },
    /** Anda no mar com a arte. */
    get escorting() { return mode === 'escort'; },
    get anchored() { return mode === 'anchored'; },
    /** Donde parte o cabo da âncora, no bico da proa. */
    bowKnot: tie.at,
    /** Parado, sem nada para fazer: na beira ou fundeado ao largo. */
    get resting() { return mode === 'moored' || mode === 'anchored'; },
    /** Pode ser chamado: está parado ou a seguir a arte. */
    get ready() { return this.resting || mode === 'escort'; },
    /** Os homens dele já embarcaram. */
    board() {
      if (mode !== 'anchored') return;
      manned = true;
      if (small) return;
      landed.show(false);
      sailing.show(true);
    },
    /** Com os bidões, os salva-vidas e a mangueira a bordo, ou tudo ainda em terra. */
    stock(on) {
      drums.setEnabled(on);
      vests.setEnabled(on);
      this.plug(on);
    },
    plug(on) {
      plugged = on;
      landed.show();
      sailing.show();
    },
    /** No embarque é a cena que diz onde ele está. raised: motor levantado; manned: com o lancheiro na cana; tied: preso ao poste da beira. */
    lead({ x, z, heading: way, rudder = 0, raised = false, manned: helm = true, tied: fast = false }) {
      if (mode !== 'led') sail('led');
      Object.assign(position, { x, z });
      heading = way;
      tied = fast;
      cable.show(tied);
      if (landed.on !== raised || sailing.on === raised || sailing.manned !== helm) {
        landed.show(raised, false);
        sailing.show(!raised, helm);
      }
      if (!raised && fitted) sailing.steer(rudder);
    },
    get led() { return mode === 'led'; },
    /** Fica fundeado aqui, até ao embarque. */
    anchor(spot) {
      berth = spot;
      manned = false;
      sail('anchored');
      swing(0);
    },
    /** Parado no mar, com o motor ao ralenti. */
    get still() { return mode === 'escort' && Math.abs(ship.speed) < 0.3; },
    get heading() { return heading; },
    /** A encalhar. */
    get beaching() { return mode === 'beaching'; },
    /** O nó do poste da beira, onde se amarra o cabo. */
    knot,
    /** Onde acaba o cabo que vem do barco: nas mãos dos rabuteiros, a encalhar, ou no poste. */
    get held() { return held ?? knot; },
    hold(point) { held = point; },
    /** Vai com a arte. close: já ao pé dela, à saída da boia; senão, sai da beira e vai ter com ela. */
    follow(arte, close) {
      host = arte;
      spot = null;
      const afloat = mode === 'anchored' && !small; // levanta âncora e vai ter com ela, a navegar
      sail('escort');
      if (small) return;
      if (!close || afloat) {
        Object.assign(ship, { x: position.x, z: position.z, heading, speed: 0 });
        return void captain.meet(arteNow());
      }
      swell = host().grow ?? 1;
      captain.place(arteNow(), swell);
      sailOn();
    },
    /** O casco, para as batidas (ver bump.js); null: agora não conta, ou é a cena que o leva. */
    get body() {
      if (small || concealed || !['anchored', 'escort', 'leaving', 'coming', 'beside', 'moored'].includes(mode)) return null;
      const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
      const loose = mode === 'escort' || mode === 'leaving';
      return {
        craft: root, kind: 'dourado', mine: true, x: position.x, z: position.z, heading, half: HULL.half * SCALE * swell, beam: HULL.beam * SCALE * swell, mass: 2.4 + 0.02 * cargo.boxes, fixed: !loose && mode !== 'anchored', busy: !loose && mode !== 'anchored',
        vx: sin * knots + shove.x, vz: cos * knots + shove.z, spin: loose ? captain.helm.spin : shove.spin,
        move(dx, dz) {
          position.x += dx;
          position.z += dz;
          if (loose) Object.assign(ship, { x: position.x, z: position.z });
          else Object.assign(shove.off, { x: shove.off.x + dx, z: shove.off.z + dz });
        },
        kick(vx, vz, spin) {
          const ahead = loose ? vx * sin + vz * cos : 0;
          ship.speed += ahead;
          shove.x += vx - sin * ahead;
          shove.z += vz - cos * ahead;
          if (loose) captain.helm.spin = Math.max(-0.9, Math.min(0.9, captain.helm.spin + spin));
          else shove.spin = Math.max(-0.5, Math.min(0.5, shove.spin + spin));
          sway.roll.v += Math.max(-1.1, Math.min(1.1, 0.32 * (vx * cos - vz * sin)));
        },
      };
    },
    /** Os barcos das outras rapas ao pé dele: [{ x, z, heading, half, vx, vz, room }]. */
    set traffic(list) { traffic = list; },
    /** As cubas largadas no mar: passa-lhes ao lado. */
    set shun(list) { posts = list.map(({ x, z }) => ({ x, z, room: 9 * swell })); },
    /** Como está a rede da arte: ver escort. */
    set lance(state) { lance = state; },
    /** Sem dourado nesta rapa: { pick, done, full, load, share, scoop }, as cubas que recebem o peixe (ver tow.js); null: há dourado. */
    get small() { return small; },
    /** Leva cubas a reboque: vê-se o cabo delas a bordo. */
    hitched(on) { towLine.setEnabled(on); },
    /** Vezes que se vê maior, na vista de cima. */
    get grow() { return swell; },
    set small(cubas) {
      small = cubas;
      size = small ? small.size.long : SCALE;
      if (small) root.scaling.set(small.size.wide, small.size.high, size);
      else root.scaling.setAll(size);
      aft = small ? BEACHED : -BITT.z * size;
      berthAt();
      root.setEnabled(!concealed && !small);
      if (small) {
        cable.show(false);
        showChain(false);
      } else sail(mode);
      if (mode === 'moored') position.copyFrom(home);
      this.setLoad(cargo.boxes);
    },
    /** A cuba encheu e há outra com lugar: troca-se. */
    swap() {
      small.done();
      this.call(host);
    },
    /** Homens do salabardo a bordo; não vão quando ele leva a rede. */
    unloaders: true,
    /** Chama-o para junto da arte; side: m do meio da arte até ao casco dele; done: parte da viagem já feita. */
    call(arte, done = 0) {
      host = arte;
      const { position: at, heading: way } = host();
      if (small) Object.assign(position, small.pick());
      const [dx, dz] = [position.x - at.x, position.z - at.z];
      const close = Boolean(small) || (mode === 'escort' && Math.hypot(dx, dz) < NEAR);
      from = close ? [dx * Math.cos(way) - dz * Math.sin(way), dx * Math.sin(way) + dz * Math.cos(way)] : [START[0] - host().side - halfWidth(), START[1]];
      from.close = close;
      if (small) from.seconds = Math.max(ARRIVAL, Math.hypot(dx, dz) / ROWED);
      else if (close) from.seconds = Math.max(ARRIVAL, (Math.hypot(from[0], from[1]) + 24) / BRINGS);
      trip = done;
      sail('coming');
    },
    /** Caixas que leva, conforme a cuba da rapa. */
    capacity: FULL_BOXES,
    /** Acabou de receber o peixe. Enquanto couber mais, continua com a arte, com as cubas dele; cheio, vai à beira vender. ashore: vai para a beira de qualquer maneira. */
    leave(ashore = false) {
      if (mode !== 'coming' && mode !== 'beside') return;
      if (small) { // o peixe fica na cuba, que segue com a arte
        small.done();
        return void sail('escort');
      }
      ship.speed = knots;
      captain.meet(arteNow());
      if (!ashore && cargo.boxes < this.capacity) return void sail('escort');
      away = false;
      mode = 'leaving';
    },
    /** Longe da costa não se vê o que lá ficou. */
    conceal(on) {
      if (on === concealed) return;
      concealed = on;
      if (small) return;
      root.setEnabled(!on);
      cable.show(!on && mode === 'moored');
      showChain(!on && mode === 'anchored');
    },
    /** Vai para a beira, com o peixe. */
    get leaving() { return mode === 'leaving'; },
    /** Já na beira, seguro pelo cabo. */
    land() { if (mode !== 'moored') land(); },
    /** Encosta à arte na boia, para os homens passarem para ele antes de irem para terra. */
    pickUp(arte) {
      host = arte;
      sail('alongside');
      sailing.steer(0);
      rideAlong();
    },
    /** A encalhar, de popa para a areia (uma cuba, de proa). k: de 0, ainda ao largo, a 1, já seguro pelo cabo. */
    beach(k) {
      if (k >= 1) return void this.land();
      if (mode !== 'beaching') sail('beaching');
      const out = OFFSHORE * (1 - k) ** 2;
      heading = seaward;
      position.x = home.x + Math.sin(seaward) * out;
      position.z = home.z + Math.cos(seaward) * out;
    },
    /** boxes: caixas de peixe a bordo. */
    setLoad(boxes) {
      cargo.boxes = boxes;
      weight = small ? { ...weighDourado({ boxes: 0, net: 0 }), sink: weighCuba(0, 0, small.share).sink } : weighDourado(cargo);
      if (small) small.load(boxes);
      pile.setLoad(small ? 0 : (boxes / this.capacity) * FULL_BOXES);
    },
    /** share: parte da rede que leva, a caminho do conserto. */
    setNet(share) {
      cargo.net = share;
      weight = weighDourado(cargo);
    },
    hull,
    /** Quanto gasta com o que leva e com o casco que tem, comparado com vazio e bom. */
    get burn() { return weight.burn * hull.thirst; },
    /** Quanto anda com o que leva e com o casco que tem, comparado com vazio e bom. */
    get speed() { return weight.pace * hull.pace; },
    /** m de peixe por cima do fundo, onde se tira com o salabardo na venda. */
    heap: () => (small ? small.heap : pile.topAt(-0.1, -0.35) - HOLD_Y),
    /** Volta do salabardo, k de 0 a 1; from: meio da cova, no mundo. */
    scoop(k, from) {
      scooping = { k, from };
      small?.scoop(k, from);
    },

    /** Retângulo sólido, com o cabo, para os outros barcos não o atravessarem. */
    collider: { minX: home.x - 4.6 * SCALE, maxX: stake.x, minZ: home.z - 1.9, maxZ: home.z + 1.9 },

    /** A flutuar: sobe, desce, balança e anda preso ao cabo. */
    update(dt) {
      yieldTo(dt);
      if (mode === 'moored') drift(dt);
      else if (mode === 'anchored') swing(dt);
      else if (mode === 'leaving') depart(dt);
      else if (mode === 'escort') escort(dt);
      else if (mode === 'alongside') rideAlong();
      else if (mode !== 'beaching' && mode !== 'led') approach(dt);
      const beside = mode === 'escort' || mode === 'coming' || mode === 'beside' || mode === 'leaving';
      const grown = !small && beside ? host().grow ?? 1 : 1; // no mar, com a arte; na beira e fundeado, do tamanho dele
      swell = beside ? swell + (grown - swell) * (1 - Math.exp(-4 * dt)) : 1;
      if (!small) root.scaling.setAll(size * swell);
      settleTo(settled, weight.sink * (mode === 'moored' && !small ? ON_SAND : 1), dt);
      const rest = restOnWaves(support, position, bearing(), (HALF_LENGTH * size * swell) / SCALE, (HALF_BEAM * size * swell) / SCALE);
      const follow = (from, to, rate) => from + (to - from) * (1 - Math.exp(-rate * dt));
      position.y = follow(position.y, rest.level + ((small ? small.size.float * small.size.high : FLOAT_Y * size) - settled.at) * swell, 8);
      // A navegar, o balanço é dele: as ondas, as curvas e o motor mexem-no como a uma mola; senão, só segue a água.
      const ease = 1 - Math.exp(-4 * dt);
      const going = was && dt > 0 && Math.hypot(position.x - was.x, position.z - was.z) < JUMP ? ((position.x - was.x) * Math.sin(heading) + (position.z - was.z) * Math.cos(heading)) / dt : 0;
      const before = knots;
      knots += (going - knots) * ease;
      was = { x: position.x, z: position.z };
      const free = !small && (mode === 'led' || mode === 'escort' || mode === 'leaving' || mode === 'coming');
      if (free) {
        time += dt;
        const quick = Math.min(1, Math.abs(knots) / 4);
        const calm = (ROCK.still + (ROCK.going - ROCK.still) * quick) * (1 + 0.5 * cargo.boxes / this.capacity);
        const lazy = ROCK.vaivem * (1 - 0.6 * quick) * (Math.sin(time * 0.93 + 1.7) + 0.5 * Math.sin(time * 0.57));
        const pull = dt > 0 ? Math.max(-1.5, Math.min(1.5, (knots - before) / dt)) : 0;
        roll = rock(sway.roll, rest.roll * 1.15 + lazy + (mode === 'coming' ? 0 : captain.helm.lean(knots)), ROCK.roll, calm, dt);
        pitch = rock(sway.pitch, rest.pitch - ROCK.proa * quick - ROCK.puxao * pull, ROCK.pitch, calm, dt);
      } else {
        pitch = follow(pitch, rest.pitch, 5);
        if (mode === 'anchored') roll = rock(sway.roll, rest.roll, ROCK.roll, ROCK.still * 2, dt);
        else {
          roll = follow(roll, rest.roll, 4);
          Object.assign(sway.roll, { at: roll, v: 0 });
        }
        Object.assign(sway.pitch, { at: pitch, v: 0 });
      }
      water.update(dt, [{ shown: !small && !concealed && (free || mode === 'beside'), cuba: root, heading, speed: knots, fish: cargo.boxes / this.capacity, size: swell }]);
      root.rotation.set(pitch, bearing(), roll);
      const inside = mode === 'coming' || mode === 'beside' || mode === 'moored' || mode === 'alongside' || mode === 'beaching'; // é aqui que está a cuba, e não a reboque
      ocean.moor(small && !inside ? { x: 1e6, z: 1e6, heading, scale: size, level: 0, pitch, roll } : { x: position.x, z: position.z, heading: bearing(), scale: size * swell, level: position.y / (size * swell), pitch, roll });
      if (small) return;
      pile.update(dt);
      const near = this.unloaders && mode !== 'led' && (mode !== 'anchored' || manned) && BABYLON.Vector3.Distance(scene.activeCamera.position, position) < CREW_RANGE;
      men.show(near);
      if (near) {
        const cova = scooping.k > 0 ? BABYLON.Vector3.TransformCoordinates(scooping.from, BABYLON.Matrix.Invert(root.computeWorldMatrix(true))) : null;
        men.update(dt, scooping.k, cova, mode === 'beside');
      }
      if ((mode === 'moored' || mode === 'beaching' || (mode === 'led' && tied)) && BABYLON.Vector3.Distance(scene.activeCamera.position, position) < ROPE_RANGE) cable.draw(held);
    },
  };
}
