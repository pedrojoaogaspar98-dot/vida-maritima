// Os barcos das outras rapas, leves: a arte, o dourado e as cubas com o casco verdadeiro (as mesmas secções da nossa), cada um numa só malha e com a sua pintura. Cada rapa tem uma folha de tinta onde vão os cascos dela, com o nome e os dizeres.
import { FLOAT_Y, HOLD_Y, MID_RAIL, NET, RISE_Z, bowDeckY, closestSection, hullPoint, netTop, widthAt } from './arte.js';
import { createWorker } from './crew.js';
import { dice } from './rapas.js';
import { CUBA } from './weight.js';

const SHEET = { width: 1024, height: 512 };
const ROWS = { right: [0, 160], left: [160, 320], dourado: [320, 408], cuba0: [408, 452], cuba1: [452, 496], white: [500, 512] }; // px de cada pintura na folha
const [STERN_Z, TIP_Z] = [-4.5, 4.2];
const [STERN_WALL, BOW_WALL] = [-2.95, 0.75]; // as divisões da arte
const BULWARK = { height: 0.27, ramp: 0.21 };
const KEEL = -0.62;
const PLANKS = 7;
const { PI } = Math;

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const mixed = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
/** O meio do sítio branco da folha: quem não tem pintura desenhada fica com a cor de cada ponto. */
const WHITE = [0.5, 1 - (ROWS.white[0] + 6) / SHEET.height];

// ---------- A FORMA ----------
/** Junta peças de pontos, normais, cores e desenho numa só malha. */
function createClay() {
  const [positions, normals, colors, uvs, indices] = [[], [], [], [], []];
  const add = (points, faces, color, uv = null, normal = null, each = null) => {
    const first = positions.length / 3;
    const flat = points.flatMap((p) => [p.x, p.y, p.z]);
    const own = normal ?? [];
    if (!normal) BABYLON.VertexData.ComputeNormals(flat, faces, own);
    for (const n of flat) positions.push(n);
    for (const n of own) normals.push(n);
    points.forEach((_, i) => {
      colors.push(...(each ? [each[4 * i], each[4 * i + 1], each[4 * i + 2]] : color), 1);
      uvs.push(...(uv ? uv[i] : WHITE));
    });
    for (const n of faces) indices.push(n + first);
  };
  const clay = {
    add,
    /** Superfície por linhas de pontos, dos dois lados. uv(linha, coluna), de 0 a 1. */
    sheet(rows, color, uv = null) {
      const [across, count] = [rows[0].length, rows.length];
      const points = rows.flat();
      const faces = [];
      for (let r = 0; r < count - 1; r += 1) {
        for (let c = 0; c < across - 1; c += 1) {
          const n = r * across + c;
          faces.push(n, n + 1, n + across, n + 1, n + across + 1, n + across);
        }
      }
      const where = uv && rows.flatMap((row, r) => row.map((_, c) => uv(r / (count - 1), c / (across - 1))));
      add(points, faces, color, where);
      add(points, [...faces].reverse(), color, where);
    },
    box([w, h, d], [x, y, z], color, turn = 0) {
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      const at = (a, b, c) => v3(x + a * w * 0.5 * cos + c * d * 0.5 * sin, y + b * h * 0.5, z - a * w * 0.5 * sin + c * d * 0.5 * cos);
      for (const face of [
        [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]],
        [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
      ]) add(face.map((p) => at(...p)), [0, 2, 1, 0, 3, 2], color);
    },
    /** Uma forma do Babylon, já no lugar. */
    mesh(mesh, color) {
      mesh.bakeCurrentTransformIntoVertices();
      const [p, n] = [mesh.getVerticesData('position'), mesh.getVerticesData('normal')];
      const points = Array.from({ length: p.length / 3 }, (_, i) => v3(p[3 * i], p[3 * i + 1], p[3 * i + 2]));
      add(points, Array.from(mesh.getIndices()), color, null, Array.from(n));
      mesh.dispose();
    },
    tube(path, radius, color, tessellation = 5) { clay.mesh(BABYLON.MeshBuilder.CreateTube('part', { path, radius, tessellation }), color); },
    drum(size, [x, y, z], color, segments = 9) {
      const mesh = BABYLON.MeshBuilder.CreateCylinder('part', { diameterTop: size[0], diameterBottom: size[0], height: size[1], tessellation: segments });
      mesh.position.set(x, y, z);
      clay.mesh(mesh, color);
    },
    egg([w, h, d], [x, y, z], color, segments = 3) {
      const mesh = BABYLON.MeshBuilder.CreateSphere('part', { diameterX: w, diameterY: h, diameterZ: d, segments });
      mesh.position.set(x, y, z);
      clay.mesh(mesh, color);
    },
    /** change(ponto): para mudar a forma a tudo, como a borda direita da cuba. */
    finish(scene, name, material, change = null) {
      if (change) {
        for (let i = 0; i < positions.length; i += 3) {
          const p = change(positions[i], positions[i + 1], positions[i + 2]);
          [positions[i], positions[i + 1], positions[i + 2]] = p;
        }
        normals.length = 0;
        BABYLON.VertexData.ComputeNormals(positions, indices, normals);
      }
      const mesh = new BABYLON.Mesh(name, scene);
      Object.assign(new BABYLON.VertexData(), { positions, normals, colors, uvs, indices }).applyToMesh(mesh);
      Object.assign(mesh, { material, isPickable: false, early: name.startsWith('rapa-lid') ? 1 : 0 });
      return mesh;
    },
  };
  return clay;
}

