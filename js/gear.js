// Materiais da arte que se preparam antes de sair: rede, argolas, artinida, cabo da caixa, sujidade da
// borracha e cabos do mastro. Cada um tem dois estados, desarrumado (0) e pronto (1), e passa de um ao outro.
import {
  FLOOR_Y, HOSE, NET, NET_HOLDS, GUN, SEINE, WORK_RAIL, buildShackle, createWorkshop, gunBar, netTop, portRail,
} from './arte.js';

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, k) => a + (b - a) * k;
const curve = (points, steps) => BABYLON.Curve3.CreateCatmullRomSpline(points, steps).getPoints();
const lengthOf = (path) => path.reduce((sum, p, i) => (i ? sum + BABYLON.Vector3.Distance(path[i - 1], p) : 0), 0);
/** Número ao acaso entre -1 e 1, sempre o mesmo para a mesma semente. */
const chance = (seed) => {
  const r = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return (r - Math.floor(r)) * 2 - 1;
};

/** O mesmo caminho com este número de pontos, a distâncias iguais. */
function resample(path, count) {
  const step = lengthOf(path) / (count - 1);
  const out = [path[0]];
  let [i, walked] = [1, 0];
  while (out.length < count - 1 && i < path.length) {
    const gap = BABYLON.Vector3.Distance(path[i - 1], path[i]);
    const need = step * out.length - walked;
    if (need <= gap) out.push(BABYLON.Vector3.Lerp(path[i - 1], path[i], gap ? need / gap : 0));
    else {
      walked += gap;
      i++;
    }
  }
  while (out.length < count) out.push(path[path.length - 1]);
  return out;
}

/* ---------- Cabos que mudam de forma ---------- */

