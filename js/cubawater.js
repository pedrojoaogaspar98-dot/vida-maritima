// A água à volta das cubas e do dourado: a sombra por baixo do casco, a espuma encostada aos bordos, a onda que a proa abre e o rasto atrás da popa. Tudo mais fraco do que na arte.
// São malhas finas pousadas na água, à parte: a receita do mar (ocean.js) não leva mais contas.
import { paintFoam } from './stream.js';
import { CUBA } from './weight.js';

// ===== VALORES PARA AFINAR =====
export const AGUA = {
  sombra: [0.5, 0.85],      // quanto escurece, e m que se desfaz para fora
  saia: [0.75, 0.6, 0.5],    // espuma no casco: parada, o que ganha a andar, e m de largo
  proa: [1.1, 3.1, 0.34],   // os dois bigodes: quanto se veem, m de comprido e quanto abrem
  rasto: [1.05, 6, 0.8, 2],// o rasto: quanto se vê, s que dura, m do meio à beira ao nascer e a mais no fim
  cheia: 3.5,               // m/s a que está tudo à vista
};
// ===============================

const [RISE, TILE] = [0.06, 5];      // m acima da água, e m de água que cabem no desenho da espuma
const [AROUND, ARM, MARKS] = [30, 8, 14]; // pontos à volta do casco, ao comprido de cada bigode e do rasto
/** À linha de água: m do meio à borda, à popa e à proa, que é lançada para a frente; rasto: vezes o da cuba, a durar, a abrir e a ver-se. */
const CUBA_HULL = { wide: 1.38 * CUBA.wide, stern: -2.38, bow: 2.02, rasto: [1, 1, 1] };
/** O dourado, no tamanho verdadeiro dele. A sombra já a faz o mar. */
export const DOURADO_HULL = { wide: 1.14, stern: -4.12, bow: 3.05, rasto: [1.35, 1.5, 2.4], unshaded: true };
const mix = (a, b, k) => a + (b - a) * k;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

/** O contorno do casco à linha de água: { x, z } e para onde fica o lado de fora. */
const outlineOf = ({ wide, stern, bow }) => {
  const outline = Array.from({ length: AROUND }, (_, i) => {
    const k = i / (AROUND - 1); // da popa, por estibordo, à proa, e de volta por bombordo
    const side = k < 0.5 ? 1 : -1;
    const along = 1 - Math.abs(2 * k - 1);
    const z = mix(stern, bow, along);
    const beam = wide * (1 - Math.max(0, z / bow) ** 2.4) * (1 - 0.1 * Math.max(0, z / stern) ** 2);
    return { x: side * beam, z };
  });
  // A popa é direita: fecha-se com dois pontos a meio dela.
  outline.unshift({ x: 0, z: stern });
  outline.push({ x: 0, z: stern });
  outline.forEach((point, i) => {
    const [a, b] = [outline[Math.max(0, i - 1)], outline[Math.min(outline.length - 1, i + 1)]];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const far = Math.hypot(dx, dz) || 1;
    point.out = { x: dz / far, z: -dx / far };
  });
  Object.assign(outline[0].out, { x: 0, z: -1 });
  Object.assign(outline.at(-1).out, { x: 0, z: -1 });
  return outline;
};

/** Uma malha de tiras: cada uma com tantos pontos ao comprido e tantos de lado. */
function buildStrips(scene, name, material, strips, alphaIndex) {
  const count = strips.reduce((sum, [along, across]) => sum + along * across, 0);
  const [positions, uvs, colors, indices] = [new Float32Array(count * 3), new Float32Array(count * 2), new Float32Array(count * 4), []];
  let base = 0;
  const starts = strips.map(([along, across]) => {
    const start = base;
    for (let a = 0; a < along - 1; a += 1) {
      for (let c = 0; c < across - 1; c += 1) {
        const n = base + a * across + c;
        indices.push(n, n + across, n + 1, n + 1, n + across, n + across + 1);
      }
    }
    base += along * across;
    return start;
  });
  const mesh = new BABYLON.Mesh(name, scene);
  const data = new BABYLON.VertexData();
  Object.assign(data, { positions, uvs, colors, indices, normals: new Float32Array(count * 3).map((_, k) => (k % 3 === 1 ? 1 : 0)) });
  data.applyToMesh(mesh, true);
  Object.assign(mesh, { material, hasVertexAlpha: true, isPickable: false, alwaysSelectAsActiveMesh: true, alphaIndex });
  mesh.setEnabled(false);
  return { mesh, positions, uvs, colors, starts };
}