/** Onde cai na folha um ponto desta pintura: k ao comprido, da popa à proa; t da quilha à borda. */
const inSheet = (row) => {
  const [from, to] = ROWS[row];
  return (k, t) => [k, 1 - (from + (1 - t) * (to - from)) / SHEET.height];
};

/** Casco aberto: fora, dentro, borda, popa, fundo e roda de proa. raised: com o salto da proa. motor: com o corte na popa. */
function buildHull(clay, { right, left, paint, raised = true, motor = true }) {
  const [, , inside] = paint.map(rgb);
  const trim = mixed(rgb(paint[0]), [0.05, 0.08, 0.12], 0.45);
  const floor = mixed(inside, [0.25, 0.25, 0.22], 0.35);
  const zs = Array.from({ length: 20 }, (_, i) => STERN_Z + ((TIP_Z - STERN_Z) * i) / 19);
  const sections = zs.map((z) => closestSection(Math.max(STERN_Z + 0.001, Math.min(TIP_Z - 0.001, z))));
  const lift = (z) => (raised ? BULWARK.height * clamp01((z - RISE_Z) / BULWARK.ramp) : 0);
  const point = (s, t, side, inset) => {
    const p = hullPoint(s, Math.min(t, 1), side, inset);
    if (t > 1) {
      const up = 0.06 + lift(s.z);
      p.y += up;
      p.z += up * clamp01((s.z - RISE_Z) / (TIP_Z - RISE_Z)) ** 1.5;
    }
    return p;
  };
  const heights = [0, 0.25, 0.25001, 0.5, 0.75, 1, 1.1];
  for (const side of [-1, 1]) {
    const at = inSheet(side > 0 ? right : left);
    for (const part of [heights.slice(0, 2), heights.slice(2)]) {
      const rows = part.map((t) => sections.map((s) => point(s, t, side, 0)));
      clay.sheet(rows, [1, 1, 1], (r, c) => at(c, Math.min(0.99, part[Math.round(r * (part.length - 1))] / 1.1)));
    }
    clay.sheet([0.25, 0.6, 1.1].map((t) => sections.map((s) => point(s, t, side, 0.07))), inside);
    const edge = (inward, y) => sections.map((s) => {
      const p = point(s, 1.1, side, 0);
      return v3(side * Math.max(0, Math.abs(p.x) + inward), p.y + y, p.z);
    });
    clay.sheet([edge(-0.16, 0.03), edge(0.05, 0.03)], trim);
    clay.sheet([edge(0.05, 0.03), edge(0.05, -0.07)], trim);
    clay.sheet([edge(-0.16, 0.03), edge(-0.16, -0.05)], trim);
    for (let z = -3.6; z < 3; z += 1.1) clay.tube([0.3, 0.65, 1].map((t) => hullPoint(closestSection(z), t, side, 0.09)), 0.04, inside, 4);
  }
  // A popa, direita; com motor, aberta ao meio.
  const stern = sections[0];
  const at = inSheet(right);
  const panel = [0, 0.25, 0.6, 1].map((t) => hullPoint(stern, t, 1));
  const cut = motor ? 0.4 : 0;
  const sill = motor ? 0.46 : stern.rail;
  for (const dz of [0, 0.09]) {
    const whole = dz ? inside : [1, 1, 1];
    const uv = dz ? null : (r, c) => at(0.02 + 0.1 * c, [0, 0.25, 0.6, 1][Math.round(r * 3)] * 0.9);
    if (!motor) clay.sheet(panel.map((p) => [v3(-p.x, p.y, p.z + dz), v3(p.x, p.y, p.z + dz)]), whole, uv);
    else {
      const low = panel.filter((p) => p.y < sill);
      const wide = BABYLON.Vector3.Lerp(panel[2].y < sill ? panel[2] : panel[1], panel[3], clamp01((sill - (panel[2].y < sill ? panel[2] : panel[1]).y) / (panel[3].y - (panel[2].y < sill ? panel[2] : panel[1]).y)));
      const rows = [...low, wide];
      clay.sheet(rows.map((p) => [v3(-p.x, p.y, p.z + dz), v3(p.x, p.y, p.z + dz)]), whole, dz ? null : (r, c) => at(0.02 + 0.1 * c, 0.1 + 0.5 * r));
      for (const side of [-1, 1]) clay.sheet([wide, panel[3]].map((p) => [v3(side * cut, p.y, p.z + dz), v3(side * p.x, p.y, p.z + dz)]), whole, dz ? null : (r, c) => at(0.02 + 0.1 * c, 0.6 + 0.3 * r));
    }
  }
  const width = stern.beam + 0.04 - cut;
  for (const side of motor ? [-1, 1] : [0]) clay.box([motor ? width : 2 * width, 0.1, 0.2], [side * (cut + width / 2), stern.rail + 0.04, stern.z + 0.05], trim);
  // O fundo, a dois níveis na arte.
  const bottom = (from, to, y) => {
    const part = Array.from({ length: 7 }, (_, i) => closestSection(from + ((to - from) * i) / 6));
    clay.sheet([-1, 0, 1].map((side) => part.map((s) => v3(side * widthAt(s, y), y, s.z))), floor);
  };
  bottom(-4.35, 2.95, HOLD_Y);
  // A roda de proa.
  const tip = point(sections.at(-1), 1.1, 1, 0);
  const foot = hullPoint(closestSection(3.3), 0, 1);
  const stem = [[tip.z + 0.17, tip.y + 0.06], [foot.z + 0.1, foot.y]];
  const heel = [[tip.z - 0.06, tip.y + 0.06], [foot.z - 0.02, foot.y + 0.1]];
  for (const side of [-1, 1]) clay.sheet([stem, heel].map((line) => line.map(([z, y]) => v3(side * 0.07, y, z))), trim);
  for (const line of [stem, [stem[0], heel[0]]]) clay.sheet([-1, 1].map((side) => line.map(([z, y]) => v3(side * 0.07, y, z))), trim);
  return { inside, trim, floor, plank: (z, y, depth) => clay.box([2 * (widthAt(closestSection(z), y) + 0.05), 0.06, depth], [0, y, z], trim) };
}

