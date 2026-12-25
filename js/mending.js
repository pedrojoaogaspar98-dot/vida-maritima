// O quintal da lobá em dia de conserto: a rede aberta no chão, com o rombo a fechar, ou o guincho em cima dos cavaletes.
import { boatMaterials, buildWinchUnit, createWorkshop } from './arte.js';
import { createWorker } from './crew.js';
import { fuseParts } from './puppets.js';
import { FLOOR, spot } from './loba.js';

const NET = { west: 1.2, east: 12, south: -11.2, north: -1.6 }; // rede aberta, nas medidas da lobá
const HOLE = { x: 5.6, z: -6.6, wide: 1.5, deep: 1.05 };
const BENCH = { x: 4.4, z: -5.2, y: 0.62 };
const MEN = 7;
const { PI } = Math;
const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** Distância ao meio do rombo; 1 é a beira dele inteiro. */
const holeAt = (x, z) => Math.hypot((x - HOLE.x) / HOLE.wide, (z - HOLE.z) / HOLE.deep) * (1 + 0.13 * Math.sin(5 * Math.atan2(z - HOLE.z, x - HOLE.x)));
/** Pano deitado, com pregas moles; à volta do rombo está esticado. */
const clothAt = (x, z) => {
  const loose = Math.max(0, Math.min(1, (holeAt(x, z) - 1) / 0.8));
  return 0.14 + loose * (0.05 * Math.sin(x * 1.9 + Math.sin(z * 0.8) * 1.4) + 0.045 * Math.sin(z * 2.3 + x * 0.6) + 0.03 * Math.sin(x * 4.1 - z * 3.3));
};

function buildSpreadNet(scene, parent) {
  const boat = boatMaterials(scene);
  const node = new BABYLON.TransformNode('mending-net', scene);
  node.parent = parent;
  const shop = createWorkshop(scene);
  const [columns, rows] = [48, 42];
  const at = (c, r) => {
    const x = NET.west + ((NET.east - NET.west) * c) / columns + 0.25 * Math.sin(r * 0.5) + 0.12 * Math.sin(r * 1.7);
    const z = NET.south + ((NET.north - NET.south) * r) / rows + 0.2 * Math.sin(c * 0.45);
    return [x, z];
  };
  // Faixa verde junto às boias, preto e bordô, como a rede que vai na arte.
  const color = (r, core) => {
    const [thread, shade] = r > rows - 5 ? ['#4f9a58', '#2c5c35'] : r < 14 ? ['#8a2f3c', '#471820'] : ['#4a4d55', '#1d1f24'];
    return BABYLON.Color3.FromHexString(core ? shade : thread);
  };
  const cloth = (material, lift, core) => {
    const [positions, indices, normals, colors, uvs] = [[], [], [], [], []];
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= columns; c++) {
        const [x, z] = at(c, r);
        positions.push(...spot(x, clothAt(x, z) + lift, z).asArray());
        const tone = color(r, core);
        colors.push(tone.r, tone.g, tone.b, 1);
        uvs.push(x * 1.6, z * 1.6);
        if (r < rows && c < columns) {
          const i = r * (columns + 1) + c;
          indices.push(i, i + 1, i + columns + 1, i + 1, i + columns + 2, i + columns + 1);
        }
      }
    }
    BABYLON.VertexData.ComputeNormals(positions, indices, normals);
    if (normals[1] < 0) normals.forEach((n, i) => { normals[i] = -n; });
    const mesh = new BABYLON.Mesh('spread', scene);
    Object.assign(new BABYLON.VertexData(), { positions, indices, normals, colors, uvs }).applyToMesh(mesh);
    mesh.material = material;
    mesh.parent = node;
    mesh.isPickable = false;
    return mesh;
  };
  const under = boat.netCore.clone('mending-core');
  under.backFaceCulling = false;
  cloth(under, 0, true);
  cloth(boat.net, 0.012, false);

  // Boias de um lado e chumbo do outro.
  const edge = (r, lift) => Array.from({ length: columns + 1 }, (_, c) => {
    const [x, z] = at(c, r);
    return spot(x, clothAt(x, z) + lift, z);
  });
  const corks = edge(rows, 0.05);
  shop.tube(boat.rope, corks, 0.016, 5);
  corks.forEach((p, i) => {
    if (i % 2) return;
    const float = shop.sphere(i % 9 === 4 ? boat.white : boat.yellow, 0.16, p.asArray(), 5);
    float.scaling.x = 1.5;
  });
  const leads = edge(0, 0.04);
  shop.tube(boat.rope, leads, 0.014, 5);
  leads.forEach((p, i) => { if (i % 2) shop.sphere(boat.lead, 0.08, p.asArray(), 3); });
  shop.finish(node);

  // Rombo: a areia à vista, com fios soltos à volta. Fecha à medida que se remenda.
  const gap = new BABYLON.Mesh('hole', scene);
  const ring = 40;
  const points = [spot(HOLE.x, 0.2, HOLE.z).asArray()];
  for (let i = 0; i < ring; i++) {
    const angle = (i / ring) * 2 * PI;
    const far = 1 / (1 + 0.13 * Math.sin(5 * angle)) + (i % 2 ? 0.05 : -0.04);
    const [x, z] = [HOLE.x + Math.cos(angle) * HOLE.wide * far, HOLE.z + Math.sin(angle) * HOLE.deep * far];
    points.push(spot(x, clothAt(x, z) + 0.035, z).asArray());
  }
  const middle = points[0];
  middle[1] = points.slice(1).reduce((sum, p) => sum + p[1], 0) / ring;
  const data = new BABYLON.VertexData();
  data.positions = points.flatMap((p) => p.map((n, axis) => n - middle[axis]));
  data.indices = Array.from({ length: ring }, (_, i) => [0, 1 + i, 1 + ((i + 1) % ring)]).flat();
  data.normals = points.flatMap(() => [0, 1, 0]);
  data.applyToMesh(gap);
  gap.position.set(...middle);
  const sand = new BABYLON.StandardMaterial('mending-sand', scene);
  sand.diffuseColor = BABYLON.Color3.FromHexString('#d9bf8b');
  sand.specularColor = BABYLON.Color3.Black();
  sand.backFaceCulling = false;
  gap.material = sand;
  gap.parent = node;
  gap.isPickable = false;
  return { node, gap };
}