/** hulls: os cascos, um por barco. */
export function createCubaWater(scene, ocean, hulls = [CUBA_HULL, CUBA_HULL]) {
  const flat = (name) => Object.assign(new BABYLON.StandardMaterial(name, scene), { disableLighting: true, backFaceCulling: false, specularColor: BABYLON.Color3.Black() });
  const shade = flat('cuba-shade');
  shade.emissiveColor.set(0.005, 0.04, 0.075);
  const foam = Object.assign(flat('cuba-foam'), { diffuseTexture: paintFoam(scene), useAlphaFromDiffuseTexture: true });
  const points = AROUND + 2;
  const waters = hulls.map((hull, i) => ({
    hull, outline: outlineOf(hull),
    shade: buildStrips(scene, `cuba-shade-${i}`, shade, [[points, 3]], 1),
    foam: buildStrips(scene, `cuba-foam-${i}`, foam, [[points, 3], [ARM, 3], [ARM, 3], [MARKS, 5]], 2),
    trail: [], run: 0, brisk: 0,
  }));
  let time = 0;

  const put = ({ positions, uvs, colors }, n, x, z, u, v, alpha) => {
    positions[n * 3] = x;
    positions[n * 3 + 1] = ocean.heightAt(x, z) + RISE;
    positions[n * 3 + 2] = z;
    uvs[n * 2] = u / TILE;
    uvs[n * 2 + 1] = v / TILE;
    colors.fill(1, n * 4, n * 4 + 3);
    colors[n * 4 + 3] = clamp(alpha, 0, 1);
  };
  const flush = ({ mesh, positions, uvs, colors }) => {
    mesh.updateVerticesData('position', positions);
    mesh.updateVerticesData('uv', uvs);
    mesh.updateVerticesData('color', colors);
  };

  /** Por onde a popa passou, da mais velha até agora. */
  function leave(water, stern, heading, dt) {
    for (const mark of water.trail) mark.age += dt;
    const last = water.trail.at(-1);
    if (last && Math.hypot(stern.x - last.x, stern.z - last.z) > 12) water.trail = [];
    water.trail = water.trail.filter(({ age }) => age < AGUA.rasto[1] * water.hull.rasto[0]).slice(-(MARKS - 2));
    if (!water.trail.length || water.trail.at(-1).age >= (AGUA.rasto[1] * water.hull.rasto[0]) / (MARKS - 3)) water.trail.push({ ...stern, heading, force: water.brisk, run: water.run, age: 0 });
  }

  function draw(water, { cuba, heading, speed, fish, size }, dt) {
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const { x, z } = cuba.position;
    const at = (side, ahead) => [x + (side * cos + ahead * sin) * size, z + (ahead * cos - side * sin) * size];
    const pace = clamp(Math.abs(speed) / AGUA.cheia, 0, 1);
    water.brisk += (pace * Number(speed > 0) - water.brisk) * (1 - Math.exp(-2.5 * dt));
    water.run = (water.run + speed * dt) % (TILE * 1000);
    const { brisk, run } = water;
    const sunk = mix(0.78, 0.95, fish); // a linha de água: mais cheia, mais larga

    const { wide: WIDE, stern: STERN, bow: BOW, rasto } = water.hull;
    water.outline.forEach((point, i) => {
      const [hx, hz] = [point.x * sunk, point.z * mix(0.94, 1, fish)];
      for (let c = 0; c < 3; c += 1) {
        const n = i * 3 + c;
        const [dark, white] = [[0, 0.4, 1][c] * AGUA.sombra[1], [0, 0.45, 1][c] * (AGUA.saia[2] * (0.75 + 0.25 * Math.sin(time * 1.9 + i * 1.3) + 0.5 * brisk) + 0.22)];
        const [sx, sz] = at(hx + point.out.x * dark, hz + point.out.z * dark);
        put(water.shade, n, sx, sz, 0, 0, AGUA.sombra[0] * [1, 0.7, 0][c]);
        const [fx, fz] = at(hx + point.out.x * white, hz + point.out.z * white);
        // A água não está quieta: a espuma passa pelo casco e ao lado dele sobe e desce.
        const live = 0.75 + 0.35 * Math.sin(time * 1.4 + i * 0.9) * (1 - brisk);
        put(water.foam, n, fx, fz, (hx + point.out.x * white) * size + 0.05 * Math.sin(time), (hz + point.out.z * white) * size + run + 0.12 * time, (AGUA.saia[0] + AGUA.saia[1] * brisk) * live * [1, 0.85, 0][c]);
      }
    });

    const [show, long, open] = AGUA.proa;
    [1, -1].forEach((side, arm) => {
      const start = water.foam.starts[1 + arm];
      for (let a = 0; a < ARM; a += 1) {
        const k = a / (ARM - 1);
        const back = BOW * 0.93 - k * long;
        const hull = WIDE * 0.9 * (1 - Math.max(0, back / BOW) ** 2.4);
        const middle = hull + 0.06 + open * k * long * 0.9;
        for (let c = 0; c < 3; c += 1) {
          const away = middle + (c - 1) * (0.14 + 0.3 * k) * (0.6 + 0.6 * brisk);
          const [px, pz] = at(side * away, back);
          put(water.foam, start + a * 3 + c, px, pz, away * size, back * size + run, show * brisk ** 1.3 * (1 - k) ** 0.8 * (c === 1 ? 1.25 : 0) * Math.min(1, 5 * k + 0.5));
        }
      }
    });

    const [sx, sz] = at(0, STERN * 0.93);
    leave(water, { x: sx, z: sz }, heading, dt);
    const marks = [...water.trail, { x: sx, z: sz, heading, force: brisk, run, age: 0 }];
    const [seen, , born, wide] = AGUA.rasto;
    const lasts = AGUA.rasto[1] * rasto[0];
    const start = water.foam.starts[3];
    for (let a = 0; a < MARKS; a += 1) {
      const mark = marks[Math.max(0, marks.length - MARKS + a)];
      const old = clamp(mark.age / lasts, 0, 1);
      const half = (born + wide * old) * rasto[1] * mix(1, size, 0.6);
      for (let c = 0; c < 5; c += 1) {
        const side = (c - 2) / 2;
        const [px, pz] = [mark.x + side * half * Math.cos(mark.heading), mark.z - side * half * Math.sin(mark.heading)];
        put(water.foam, start + a * 5 + c, px, pz, side * half, mark.run, seen * rasto[2] * mark.force * (1 - old) ** 1.4 * (1 - side ** 4) * 1.15);
      }
    }
    flush(water.shade);
    flush(water.foam);
  }

  return {
    /** Uma por barco: { shown, cuba: a raiz do modelo, heading, speed (m/s, para a frente), fish: parte cheia, size: vezes que se vê maior }. */
    update(dt, list) {
      time += dt;
      const { night } = ocean.dusk;
      shade.alpha = mix(1, 0.6, night);
      foam.emissiveColor.set(...[0.9, 0.96, 1].map((v) => v * mix(1, 0.5, night)));
      list.forEach((one, i) => {
        const water = waters[i];
        for (const { mesh } of [water.shade, water.foam]) {
          const on = one.shown && !(mesh === water.shade.mesh && water.hull.unshaded);
          if (mesh.isEnabled(false) !== on) mesh.setEnabled(on);
        }
        if (one.shown) draw(water, one, dt);
        else Object.assign(water, { trail: [], brisk: 0 });
      });
    },
  };
}