const wall = (clay, z, top, color) => {
  const s = closestSection(z);
  for (const dz of [-0.03, 0.03]) clay.sheet([HOLD_Y, (HOLD_Y + top) / 2, top].map((y) => [-1, 1].map((side) => v3(side * (widthAt(s, y) + 0.03), y, z + dz))), color);
};
const bowFloor = (clay, from, color) => {
  const part = Array.from({ length: 5 }, (_, i) => from + ((4 - from) * i) / 4);
  clay.sheet([-1, 1].map((side) => part.map((z) => v3(side * (widthAt(closestSection(z), bowDeckY(z)) + 0.02), bowDeckY(z), z))), color);
  clay.sheet([bowDeckY(from), bowDeckY(from) - 0.12].map((y) => [-1, 1].map((side) => v3(side * widthAt(closestSection(from), y), y, from))), color);
};

/** O motor, com a cana, e os seis bidões. */
function buildPower(clay, trim) {
  const [blue, pale, black] = ['#223f68', '#c9ced2', '#1b1b1c'].map(rgb);
  const z = STERN_Z - 0.02;
  clay.egg([0.44, 0.56, 0.6], [0, 1.02, z - 0.04], blue, 5);
  clay.box([0.3, 0.05, 0.62], [0, 0.8, z - 0.02], rgb('#b3261e'));
  clay.box([0.16, 0.95, 0.24], [0, 0.3, z - 0.1], blue);
  clay.box([0.3, 0.03, 0.44], [0, -0.3, z - 0.2], blue);
  clay.tube([v3(0, 0.95, z + 0.25), v3(0, 1.05, z + 0.85)], 0.028, black, 6);
  clay.box([0.34, 0.2, 0.12], [0, 0.52, z + 0.12], pale);
  for (const side of [-1, 1]) for (const [x, dz] of [[0.72, -4.02], [0.78, -3.56], [0.4, -3.3]]) clay.drum([0.38, 0.6], [side * x, HOLD_Y + 0.3, dz], rgb('#2a62a8'));
  for (const side of [-1, 1]) clay.box([0.5, 0.05, 0.34], [side * 0.72, 0.9, -4.22], trim);
}