function buildBench(scene, parent) {
  const boat = boatMaterials(scene);
  const node = new BABYLON.TransformNode('mending-winch', scene);
  node.parent = parent;
  const shop = createWorkshop(scene);
  for (const dz of [-0.75, 0.75]) {
    shop.box(boat.trim, [1.0, 0.1, 0.14], spot(BENCH.x, BENCH.y - 0.05, BENCH.z + dz).asArray());
    for (const dx of [-0.42, 0.42]) shop.box(boat.trim, [0.09, BENCH.y + 0.25, 0.09], spot(BENCH.x + dx, BENCH.y / 2 - 0.15, BENCH.z + dz).asArray(), [0, 0, dx * 0.3]);
  }
  // Pano no chão com chaves e uma peça tirada.
  shop.box(boat.sandbag, [1.3, 0.02, 0.8], spot(BENCH.x - 1.5, 0.03, BENCH.z - 0.1).asArray(), [0, 0.3, 0]);
  for (let i = 0; i < 4; i++) shop.box(boat.motorTrim, [0.05, 0.02, 0.34 - i * 0.04], spot(BENCH.x - 1.9 + i * 0.16, 0.06, BENCH.z - 0.2).asArray(), [0, 0.3 + i * 0.05, 0]);
  shop.cylinder(boat.metal, [0.24, 0.24, 0.07], spot(BENCH.x - 1.2, 0.08, BENCH.z + 0.05).asArray());
  shop.finish(node);
  const winch = buildWinchUnit(scene, boat);
  winch.node.parent = node;
  winch.node.position.copyFrom(spot(BENCH.x, BENCH.y + 0.03, BENCH.z));
  winch.node.rotation.y = -0.25;
  winch.node.scaling.setAll(0.7);
  return { node, drum: winch.drum };
}