/** Vários cabos numa só malha. set(i, caminho) muda um deles; flush() mostra as mudanças. */
export function createStrands(scene, root, material, radius, paths, sides = 6) {
  const starts = [];
  let total = 0;
  for (const path of paths) {
    starts.push(total);
    total += path.length * sides;
  }
  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const indices = [];
  paths.forEach((path, s) => {
    for (let i = 0; i < path.length - 1; i++) {
      for (let c = 0; c < sides; c++) {
        const [a, b] = [starts[s] + i * sides + c, starts[s] + i * sides + ((c + 1) % sides)];
        indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
  });

  const set = (s, path) => {
    let across = null;
    for (let i = 0; i < path.length; i++) {
      const [before, after] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
      const along = after.subtract(before);
      if (along.lengthSquared() < 1e-10) along.set(0, 0, 1);
      along.normalize();
      // A base roda o mínimo de um ponto para o outro, para o cabo não torcer.
      across ??= Math.abs(along.y) < 0.9 ? BABYLON.Vector3.UpReadOnly : BABYLON.Vector3.RightReadOnly;
      const side = across.subtract(along.scale(BABYLON.Vector3.Dot(across, along)));
      if (side.lengthSquared() < 1e-6) side.copyFrom(BABYLON.Vector3.Cross(along, v3(0.3, 0.5, 0.8)));
      across = side.normalize();
      const other = BABYLON.Vector3.Cross(along, across);
      for (let c = 0; c < sides; c++) {
        const angle = (c / sides) * 2 * Math.PI;
        const n = across.scale(Math.cos(angle)).add(other.scale(Math.sin(angle)));
        const at = (starts[s] + i * sides + c) * 3;
        normals.set([n.x, n.y, n.z], at);
        positions.set([path[i].x + n.x * radius, path[i].y + n.y * radius, path[i].z + n.z * radius], at);
      }
    }
  };
  paths.forEach((path, s) => set(s, path));

  const mesh = new BABYLON.Mesh('gear-strands', scene);
  const data = new BABYLON.VertexData();
  Object.assign(data, { positions, normals, indices });
  data.applyToMesh(mesh, true);
  mesh.material = material;
  mesh.parent = root;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  return {
    mesh,
    set,
    flush() {
      mesh.updateVerticesData('position', positions);
      mesh.updateVerticesData('normal', normals);
    },
  };
}

/* ---------- Rede ---------- */

/** Onde fica um ponto da rede quando ela está desarrumada: aos altos e baixos. */
function mess(p) {
  // As pontas não saem de onde estão presas.
  const hold = Math.min(...NET_HOLDS.map((h) => Math.hypot(p.x - h.x, p.y - h.y, p.z - h.z)));
  const w = smooth(clamp01(hold / 0.6));
  const k = clamp01((p.z - NET.from) / (NET.to - NET.from));
  const up = clamp01((p.y - FLOOR_Y) / 0.4);
  return v3(
    p.x * (1 - 0.3 * w) + w * 0.24 * Math.sin(p.z * 3.1 + 0.6),
    Math.max(FLOOR_Y + 0.01, p.y + w * up * (0.17 * Math.sin(p.x * 3.1 + p.z * 2.6) + 0.09 * Math.sin(p.x * 6.3 - p.z * 4.7) - 0.12 * k)),
    Math.min(NET.to + 0.02, p.z + 0.16 * w * k * Math.sin(p.x * 3 + 2)),
  );
}

/** Topo da rede arrumada, já do lado certo do barco. */
const pileTop = (x, z) => netTop(-x, Math.max(NET.from, Math.min(NET.to, z)));

function createNet(meshes) {
  const parts = meshes.map((mesh) => {
    const neat = Float32Array.from(mesh.getVerticesData('position'));
    const neatNormals = Float32Array.from(mesh.getVerticesData('normal'));
    const messy = new Float32Array(neat.length);
    for (let i = 0; i < neat.length; i += 3) messy.set(mess(v3(neat[i], neat[i + 1], neat[i + 2])).asArray(), i);
    const messyNormals = new Float32Array(neat.length);
    BABYLON.VertexData.ComputeNormals(messy, mesh.getIndices(), messyNormals);
    const [positions, normals] = [neat.slice(), neatNormals.slice()];
    mesh.setVerticesData('position', positions, true);
    mesh.setVerticesData('normal', normals, true);
    mesh.alwaysSelectAsActiveMesh = true;
    return { mesh, neat, neatNormals, messy, messyNormals, positions, normals };
  });
  /** A arrumação corre da popa para a proa. */
  const shareAt = (t, z) => smooth(clamp01(t * 1.7 - 0.7 * clamp01((z - NET.from) / (NET.to - NET.from))));
  return {
    shareAt,
    set(t) {
      for (const { mesh, neat, neatNormals, messy, messyNormals, positions, normals } of parts) {
        for (let i = 0; i < neat.length; i += 3) {
          const k = shareAt(t, neat[i + 2]);
          for (let n = i; n < i + 3; n++) {
            positions[n] = messy[n] + (neat[n] - messy[n]) * k;
            normals[n] = messyNormals[n] + (neatNormals[n] - messyNormals[n]) * k;
          }
        }
        mesh.updateVerticesData('position', positions);
        mesh.updateVerticesData('normal', normals);
      }
    },
  };
}

/* ---------- Argolas ---------- */

const RING = { diameter: 0.12, thickness: 0.016 };
const HANG = 0.036; // m do meio da argola à barra da pistola, donde ela pende
const STROP_POINTS = 80;

/** Cabo de duas braças largado ao acaso por cima do monte, do chumbo até à argola. */
function looseStrop(knot, eye, i) {
  const layer = 0.02 + 0.012 * (i % 4);
  const within = (n, low, high) => {
    const span = high - low;
    const t = (((n - low) % (2 * span)) + 2 * span) % (2 * span);
    return low + (t > span ? 2 * span - t : t);
  };
  return fitLength((spread) => {
    const points = [knot];
    for (let n = 1; n <= 6; n++) {
      const along = BABYLON.Vector3.Lerp(knot, eye, n / 7);
      points.push(v3(
        within(along.x + 0.08 + spread * chance(i * 9.7 + n), -0.5, 0.55), 0,
        within(along.z + spread * 1.3 * chance(i * 9.7 + n + 40), NET.from + 0.8, NET.to - 0.3),
      ));
    }
    const path = curve([...points, eye], 13);
    return path.map((at, n) => {
      if (n === 0 || n === path.length - 1) return n ? eye : knot;
      if (n < 3 || n > path.length - 4) return v3(at.x, pileTop(at.x, at.z) + 0.06, at.z);
      return v3(at.x, pileTop(at.x, at.z) + layer - 0.045 * Math.max(0, Math.sin(at.z * 18 + at.x * 3)), at.z);
    });
  });
}

/** Quanto deste ponto do cabo está pousado na rede; o resto sobe até à pistola. */
const onNet = (n) => clamp01((STROP_POINTS - 1 - n) / 9);

/** Cabo da mesma argola quando ela está na pistola: a folga fica pousada na beira da rede. */
function rackStrop(knot, eye, i) {
  const edge = v3(-0.86, 0, eye.z);
  return fitLength((spread) => {
    const points = [knot];
    for (let n = 1; n <= 5; n++) {
      const along = BABYLON.Vector3.Lerp(knot, edge, n / 5);
      points.push(v3(
        Math.max(-0.92, Math.min(0.2, along.x + spread * 0.5 * chance(i * 5.3 + n + 30))), 0,
        Math.max(NET.from + 0.85, Math.min(NET.to - 0.15, along.z + spread * 0.7 * chance(i * 5.3 + n))),
      ));
    }
    const pile = curve(points, 9).map((at, n) => (n ? v3(at.x, pileTop(at.x, at.z) + 0.02 + 0.008 * (i % 4), at.z) : knot));
    const last = pile[pile.length - 1];
    return [...pile, ...curve([last, v3(eye.x + 0.2, eye.y - 0.05, mix(last.z, eye.z, 0.7)), eye], 8).slice(1)];
  });
}

/** Procura o desalinho que gasta exatamente o comprimento do cabo. */
function fitLength(lay) {
  let [low, high] = [0, 1.5];
  while (lengthOf(lay(high)) < SEINE.strop && high < 6) high *= 1.15;
  for (let n = 0; n < 12; n++) {
    const middle = (low + high) / 2;
    if (lengthOf(lay(middle)) < SEINE.strop) low = middle; else high = middle;
  }
  return resample(lay(low), STROP_POINTS);
}

function createRings(scene, root, mats, knots, net) {
  const model = BABYLON.MeshBuilder.CreateTorus('gear-ring', { diameter: RING.diameter, thickness: RING.thickness, tessellation: 14 }, scene);
  model.material = mats.motorTrim;
  /** Desfaz a arrumação só para quem está em cima da rede. */
  const onPile = (path, share, weight = () => 1) => path.map((p, n) => {
    const w = (1 - share) * weight(n) * clamp01((NET.to + 0.3 - p.z) / 0.3);
    return w > 0 ? BABYLON.Vector3.Lerp(p, mess(p), w) : p;
  });

  const rings = knots.map((knot, i) => {
    const wobble = (n) => Math.sin(i * n + n);
    const z = mix(NET.from + 0.5, NET.to - 0.3, i / (knots.length - 1)) + 0.03 * wobble(2.3);
    const x = -0.02 - 0.2 * ((i % 3) - 1) - 0.05 * wobble(1.9);
    const loose = v3(x, pileTop(x, z) + 0.035, z);
    const turn = [0.3 * wobble(4.7), 0.7 * wobble(3.1)];
    const stacked = gunBar(mix(...GUN.rings, i / (knots.length - 1))).add(v3(0.004 * wobble(1.3), -HANG, 0));
    const mesh = i ? model.createInstance('gear-ring') : model;
    mesh.parent = root;
    mesh.isPickable = false;
    const eyeOf = (at) => at.add(v3(RING.diameter / 2, 0.008, 0));
    const rackEye = (at) => at.add(v3(0.05, -0.04, 0));
    return { mesh, knot, loose, turn, stacked, eyeOf, rackEye, pile: looseStrop(knot, eyeOf(loose), i), rod: rackStrop(knot, rackEye(stacked), i) };
  });
  const paths = rings.map((ring) => ring.pile);
  const end = gunBar(GUN.tip - 0.08).add(v3(0, -HANG, 0));
  const strops = createStrands(scene, root, mats.hawser, 0.009, paths, 5);

  let gone = 0;
  let height = 1;
  return {
    meshes: [...rings.map((ring) => ring.mesh), strops.mesh],
    /** Argolas que já foram à água, com os seus cabos; saem primeiro as da popa. left: monte que ainda há a bordo. */
    /** A arrumá-las: só estas é que ainda não saíram do molho. */
    show(count) {
      if (count === gone) return;
      gone = count;
      rings.forEach((ring, i) => ring.mesh.setEnabled(i < rings.length - count));
    },
    leave(count, left, loose) {
      if (count === gone && (!loose || Math.abs(left - height) < 0.02)) return;
      gone = count;
      height = left;
      rings.forEach((ring, i) => {
        const away = i >= rings.length - count;
        ring.mesh.setEnabled(!away);
        if (loose) {
          // Alada: cai solta em cima do monte, que ainda está a crescer.
          const low = (p) => v3(p.x, FLOOR_Y + (p.y - FLOOR_Y) * left, p.z);
          const at = low(mess(ring.loose));
          ring.mesh.position.copyFrom(at);
          ring.mesh.rotation.set(...ring.turn, 0);
          strops.set(i, onPile(ring.pile, 0).map((p) => (away ? at : low(p))));
          return;
        }
        strops.set(i, ring.rod.map((p, n) => {
          if (away) return ring.rackEye(ring.stacked);
          const low = onNet(n);
          return low ? v3(p.x, mix(p.y, FLOOR_Y + (p.y - FLOOR_Y) * left, low), p.z) : p;
        }));
      });
      strops.flush();
    },
    /** t: argolas na pistola, uma a uma; netTime: quanto da rede já está arrumado. */
    set(t, netTime) {
      if (t === 0 && gone === rings.length) return; // estão todas no molho, com os cabos delas
      rings.forEach((ring, i) => {
        const share = net.shareAt(netTime, ring.knot.z);
        const k = clamp01((t * (rings.length + 2) - i) / 3);
        // Sai do monte, enfia-se pela ponta solta da pistola e corre até ao seu lugar.
        const [fly, slide] = [smooth(clamp01(k / 0.7)), smooth(clamp01((k - 0.7) / 0.3))];
        const from = BABYLON.Vector3.Lerp(mess(ring.loose), ring.loose, share);
        const at = BABYLON.Vector3.Lerp(from, end, fly);
        at.y += 0.35 * Math.sin(Math.PI * fly);
        BABYLON.Vector3.LerpToRef(at, ring.stacked, slide, at);
        ring.mesh.position.copyFrom(at);
        ring.mesh.rotation.set(mix(ring.turn[0], Math.PI / 2, fly), ring.turn[1] * (1 - fly), 0);

        const [pile, rod] = [onPile(ring.pile, share), onPile(ring.rod, share, onNet)];
        const path = pile.map((p, n) => BABYLON.Vector3.Lerp(p, rod[n], fly));
        const off = BABYLON.Vector3.Lerp(ring.eyeOf(at), ring.rackEye(at), fly).subtract(path[path.length - 1]);
        const tail = 30;
        for (let n = 1; n <= tail; n++) path[path.length - 1 - tail + n].addInPlace(off.scale((n / tail) ** 2));
        strops.set(i, path);
      });
      strops.flush();
    },
  };
}

/* ---------- Cabos ---------- */

/** Passagem de uns caminhos para outros, com um arco a meio, como quem levanta o cabo. */
function createMorph(strands, messy, neat, lift) {
  return (t) => {
    messy.forEach((path, s) => strands.set(s, path.map((p, i) => {
      const k = smooth(clamp01(t * 1.5 - 0.5 * (i / path.length)));
      const at = BABYLON.Vector3.Lerp(p, neat[s][i], k);
      at.y += lift * Math.sin(Math.PI * k);
      return at;
    })));
    strands.flush();
  };
}

/** Artinida: solta por cima da rede, ou da caixa à pistola, por dentro das argolas, esticada. */
function createLine(scene, root, mats, box) {
  const start = box.coil[0][box.coil[0].length - 1];
  const onRail = (z, inward, up = 0.05) => portRail(z).add(v3(inward, up, 0));
  const under = (z, inward = 0) => gunBar(z).add(v3(inward, -0.055, 0)); // debaixo da barra, sem bater nos pés
  const over = box.guide.add(v3(0, 0.035, 0));
  const count = 150;
  const neat = resample(curve([
    start, over, onRail(1.45, 0.14, 0.12), under(GUN.feet[0], 0.05), under(GUN.feet[1], 0.05),
    ...[0, 0.33, 0.67, 1].map((k) => under(mix(GUN.rings[0], GUN.tip - 0.04, k))),
  ], 14), count);
  const atGun = neat.findIndex((p) => p.z < GUN.feet[1]);
  const floor = (x, z, up = 0.03) => v3(x, pileTop(x, z) + up + 0.02, z);
  const messy = resample(curve([
    start, over, v3(-0.82, box.floor + 0.12, box.aft - 0.2), v3(-0.5, 1.22, 0.8), v3(-0.35, 1.18, 0.7), floor(-0.4, 0.55), floor(0.25, 0.62),
    floor(0.7, 0.42), floor(0.35, 0.3, 0.06), floor(-0.15, 0.55, 0.06), floor(-0.65, 0.35), floor(-0.95, 0.5), floor(-0.6, 0.62, 0.06),
    floor(0.05, 0.36, 0.09), floor(0.5, 0.58, 0.07), floor(0.85, 0.6), floor(0.6, 0.35, 0.1), floor(0.1, 0.5, 0.12), floor(-0.25, 0.4, 0.12),
  ], 14), count);
  let gone = false;
  const strands = createStrands(scene, root, mats.hawser, 0.022, [messy], 8);
  const morph = createMorph(strands, [messy], [neat], 0.25);
  // Manilha na ponta.
  const end = new BABYLON.TransformNode('gear-shackle', scene);
  end.parent = root;
  const shop = createWorkshop(scene);
  buildShackle(shop, mats, v3(0, 0, 0));
  const shackle = shop.finish(end);
  return {
    shackle,
    meshes: [strands.mesh, ...shackle],
    /** A rede saiu toda: na pistola já não há cabo. */
    run(out) {
      if (out === gone) return;
      gone = out;
      strands.set(0, out ? neat.map((p, i) => neat[Math.min(i, atGun)]) : neat);
      strands.flush();
    },
    set(t) {
      gone = false;
      morph(t);
      const k = smooth(clamp01(t * 1.5 - 0.5));
      const at = BABYLON.Vector3.Lerp(messy[count - 1], neat[count - 1], k);
      end.position.set(at.x, at.y + 0.25 * Math.sin(Math.PI * k), at.z);
      end.rotation.y = mix(0, Math.PI / 2, k); // pronta: ao comprido da borda
    },
  };
}

/** Cabo da caixa: aos molhos, a sair pelo rebordo, ou enrolado às voltas. */
function createCoil(scene, root, mats, box) {
  const neat = box.coil;
  const [centerX, centerZ] = [(box.inner + box.outer) / 2, (box.aft + box.fore) / 2];
  const messy = neat.map((path, s) => path.map((p, i) => {
    const k = i / (path.length - 1);
    const a = k * 26 + s * 2.1;
    const [u, v] = [Math.sin(a + 0.7 * Math.sin(a * 0.31)), Math.cos(a * 0.93 + s)];
    const size = 0.55 + 0.4 * Math.sin(a * 0.41 + s * 1.7);
    let x = centerX + u * size * 0.3;
    let z = centerZ + v * size * 0.24;
    let y = box.top + 0.03 + 0.04 * s + 0.05 * Math.sin(a * 1.7);
    // Umas voltas caem da caixa para o piso, do lado do mastro e para trás.
    const spill = smooth(clamp01((Math.sin(a * 0.23 + s * 2) - 0.45) / 0.3));
    x += spill * 0.16;
    z -= spill * 0.3;
    y -= spill * 0.12;
    if (z < box.aft - 0.05) y = mix(y, box.floor + 0.06, clamp01((box.aft - 0.05 - z) / 0.1));
    const w = k ** 12; // a ponta fica onde começa a artinida
    return v3(mix(x, p.x, w), mix(y, p.y, w), mix(z, p.z, w));
  }));
  const strands = createStrands(scene, root, mats.hawser, 0.026, messy, 7);
  return { meshes: [strands.mesh], set: createMorph(strands, messy, neat, 0.12) };
}

/** Cabos do mastro: bambos ou esticados. */
function createStays(scene, root, mats, stays) {
  const lay = (t) => stays.map(([from, to], s) => Array.from({ length: 17 }, (_, i) => {
    const k = i / 16;
    const slack = 4 * k * (1 - k) * (1 - t);
    const at = BABYLON.Vector3.Lerp(from, to, k);
    // O da frente faz barriga; os dos lados encostam-se ao mastro e abanam.
    return s ? at.add(v3((s === 1 ? -1 : 1) * 0.16 * slack, 0, 0.18 * slack * Math.sin(k * 7 + s))) : at.add(v3(0.1 * slack, -0.45 * slack, 0));
  }));
  const strands = createStrands(scene, root, mats.rope, 0.014, lay(1), 7);
  return {
    meshes: [strands.mesh],
    set(t) {
      // Ao esticar, vibra um pouco.
      const pull = t < 1 ? 1 - (1 - t) ** 2 * Math.cos(t * 14) : 1;
      lay(pull).forEach((path, s) => strands.set(s, path));
      strands.flush();
    },
  };
}

/* ---------- Borracha ---------- */

/** Limos e areia em cima da borracha, onde a rede ficaria presa. */
function createDirt(scene, root) {
  const colored = (name, hex) => {
    const m = new BABYLON.StandardMaterial(`gear-${name}`, scene);
    m.diffuseColor = BABYLON.Color3.FromHexString(hex);
    m.specularColor = BABYLON.Color3.Black();
    return m;
  };
  const weed = BABYLON.MeshBuilder.CreateSphere('gear-weed', { diameter: 1, segments: 5 }, scene);
  const bumps = weed.getVerticesData('position').map((n, i, all) => n * (1 + 0.35 * Math.sin(all[i - (i % 3)] * 19 + all[i - (i % 3) + 2] * 23)));
  weed.setVerticesData('position', bumps);
  weed.material = colored('weed', '#4c5a26');
  const sand = BABYLON.MeshBuilder.CreateSphere('gear-sand', { diameter: 1, segments: 5 }, scene);
  sand.material = colored('sand', '#b9a272');
  const pieces = Array.from({ length: 34 }, (_, i) => {
    const model = i % 3 === 1 ? sand : weed;
    const mesh = i < 2 ? model : model.createInstance('gear-dirt');
    const z = WORK_RAIL.from + 0.25 + ((i + 0.5 * chance(i)) / 34) * (WORK_RAIL.to - WORK_RAIL.from - 0.4);
    const at = portRail(z).add(v3(0.09 * chance(i + 50), HOSE.height, 0));
    const flat = model === sand;
    const size = v3(0.14 + 0.05 * chance(i + 9), flat ? 0.02 : 0.055, 0.2 + 0.09 * chance(i + 20));
    mesh.parent = root;
    mesh.isPickable = false;
    mesh.rotation.y = 1.5 * chance(i + 31);
    return { mesh, at, size };
  });
  return {
    meshes: pieces.map((piece) => piece.mesh),
    set(t) {
      pieces.forEach(({ mesh, at, size }, i) => {
        // Limpa-se da popa para a proa: tudo cai para fora do barco.
        const k = clamp01(t * 1.4 - 0.4 * (i / pieces.length)) ** 2;
        mesh.position.set(at.x - 0.5 * k, at.y + 0.25 * Math.sin(k * 4) - 0.9 * k * k, at.z);
        mesh.scaling.copyFrom(size).scaleInPlace(Math.max(0.001, 1 - k * k));
        mesh.isVisible = k < 1;
      });
    },
  };
}

/* ---------- Conjunto ---------- */

/** Quanto demora a preparar cada material, em segundos. */
const DURATION = { net: 2.4, rings: 6, line: 2.4, coil: 2.2, rail: 2, mast: 1.4 };

export function createGear(scene, root, mats, { netMeshes, knots, stays, box }) {
  const net = createNet(netMeshes);
  const rings = createRings(scene, root, mats, knots, net);
  const parts = {
    net,
    rings,
    line: createLine(scene, root, mats, box),
    coil: createCoil(scene, root, mats, box),
    rail: createDirt(scene, root),
    mast: createStays(scene, root, mats, stays),
  };
  const state = Object.fromEntries(Object.keys(parts).map((id) => [id, { time: 0, target: 0 }]));
  const draw = (id) => {
    if (id === 'rings') rings.set(state.rings.time, state.net.time);
    else parts[id].set(state[id].time);
  };
  const jump = (value) => {
    for (const id of Object.keys(parts)) state[id].time = state[id].target = value;
    for (const id of Object.keys(parts)) draw(id);
  };
  jump(1);
  let paid = 0; // parte da rede largada

  const boxTop = v3((box.inner + box.outer) / 2, box.top + 0.1, (box.aft + box.fore) / 2);
  return {
    /** Os cabos do mastro. */
    stays: parts.mast.meshes,
    meshes: [...netMeshes, ...Object.values(parts).flatMap((part) => part.meshes ?? [])],
    /** Onde está cada material, para se lhe tocar, nas medidas do barco. */
    materials: {
      net: v3(0.45, 1.15, -2.0),
      rings: v3(-0.15, 1.15, -0.9),
      line: v3(0.3, FLOOR_Y + 0.5, 0.45),
      coil: boxTop,
      rail: portRail(-2.9).add(v3(0, 0.05, 0)),
      mast: stays[0][0].add(v3(0, -0.7, 0)),
    },
    /** Sítio certo de cada material que se arruma. */
    places: {
      net: v3(0.1, 1.1, -1.7),
      rings: gunBar(0.55).add(v3(0, 0.1, 0)),
      line: gunBar(GUN.tip).add(v3(0, 0.05, 0)),
      coil: boxTop,
    },
    /** Tudo desarrumado, como no princípio da preparação. */
    scatter: () => jump(0),
    prepare(id) { state[id].target = 1; },
    get paid() { return paid; },
    /** Material que está a ser preparado agora. */
    get busy() { return Object.keys(parts).find((id) => state[id].time < state[id].target); },
    isReady: (id) => state[id].time >= 1,
    /** Quantas argolas já estão na pistola. */
    get ringsRacked() { return Math.floor(clamp01((state.rings.time * (knots.length + 2) - 2) / knots.length) * knots.length); },
    ringCount: knots.length,
    /** Alagem: tudo o que vem da água cai desarrumado no convés. */
    unpack() { for (const id of ['net', 'rings', 'line', 'coil', 'rail']) this.set(id, 0); },
    /** Põe um material neste ponto da arrumação, de 0 (desarrumado) a 1. */
    set(id, time) {
      state[id].time = state[id].target = time;
      draw(id);
      if (id === 'net') draw('rings');
    },
    /** Monte torto, em rad. */
    skew(angle) { for (const mesh of netMeshes) mesh.rotation.z = angle; },
    /** Rede largada, de 0 (toda a bordo) a 1: o monte baixa, as argolas saem da pistola e o cabo sai da caixa. line: parte do cabo que saiu. */
    pay(share, ringsOut = 0, line = share) {
      paid = share;
      const left = Math.max(0.04, 1 - share);
      for (const mesh of netMeshes) {
        mesh.scaling.y = left;
        mesh.position.y = FLOOR_Y * (1 - left);
        mesh.setEnabled(share < 0.98 && !(share > 0 && mesh.material === mats.rope));
      }
      if (state.rings.time > 0 && state.rings.time < 1) rings.show(ringsOut);
      else rings.leave(ringsOut, left, state.rings.time < 1);
      for (const mesh of parts.line.shackle) mesh.setEnabled(line === 0);
      if (state.line.time === 1) parts.line.run(line >= 0.98);
      const [coil] = parts.coil.meshes;
      coil.scaling.y = 1 - 0.8 * line;
      coil.position.y = box.floor * 0.8 * line;
    },
    update(dt) {
      const moving = Object.keys(parts).filter((id) => state[id].time < state[id].target);
      for (const id of moving) state[id].time = Math.min(1, state[id].time + dt / DURATION[id]);
      for (const id of moving) draw(id);
      // Os cabos das argolas estão atados à rede e vão com ela.
      if (moving.includes('net') && !moving.includes('rings')) draw('rings');
    },
  };
}