/** A rede arrumada no meio, com as boias à popa e o chumbo à proa. */
function buildNet(clay, roll) {
  const [black, red, green] = [[0.07, 0.08, 0.09], [0.3, 0.09, 0.15], [0.13, 0.42, 0.3]];
  const main = roll() < 0.5 ? black : [0.09, 0.2, 0.13];
  const zs = Array.from({ length: 13 }, (_, i) => NET.from + ((NET.to - NET.from) * i) / 12);
  const heap = (x, z) => netTop(x, z) + 0.05 * Math.sin(9 * z + 5 * x);
  for (let i = 0; i < 12; i += 1) {
    const rows = [zs[i], zs[i + 1]].map((z) => Array.from({ length: 9 }, (_, c) => {
      const x = (c / 4 - 1) * (widthAt(closestSection(z), 0.7) - 0.02);
      return v3(x, Math.abs(x) > 1.1 ? heap(x, z) - 0.25 : heap(x, z), z);
    }));
    clay.sheet(rows, mixed(i < 2 ? green : i > 4 && i < 8 ? red : main, [0.5, 0.5, 0.5], 0.06 * (i % 2)));
  }
  const float = roll() < 0.6 ? rgb('#f2b51d') : rgb('#e8e2cf');
  for (let i = 0; i < 20; i += 1) {
    const [x, z] = [((i % 7) / 6 - 0.5) * 2, NET.from + 0.18 + 0.2 * Math.floor(i / 7)];
    clay.egg([0.2, 0.15, 0.13], [x, heap(x, z) + 0.06, z], float);
  }
}

function buildMast(clay, color) {
  const z = 2.05;
  const foot = bowDeckY(z);
  for (const side of [-1, 1]) clay.tube([v3(side * 0.2, foot, z), v3(side * 0.09, foot + 2.35, z)], 0.032, color);
  for (const [half, y] of [[0.17, 0.75], [0.14, 1.4], [0.5, 1.9], [0.46, 2.37]]) clay.tube([v3(-half, foot + y, z), v3(half, foot + y, z)], 0.024, color);
  clay.tube([v3(0, foot + 2.3, z), v3(0, foot + 2.85, z)], 0.016, color);
  const rope = rgb('#b99a63');
  for (const to of [v3(0, bowDeckY(3.8), 3.8), v3(-0.6, foot, 1.75), v3(0.6, foot, 1.75)]) clay.tube([v3(0, foot + 2.3, z), to], 0.011, rope, 4);
}

function buildArte(scene, rapa, material) {
  const clay = createClay();
  const paint = rapa.paints[0];
  const roll = dice(0.13 + rapa.id / 41);
  const { inside, trim, plank } = buildHull(clay, { right: 'right', left: 'left', paint });
  wall(clay, STERN_WALL, 0.95, inside);
  wall(clay, BOW_WALL, 0.98, inside);
  plank(STERN_WALL, 0.98, 0.34);
  plank(BOW_WALL, 1, 0.24);
  plank(-3.95, 0.93, 0.32);
  bowFloor(clay, 1.75, trim);
  plank(2.7, bowDeckY(2.7) + 0.3, 0.3);
  buildPower(clay, trim);
  const net = createClay();
  buildNet(net, roll);
  buildMast(clay, mixed(rgb(['#8a4b2c', '#3b5a7a', '#6c7377'][rapa.id % 3]), [0, 0, 0], 0.1));
  // O guincho, a lona e a caixa dos cabos.
  clay.box([0.5, 0.42, 0.5], [0.72, 1.22, 1.0], rgb('#1f5c9c'));
  clay.egg([0.3, 0.34, 0.3], [0.72, 1.42, 0.72], rgb('#8d959a'), 4);
  clay.egg([0.62, 0.5, 0.7], [0.66, 1.3, 1.62], rgb('#22365a'), 5);
  clay.box([0.6, 0.4, 0.55], [-0.56, 1.2, 1.95], rgb('#2a62a8'));
  clay.egg([0.5, 0.16, 0.46], [-0.56, 1.42, 1.95], rgb('#2f9e4f'), 4);
  // A mangueira da borda, a bombordo, e os pneus do outro lado.
  const rail = (z, out) => v3(-(closestSection(z).beam - 0.05 + out), closestSection(z).rail + 0.12, z);
  clay.tube(Array.from({ length: 8 }, (_, i) => rail(-4.3 + (i * 5.8) / 7, 0)), 0.09, [0.07, 0.07, 0.07], 6);
  for (const z of [-2.6, -0.4, 1.3]) {
    const tyre = BABYLON.MeshBuilder.CreateTorus('part', { diameter: 0.5, thickness: 0.16, tessellation: 10 });
    tyre.rotation.set(0, 0, PI / 2);
    tyre.position.set(closestSection(z).beam + 0.08, closestSection(z).rail - 0.32, z);
    clay.mesh(tyre, [0.1, 0.1, 0.1]);
  }
  clay.egg([0.42, 0.42, 0.42], [-0.7, 1.24, STERN_WALL], rgb('#e2641f'), 5);
  return [clay.finish(scene, 'rapa-arte', material), net.finish(scene, 'rapa-net', material)];
}

