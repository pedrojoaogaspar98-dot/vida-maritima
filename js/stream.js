// A água a passar, numa noite de correnteza: espuma rota que corre do casco da arte, das cubas fixas e da boia da safa, para o lado para onde a água vai. É por ela que se lê a corrente, sem palavras.
import { SINAIS } from './torrent.js';

const STRIPS = 4;       // a arte, duas cubas e a boia
const [ALONG, ACROSS] = [9, 5]; // pontos de cada tira
const TILE = 9;         // m de água que cabem no desenho da espuma
const RISE = 0.07;      // m acima da água
const SIZE = 256;

const mix = (a, b, k) => a + (b - a) * k;

/** Espuma aos bocados, que se repete sem emenda ao comprido. */
export function paintFoam(scene) {
  const texture = new BABYLON.DynamicTexture('stream', SIZE, scene, true);
  const ctx = texture.getContext();
  ctx.clearRect(0, 0, SIZE, SIZE);
  const pick = (n) => { const r = Math.sin(n * 127.1) * 43758.5453; return r - Math.floor(r); };
  const CLUMP = 9; // bolhas em cada farrapo
  for (let i = 0; i < 1500; i++) {
    const clump = Math.floor(i / CLUMP);
    const [away, angle] = [11 * pick(i + 3000) ** 1.5, 2 * Math.PI * pick(i + 5000)];
    const [x, y, r] = [pick(clump + 1) * SIZE + away * Math.cos(angle), pick(clump + 400) * SIZE + 1.5 * away * Math.sin(angle), 0.8 + 2.6 * pick(i + 800) ** 2];
    ctx.fillStyle = `rgba(255,255,255,${(0.25 + 0.6 * pick(i + 1200)).toFixed(2)})`;
    for (const [ox, oy] of [[0, 0], [SIZE, 0], [-SIZE, 0], [0, SIZE], [0, -SIZE]]) {
      ctx.beginPath();
      ctx.ellipse(x + ox, y + oy, r, r * (0.9 + 1.3 * pick(i + 1600)), pick(i + 2000) - 0.5, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  texture.update();
  texture.hasAlpha = true;
  texture.wrapU = texture.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE; // senão, estica em riscos
  return texture;
}

function buildStrip(scene, material, i) {
  const mesh = new BABYLON.Mesh(`stream-${i}`, scene);
  const data = new BABYLON.VertexData();
  const count = ALONG * ACROSS;
  const [positions, uvs, colors, indices] = [new Float32Array(count * 3), new Float32Array(count * 2), new Float32Array(count * 4), []];
  for (let a = 0; a < ALONG - 1; a++) {
    for (let c = 0; c < ACROSS - 1; c++) {
      const n = a * ACROSS + c;
      indices.push(n, n + ACROSS, n + 1, n + 1, n + ACROSS, n + ACROSS + 1);
    }
  }
  Object.assign(data, { positions, uvs, colors, indices, normals: new Float32Array(count * 3).map((_, k) => (k % 3 === 1 ? 1 : 0)) });
  data.applyToMesh(mesh, true);
  Object.assign(mesh, { material, hasVertexAlpha: true, isPickable: false, alwaysSelectAsActiveMesh: true });
  mesh.setEnabled(false);
  return { mesh, positions, uvs, colors };
}

export function createStream(scene, ocean) {
  let strips = null; // só se fazem na primeira noite de correnteza
  let material = null;
  let run = 0;       // m que a água já correu

  function build() {
    material = new BABYLON.StandardMaterial('stream', scene);
    material.diffuseTexture = paintFoam(scene);
    Object.assign(material, { useAlphaFromDiffuseTexture: true, disableLighting: true, backFaceCulling: false, specularColor: BABYLON.Color3.Black() });
    strips = Array.from({ length: STRIPS }, (_, i) => buildStrip(scene, material, i));
  }

  /** Uma tira de espuma, que sai deste ponto e se abre até desaparecer. half: m do meio à beira, ao nascer; long: m de comprimento. */
  function lay({ mesh, positions, uvs, colors }, { x, z, half, long }, way, force) {
    mesh.setEnabled(true);
    for (let a = 0; a < ALONG; a++) {
      for (let c = 0; c < ACROSS; c++) {
        const [k, side] = [a / (ALONG - 1), (2 * c) / (ACROSS - 1) - 1];
        const [far, out] = [k * long, side * half * (1 + 0.7 * k)];
        const [px, pz] = [x + way.x * far + way.z * out, z + way.z * far - way.x * out];
        const n = a * ACROSS + c;
        positions.set([px, ocean.heightAt(px, pz) + RISE, pz], n * 3);
        uvs.set([out / TILE, (far - run) / TILE], n * 2);
        colors.set([1, 1, 1, Math.min(1, force * SINAIS.espuma * Math.min(1, 4 * k + 0.6) * (1 - k) * (1 - side ** 4))], n * 4);
      }
    }
    mesh.updateVerticesData('position', positions);
    mesh.updateVerticesData('uv', uvs);
    mesh.updateVerticesData('color', colors);
  }

  return {
    /** water: a corrente aqui, ou null se hoje não corre forte. things: o que a água encontra: { x, z, heading, beam, length }, em m; um redondo não precisa de heading. */
    update(dt, water, things) {
      if (!water) {
        if (strips) for (const { mesh } of strips) mesh.setEnabled(false);
        return;
      }
      if (!strips) build();
      run = (run + water.speed * SINAIS.corre * dt) % TILE;
      material.emissiveColor.set(...[0.9, 0.97, 1].map((v) => v * mix(1, 0.85, ocean.dusk.night)));
      const way = { x: water.x / water.speed, z: water.z / water.speed };
      strips.forEach((strip, i) => {
        const thing = things[i];
        if (!thing) return strip.mesh.setEnabled(false);
        const { x, z, heading = 0, beam, length = beam } = thing;
        const end = Math.abs(way.x * Math.sin(heading) + way.z * Math.cos(heading)); // 1: a água corre ao comprido do barco
        const [edge, half] = [mix(beam, length, end ** 2) / 2, mix(length, beam, end) / 2];
        return lay(strip, { x: x + way.x * edge, z: z + way.z * edge, half, long: 4 + 2.2 * half + 3 * beam }, way, water.force);
      });
    },
  };
}