export function createMending(scene, groundAt) {
  let yard = null; // só se faz no primeiro conserto
  let task = 'net';
  let clock = 0;
  let turning = 0;

  function furnish() {
    const root = new BABYLON.TransformNode('mending', scene);
    const men = Array.from({ length: MEN }, (_, i) => createWorker(scene, root, ['orange', 'bibBlue', 'blue', 'bibOrange'][i % 4], { wear: { simple: true, hat: ['#e9e3d2', '#2f8f4a', '#d9a322', '#22242a', '#b3261e', '#3f7fc0', '#e9e3d2'][i] } }));
    const crowd = fuseParts(scene, 'mending-men', men.flatMap((man) => man.meshes), root);
    yard = { root, men, crowd, spread: buildSpreadNet(scene, root), bench: buildBench(scene, root) };
  }

  /** Chão da lobá neste ponto: a areia tem altos e baixos. */
  const ground = (x, z) => groundAt(spot(x, 0, z).x, spot(x, 0, z).z) - FLOOR;

  /** Sentados à volta do rombo, a remendar com a agulha; dois esticam o pano. */
  function mendNet(k, busy) {
    yard.spread.gap.scaling.setAll(Math.max(0.001, 1 - k));
    yard.men.forEach((man, i) => {
      const standing = i >= 5;
      const angle = standing ? [4.75, 0.6][i - 5] : [0.15, 1.15, 2.05, 3.2, 5.5][i];
      const far = standing ? 2.3 : 1.45;
      const [x, z] = [HOLE.x + Math.cos(angle) * HOLE.wide * far, HOLE.z + Math.sin(angle) * HOLE.deep * (far + 0.15)];
      const turn = Math.atan2(HOLE.x - x, HOLE.z - z);
      const low = clothAt(x, z);
      const p = spot(x, low, z);
      man.holder.scaling.setAll(1);
      man.sit(!standing);
      man.face(turn);
      man.stand(p.x, p.y, p.z);
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      const point = (side, up, front) => v3(p.x + side * cos + front * sin, p.y + up, p.z - side * sin + front * cos);
      const beat = clock * 4.2 + i * 1.9;
      if (standing) man.reach(point(-0.24, 0.88, 0.32), point(0.24, 0.88 + (busy ? 0.03 * Math.sin(beat) : 0), 0.32), 0.18);
      else man.reach(point(-0.13, 0.42, 0.42), busy ? point(0.12 + 0.07 * Math.cos(beat), 0.46 + 0.11 * Math.sin(beat), 0.42) : point(0.13, 0.42, 0.42), 0.25);
    });
  }

  /** Dois a mexer no guincho, um a passar as ferramentas. */
  function mendWinch(k, busy, dt) {
    turning += ((k === 1 ? 5 : 0) - turning) * (1 - Math.exp(-1.5 * dt)); // consertado, volta a rodar
    yard.bench.drum.rotation.z += turning * dt;
    const places = [[-0.75, -0.35, PI / 2], [0.8, 0.25, -PI / 2], [-1.7, 0.75, 2.3]];
    yard.men.forEach((man, i) => {
      if (i >= places.length) {
        man.holder.scaling.setAll(0);
        return;
      }
      const [dx, dz, turn] = places[i];
      const [x, z] = [BENCH.x + dx, BENCH.z + dz];
      const p = spot(x, ground(x, z), z);
      man.holder.scaling.setAll(1);
      man.sit(false);
      man.face(turn);
      man.stand(p.x, p.y, p.z);
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      const point = (side, up, front) => v3(p.x + side * cos + front * sin, p.y + up, p.z - side * sin + front * cos);
      const beat = clock * 5 + i * 2;
      const swing = busy ? 0.08 * Math.sin(beat) : 0;
      if (i === 2) man.reach(point(-0.2, 0.95, 0.3), point(0.2, 0.95 + swing * 0.5, 0.3), 0.1);
      else man.reach(point(-0.15, 0.98, 0.42), point(0.16 + swing, 1.0 + swing * 0.6, 0.44), 0.3);
    });
  }

  function draw(k, busy, dt) {
    if (task === 'net') mendNet(k, busy);
    else mendWinch(k, busy, dt);
    yard.crowd.sync(0, yard.men.length * yard.men[0].meshes.length);
  }

  return {
    /** id: 'net' ou 'winch'. */
    show(id) {
      if (!yard) furnish();
      task = id;
      turning = 0;
      yard.root.setEnabled(true);
      yard.spread.node.setEnabled(id === 'net');
      yard.bench.node.setEnabled(id === 'winch');
      draw(0, false, 0);
    },
    hide() { yard?.root.setEnabled(false); },
    view(portrait) {
      const [eye, aim] = task === 'net'
        ? (portrait ? [spot(-3.6, 6.4, -6.9), spot(6.4, 0, -6.5)] : [spot(-1.6, 4.4, -8.2), spot(6.6, 0.4, -5.7)])
        : (portrait ? [spot(-1.6, 3.1, -6.6), spot(BENCH.x, 0.75, BENCH.z)] : [spot(-0.6, 2.4, -7.0), spot(BENCH.x + 0.2, 0.8, BENCH.z + 0.3)]);
      return { eye: eye.asArray(), aim: aim.asArray() };
    },
    /** k: conserto feito, de 0 a 1; busy: estão a trabalhar. */
    update(dt, k, busy) {
      clock += dt;
      draw(k, busy, dt);
    },
  };
}