function buildDourado(scene, rapa, material) {
  const clay = createClay();
  const { inside, trim, plank } = buildHull(clay, { right: 'dourado', left: 'dourado', paint: rapa.paints[1] });
  wall(clay, -3.05, 0.95, inside);
  plank(-3.05, 0.98, 0.34);
  plank(-3.95, 0.93, 0.32);
  plank(-1.1, 1.08, 0.34);
  plank(0.9, 1.08, 0.3);
  bowFloor(clay, 2.3, trim);
  buildPower(clay, trim);
  const s = (z) => widthAt(closestSection(z), 1.1) - 0.25;
  clay.sheet([0, 0.24].map((w) => [-3, -1, 1, 2.6].map((z) => v3(s(z) - w, z > 1.5 ? bowDeckY(z) + 0.05 : 1.13, z))), trim);
  clay.tube([v3(0.05, bowDeckY(2.5) + 0.1, 2.5), v3(0.05, bowDeckY(3.3) + 0.1, 3.3)], 0.04, [0.3, 0.32, 0.34], 6);
  clay.egg([0.66, 0.16, 0.6], [-0.3, bowDeckY(2.9) + 0.06, 2.9], rgb('#b99a63'), 4);
  return clay.finish(scene, 'rapa-dourado', material);
}

/** O casco da cuba: baixo, de borda direita. */
function buildCuba(scene, rapa, index, material, lit) {
  const clay = createClay();
  const { trim, plank } = buildHull(clay, { right: `cuba${index}`, left: `cuba${index}`, paint: rapa.paints[2 + index], raised: false, motor: false });
  const deck = (from, to) => {
    const part = Array.from({ length: 4 }, (_, i) => closestSection(from + ((to - from) * i) / 3));
    clay.sheet([-1, 1].map((side) => part.map((s) => v3(side * (widthAt(s, 0.66) + 0.02), 0.66, s.z))), trim);
  };
  deck(-4.22, -2.4);
  deck(2.5, 3.7);
  plank(1.12, 1.02, 0.34);
  const level = (x, y, z) => [x * CUBA.wide, (y > KEEL ? KEEL + ((y - KEEL) * (MID_RAIL - KEEL)) / (closestSection(Math.max(STERN_Z, Math.min(TIP_Z, z))).rail - KEEL) : y) * CUBA.high, z * CUBA.long];
  if (lit) { // o gerador no banco e as luzes na borda, quatro de cada lado
    clay.box([0.7, 0.5, 0.55], [0, 1.35, 1.12], rgb('#b3261e'));
    for (const z of LAMPS) for (const side of [-1, 1]) clay.box([0.16, 0.2, 0.24], [side * (closestSection(z).beam + 0.02), 1.36, z], [0.94, 0.92, 0.84]);
  }
  return clay.finish(scene, 'rapa-cuba', material, level);
}
const LAMPS = [-2.7, -0.95, 0.8, 2.4];
/** Onde estão as luzes de uma cuba, no casco dela. */
export const CUBA_LIGHTS = () => LAMPS.flatMap((z) => [-1, 1].map((side) => v3(side * (closestSection(z).beam + 0.04) * CUBA.wide, 1.34 * CUBA.high, z * CUBA.long)));

// ---------- A PINTURA ----------
/** Um bordo: a cor, a faixa, o fundo e o que o tempo lhe fez. */
function paintSide(ctx, [y0, y1], [hull, band, , bottom], wear, roll) {
  const [w, h] = [SHEET.width, y1 - y0];
  const y = (k) => y0 + k * h;
  const fill = (color, from, to) => { ctx.fillStyle = color; ctx.fillRect(0, y(from), w, (to - from) * h); };
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y0, w, h);
  ctx.clip();
  fill(hull, 0, 1);
  fill(band, 0.08, 0.2);
  fill(bottom, 0.62, 1);
  fill(band, 0.55, 0.6);
  // Remendos: tábuas pintadas noutra altura, com outro tom.
  for (let i = 0; i < Math.round(1 + 6 * wear); i += 1) {
    const plank = Math.floor(roll() * PLANKS) / PLANKS;
    ctx.globalAlpha = 0.25 + 0.5 * roll() * wear;
    ctx.fillStyle = ['#8a8f86', '#5f7f93', '#a98d62', '#d8d2bf', '#47575f'][Math.floor(roll() * 5)];
    ctx.fillRect(roll() * w, y(plank), w * (0.05 + 0.13 * roll()), h / PLANKS);
  }
  // Desbotada: mais clara ao sol, com escorridos e madeira à vista.
  ctx.globalAlpha = 0.34 * wear;
  fill('#d9d3c0', 0, 0.6);
  for (let i = 0; i < 240; i += 1) {
    ctx.globalAlpha = (0.05 + 0.3 * roll()) * (0.3 + 0.7 * wear);
    ctx.fillStyle = roll() < 0.5 ? '#3a3027' : '#e9e2d0';
    ctx.fillRect(roll() * w, y(roll()), 3 + roll() * 34, 1 + roll() * 2);
  }
  for (let i = 0; i < 60 * wear; i += 1) {
    ctx.globalAlpha = 0.25 + 0.45 * roll();
    ctx.fillStyle = ['#8b6a47', '#6f5238', '#a58560'][Math.floor(roll() * 3)];
    ctx.fillRect(roll() * w, y(Math.floor(roll() * PLANKS) / PLANKS) + roll() * 4, 4 + roll() * 26, 2 + roll() * h * 0.06);
  }
  for (let i = 0; i < 26 * wear; i += 1) {
    ctx.globalAlpha = 0.12 + 0.2 * roll();
    ctx.fillStyle = '#5a3a24';
    ctx.fillRect(roll() * w, y(0.1 + 0.3 * roll()), 2, h * (0.15 + 0.3 * roll()));
  }
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#1a2026';
  for (let i = 0; i <= PLANKS; i += 1) ctx.fillRect(0, y(i / PLANKS) - 0.7, w, 1.5);
  ctx.globalAlpha = 1;
  ctx.restore();
}

const isPale = (hex) => rgb(hex).reduce((sum, v) => sum + v, 0) > 1.75;

/** A folha de tinta de uma rapa, com o nome na amura e os dizeres para a popa, só na arte. */
function paintSheet(scene, rapa) {
  const texture = new BABYLON.DynamicTexture(`rapa-${rapa.id}`, SHEET, scene, true);
  const ctx = texture.getContext();
  const roll = dice(0.31 + rapa.id / 53);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, SHEET.width, SHEET.height);
  for (const [row, n] of [['right', 0], ['left', 0], ['dourado', 1], ['cuba0', 2], ['cuba1', 3]]) paintSide(ctx, ROWS[row], rapa.paints[n], rapa.wear[n], roll);
  const ink = isPale(rapa.paints[0][0]) ? '#1d2b45' : '#f4efdf';
  const face = ['italic bold', 'bold', '900'][rapa.id % 3];
  const font = ['Georgia, serif', 'sans-serif', 'Impact, sans-serif'][rapa.id % 3];
  for (const row of ['right', 'left']) {
    const [from, to] = ROWS[row];
    const write = (text, k, t, size, most) => {
      ctx.save();
      ctx.translate(k * SHEET.width, from + t * (to - from));
      if (row === 'left') ctx.scale(-1, 1);
      ctx.fillStyle = ink;
      ctx.globalAlpha = 1 - 0.35 * rapa.wear[0];
      ctx.font = `${face} ${size}px ${font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 0, most);
      ctx.restore();
    };
    write(rapa.name, 0.7, 0.38, 42, 300);
    write(rapa.words, 0.27, 0.38, 27, 320);
  }
  texture.update();
  texture.anisotropicFilteringLevel = 4;
  return texture;
}

// ---------- A GENTE ----------
/** roupa, x, y, z e para onde olha. O primeiro leva o motor. */
const CREWS = {
  arte: [['mate', 0.55, 1.0, -4.05, -0.3], ['orange', 0.2, 1.33, 2.7, 0], ['blue', 1.22, 1.26, -2.1, -1.5], ['bibOrange', -1.18, 1.3, -1.2, 1.5], ['bibBlue', 1.24, 1.26, -0.3, -1.5], ['orange', -0.5, 1.12, -2.8, 0.2], ['blue', -1.12, 1.3, 0.5, 1.6], ['bibOrange', 0.25, 1.13, 0.72, 3.0]],
  dourado: [['boatman', 0.55, 1.0, -4.05, -0.3], ['blue', -0.5, 1.13, -1.1, 0.2], ['bibOrange', 0.45, 1.13, -1.1, -0.2], ['orange', -0.3, 1.13, 0.9, 3.1]],
  cuba0: [['bibBlue', 0.1, 0.8, -1.55, 0]],
  cuba1: [['orange', 0.1, 0.8, -1.55, 0], ['blue', -0.5, 0.66, 0.3, 1.5]],
};
function buildCrew(scene, kind, material) {
  const clay = createClay();
  for (const [outfit, x, y, z, turn] of CREWS[kind]) {
    const node = new BABYLON.TransformNode('crew-rapa', scene);
    const worker = createWorker(scene, node, outfit, { wear: { simple: true } });
    worker.rest(x, y, z, turn);
    for (const mesh of node.getChildMeshes(false)) {
      if (mesh.scaling.x > 0.5) {
        const matrix = mesh.computeWorldMatrix(true);
        const [p, n, c] = ['position', 'normal', 'color'].map((data) => mesh.getVerticesData(data));
        const count = p.length / 3;
        const points = Array.from({ length: count }, (_, i) => BABYLON.Vector3.TransformCoordinates(v3(p[3 * i], p[3 * i + 1], p[3 * i + 2]), matrix));
        const normals = Array.from({ length: count }, (_, i) => BABYLON.Vector3.TransformNormal(v3(n[3 * i], n[3 * i + 1], n[3 * i + 2]), matrix).normalize().asArray()).flat();
        clay.add(points, Array.from(mesh.getIndices()), [1, 1, 1], null, normals, c);
      }
    }
    node.dispose();
  }
  return clay.finish(scene, `rapa-crew-${kind}`, material);
}

/** O peixe dentro de um barco: um monte de prata, baixo e comprido. */
function buildFish(scene, material) {
  const clay = createClay();
  const roll = dice(0.77);
  const zs = Array.from({ length: 9 }, (_, i) => -2.7 + (4.6 * i) / 8);
  const top = (x, z) => 0.95 - 0.16 * x * x - 0.035 * z * z + 0.06 * (roll() - 0.5);
  clay.sheet(zs.map((z) => Array.from({ length: 7 }, (_, c) => {
    const x = (c / 3 - 1) * (widthAt(closestSection(z), 0.8) - 0.06);
    return v3(x, top(x, z), z);
  })), [0.62, 0.69, 0.75]);
  for (let i = 0; i < 90; i += 1) {
    const [x, z] = [(roll() - 0.5) * 1.9, -2.5 + 4.2 * roll()];
    clay.box([0.07, 0.04, 0.3], [x, top(x, z) + 0.03, z], roll() < 0.5 ? [0.86, 0.9, 0.94] : [0.36, 0.45, 0.55], roll() * PI);
  }
  return clay.finish(scene, 'rapa-fish', material);
}

/** O tampo invisível que não deixa a água entrar no desenho do casco: pinta só a distância, antes do mar. */
function buildLid(scene, kind, material) {
  const clay = createClay();
  const zs = Array.from({ length: 12 }, (_, i) => STERN_Z + 0.03 + ((TIP_Z - STERN_Z - 0.06) * i) / 11);
  const cuba = kind === 'cuba';
  const lift = (z) => (cuba ? 0 : BULWARK.height * clamp01((z - RISE_Z) / BULWARK.ramp) * 0.7);
  const rail = (z) => (cuba ? MID_RAIL : closestSection(z).rail) - 0.02 + lift(z);
  clay.sheet([-1, 1].map((side) => zs.map((z) => v3(side * closestSection(z).beam, rail(z), z))), [1, 1, 1]);
  return clay.finish(scene, `rapa-lid-${kind}`, material, cuba ? (x, y, z) => [x * CUBA.wide, y * CUBA.high, z * CUBA.long] : null);
}

/** Medidas de cada barco, na arte do jogador a valer 1: meio comprimento, meia largura, onde está a proa, altura a que flutua e pontos de apoio na água. */
export const SHAPES = {
  arte: { half: 4.45, beam: 1.36, bow: [0, 1.95, 4.3], stern: [-0.9, 1.3, -4.6], float: FLOAT_Y, rest: [3.6, 1.3] },
  dourado: { half: 4.45, beam: 1.36, bow: [0, 1.95, 4.3], stern: [-0.9, 1.3, -4.6], float: FLOAT_Y, rest: [3.6, 1.3] },
  cuba: { half: 2.5, beam: 0.88, bow: [0, 0.6, 2.42], stern: [-0.3, 0.68, -2.6], float: CUBA.float * CUBA.high, rest: [1.9, 0.9] },
};
/** O dourado é um pouco menor do que a arte da mesma rapa. */
export const DOURADO_SIZE = 0.9;

/** Faz os barcos quando são precisos e guarda-os. */
export function createCraftYard(scene) {
  const sheets = new Map();
  const shared = new Map();
  const once = (map, key, make) => {
    if (!map.has(key)) map.set(key, make());
    return map.get(key);
  };
  const painted = (rapa) => once(sheets, rapa, () => {
    const material = new BABYLON.StandardMaterial(`rapa-${rapa.id}`, scene);
    material.diffuseTexture = paintSheet(scene, rapa);
    material.specularColor = new BABYLON.Color3(0.05, 0.05, 0.05);
    return material;
  });
  const skin = () => once(shared, 'skin', () => Object.assign(new BABYLON.StandardMaterial('rapa-crew', scene), { specularColor: new BABYLON.Color3(0.06, 0.06, 0.06) }));
  const lidMaterial = () => once(shared, 'lid', () => Object.assign(new BABYLON.StandardMaterial('rapa-lid', scene), { disableColorWrite: true, disableLighting: true, backFaceCulling: false }));
  /** Uma forma igual para todas: uma cópia leve da primeira. */
  const copyOf = (key, build, parent) => {
    const first = once(shared, key, () => {
      const mesh = build();
      mesh.setEnabled(false);
      return mesh;
    });
    const copy = first.createInstance(key);
    Object.assign(copy, { parent, isPickable: false });
    return copy;
  };
  // Primeiro estes barcos, depois o tampo e só depois o mar; o resto fica pela ordem de sempre, que a rede da água pede (ver seine.js).
  const sea = scene.getMeshByName('ocean');
  const rank = (part) => {
    const mesh = part.getMesh();
    return mesh === sea ? 2 : mesh.early ?? 3;
  };
  scene.setRenderingOrder(0, (a, b) => rank(a) - rank(b));
  return {
    /** Outra praia: as cores e os nomes destas já não servem. */
    clear() {
      for (const material of sheets.values()) {
        material.diffuseTexture.dispose();
        material.dispose();
      }
      sheets.clear();
    },
    /** k: a luz que chega a esta rapa, de 0 a 1: de noite, longe, é só um vulto. */
    shade(rapa, k) { sheets.get(rapa)?.diffuseColor.set(k, k, k); },
    /** kind: arte, dourado, cuba0 ou cuba1. Devolve { root, crew }; lit: a cuba leva gerador e luzes. */
    build(rapa, kind, lit = false) {
      const root = new BABYLON.TransformNode(`rapa-${rapa.id}-${kind}`, scene);
      const material = painted(rapa);
      const [body, net = null] = [kind === 'arte' ? buildArte(scene, rapa, material) : kind === 'dourado' ? buildDourado(scene, rapa, material) : buildCuba(scene, rapa, Number(kind.at(-1)), material, lit)].flat();
      for (const part of [body, net]) if (part) part.parent = root;
      const lid = kind.startsWith('cuba') ? 'cuba' : 'arte';
      const copyLid = copyOf(`rapa-lid-${lid}`, () => buildLid(scene, lid, lidMaterial()), root);
      const crew = copyOf(`rapa-crew-${kind}`, () => buildCrew(scene, kind, skin()), root);
      crew.setEnabled(false);
      // O peixe que leva, e que cresce com ele.
      const fish = kind === 'arte' ? null : copyOf('rapa-fish', () => buildFish(scene, skin()), root);
      if (fish && lid === 'cuba') fish.scaling.set(CUBA.wide, CUBA.high, CUBA.long);
      fish?.setEnabled(false);
      return {
        root, body, crew, lid: copyLid, fish,
        /** k: parte da rede que ainda está a bordo. */
        stow(k) {
          net.scaling.y = 0.15 + 0.85 * k;
          net.position.y = NET.base * 0.85 * (1 - k);
        },
        /** k: parte cheia de peixe. */
        fill(k) {
          if (!fish) return;
          fish.setEnabled(k > 0.02);
          fish.position.y = -0.55 * (1 - Math.min(1, k)) * (lid === 'cuba' ? CUBA.high : 1);
        },
      };
    },
  };
}
