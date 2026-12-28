// A rede fora da água, em viagem: o monte dela num barco ou no carro, e o pano enrolado a passar de mão em mão.
import { boatMaterials } from './arte.js';

const BLACK = ['#4a4d55', '#1d1f24'];
const RED = ['#8a2f3c', '#471820'];
const GREEN = ['#4f9a58', '#2c5c35'];
const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const Lerp = (a, b, k) => BABYLON.Vector3.Lerp(a, b, k);
const Cross = (a, b) => BABYLON.Vector3.Cross(a, b);

/** Duas camadas: o fundo escuro e, por cima, a malha. */
function layers(scene) {
  const boat = boatMaterials(scene);
  const core = boat.netCore.clone('bundle-core');
  core.backFaceCulling = false;
  return [[core, 1], [boat.net, 0]];
}

function surface(scene, parent, material, data, updatable) {
  const mesh = new BABYLON.Mesh('net-bundle', scene);
  Object.assign(new BABYLON.VertexData(), data).applyToMesh(mesh, updatable);
  mesh.material = material;
  mesh.parent = parent;
  mesh.isPickable = false;
  return mesh;
}

/** Triângulos de um pano de linhas por colunas. */
function weave(rows, columns) {
  const indices = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < columns - 1; c++) {
      const i = r * columns + c;
      indices.push(i, i + 1, i + columns, i + 1, i + columns + 1, i + columns);
    }
  }
  return indices;
}

const paint = (hexes, core) => BABYLON.Color3.FromHexString(hexes[core]);

/** Monte mole, dobrado em ziguezague. at: meio dele, no chão onde pousa; half: meia-largura e meio-comprimento. */
export function createBundle(scene, parent, { at, half: [wide, long], high }) {
  const node = new BABYLON.TransformNode('net-bundle', scene);
  node.parent = parent;
  node.position.copyFrom(at);
  const [rows, columns] = [46, 20];
  const dome = (u, v) => Math.sqrt(Math.max(0, (1 - u ** 4) * (1 - v ** 4)));
  const heightAt = (u, v) => high * dome(u, v) * (0.93 + 0.07 * Math.sin(v * 5 + u * 2)) + 0.05 * dome(u, v) * Math.sin(v * long * 13 + Math.sin(u * 4) * 1.3);
  const points = Array.from({ length: rows * columns }, (_, i) => {
    const [u, v] = [(2 * (i % columns)) / (columns - 1) - 1, (2 * Math.floor(i / columns)) / (rows - 1) - 1];
    const wave = 0.05 * Math.sin(v * 17 + u * 3);
    return { u, v, p: [u * wide + wave * (1 - u * u), heightAt(u, v), v * long] };
  });
  const indices = weave(rows, columns);
  for (const [material, core] of layers(scene)) {
    const positions = points.flatMap(({ p: [x, y, z] }) => [x, y + (core ? 0 : 0.012), z]);
    const normals = [];
    BABYLON.VertexData.ComputeNormals(positions, indices, normals);
    if (normals[(rows * columns >> 1) * 3 + 1] < 0) normals.forEach((n, i) => { normals[i] = -n; });
    const colors = points.flatMap(({ u, v }) => {
      const { r, g, b } = paint(u > 0.45 ? GREEN : Math.sin(v * 4 + 0.8) > 0.35 ? RED : BLACK, core);
      return [r, g, b, 1];
    });
    surface(scene, node, material, { positions, indices, normals, colors, uvs: points.flatMap(({ p: [x, , z] }) => [x * 3, z * 3]) });
  }
  // Boias de um lado do monte.
  const { yellow } = boatMaterials(scene);
  const floats = Array.from({ length: 22 }, (_, i) => {
    const [u, v] = [0.6 + 0.16 * Math.sin(i * 2.4), -0.86 + (1.72 * i) / 21];
    const float = BABYLON.MeshBuilder.CreateSphere('float', { diameterX: 0.13, diameterY: 0.13, diameterZ: 0.2, segments: 4 }, scene);
    float.position.set(u * wide, heightAt(u, v) + 0.04, v * long);
    float.rotation.y = Math.sin(i * 1.7);
    return float;
  });
  const corks = BABYLON.Mesh.MergeMeshes(floats, true);
  corks.material = yellow;
  corks.parent = node;
  corks.isPickable = false;

  let share = 0;
  node.setEnabled(false);
  return {
    /** part: quanto da rede aqui está, de 0 a 1. */
    fill(part) {
      share = part;
      node.setEnabled(part > 0.01);
      node.scaling.set(0.55 + 0.45 * Math.sqrt(part), Math.max(0.05, part), 0.55 + 0.45 * Math.sqrt(part));
    },
    /** Altura do monte acima do chão, neste ponto das medidas de parent. */
    topAt(x, z) {
      const [u, v] = [(x - at.x) / wide / node.scaling.x, (z - at.z) / long / node.scaling.z];
      return Math.abs(u) < 1 && Math.abs(v) < 1 ? share * heightAt(u, v) : 0;
    },
  };
}

const [STEPS, AROUND, CORKS] = [46, 13, 14];

/** Pano junto, da grossura de um braço cheio, a correr ao longo de um caminho. */
export function createStrand(scene) {
  const indices = weave(STEPS, AROUND);
  const count = STEPS * AROUND;
  const blank = () => new Float32Array(count * 3);
  const skins = layers(scene).map(([material, core]) => ({
    core, positions: blank(), normals: blank(), colors: new Float32Array(count * 4), uvs: new Float32Array(count * 2), material,
  }));
  for (const skin of skins) {
    const { positions, normals, colors, uvs } = skin;
    skin.mesh = surface(scene, null, skin.material, { positions, normals, colors, uvs, indices }, true);
    skin.mesh.alwaysSelectAsActiveMesh = true;
    skin.tones = [BLACK, RED, GREEN].map((hexes) => paint(hexes, skin.core));
  }
  const cork = BABYLON.MeshBuilder.CreateSphere('strand-corks', { diameterX: 0.13, diameterY: 0.13, diameterZ: 0.2, segments: 4 }, scene);
  cork.material = boatMaterials(scene).yellow;
  cork.isPickable = false;
  cork.alwaysSelectAsActiveMesh = true;
  const spots = new Float32Array(CORKS * 16);
  cork.thinInstanceSetBuffer('matrix', spots, 16, false);

  function show(on) {
    for (const { mesh } of skins) mesh.setEnabled(on);
    cork.setEnabled(on);
  }
  show(false);

  return {
    show,
    /** points: o caminho. from e to: troço dele com pano, de 0 a 1. slid: m que já correu; negativo, para trás. */
    draw(points, from, to, slid) {
      if (to - from < 0.02) {
        show(false);
        return;
      }
      show(true);
      const curve = BABYLON.Curve3.CreateCatmullRomSpline(points, 8).getPoints();
      const lengths = [0];
      for (let i = 1; i < curve.length; i++) lengths.push(lengths[i - 1] + BABYLON.Vector3.Distance(curve[i - 1], curve[i]));
      const whole = lengths.at(-1);
      const at = (s) => {
        const i = Math.max(1, lengths.findIndex((l) => l >= s - 1e-6));
        return Lerp(curve[i - 1], curve[i], Math.min(1, (s - lengths[i - 1]) / Math.max(1e-6, lengths[i] - lengths[i - 1])));
      };
      const frame = (s) => {
        const [near, far] = [Math.max(0, s - 0.12), Math.min(whole, s + 0.12)];
        const along = at(far).subtract(at(near)).normalize();
        const side = Cross(BABYLON.Vector3.UpReadOnly, along).normalize();
        return { p: at(s), along, side, up: Cross(along, side) };
      };
      const thick = (s) => 0.15 * (1 + 0.2 * Math.sin((s - slid) * 5) + 0.12 * Math.sin((s - slid) * 11.3 + 1));
      for (let n = 0; n < STEPS; n++) {
        const s = whole * (from + ((to - from) * n) / (STEPS - 1));
        const { p, side, up } = frame(s);
        const radius = thick(s);
        const band = Math.sin((s - slid) * 0.8) > 0.2 ? 1 : 0;
        for (let c = 0; c < AROUND; c++) {
          const angle = (2 * Math.PI * c) / (AROUND - 1);
          const fold = 1 + 0.13 * Math.sin(angle * 4 + (s - slid) * 3);
          const [a, b] = [Math.cos(angle) * 1.2, Math.sin(angle) * 0.85];
          const i = n * AROUND + c;
          for (const { core, positions, normals, colors, uvs, tones } of skins) {
            const r = radius * fold + (core ? 0 : 0.012);
            const tone = tones[Math.cos(angle) > 0.75 ? 2 : band];
            for (const [axis, key] of ['x', 'y', 'z'].entries()) {
              normals[i * 3 + axis] = side[key] * a + up[key] * b;
              positions[i * 3 + axis] = p[key] + normals[i * 3 + axis] * r;
            }
            colors.set([tone.r, tone.g, tone.b, 1], i * 4);
            uvs.set([angle * 0.6, (s - slid) * 3], i * 2);
          }
        }
      }
      for (const { mesh, positions, normals, colors, uvs } of skins) {
        mesh.updateVerticesData('position', positions);
        mesh.updateVerticesData('normal', normals);
        mesh.updateVerticesData('color', colors);
        mesh.updateVerticesData('uv', uvs);
      }
      const gap = whole / CORKS;
      for (let i = 0; i < CORKS; i++) {
        const s = (((i * gap + slid) % whole) + whole) % whole;
        const on = s >= from * whole && s <= to * whole;
        const { p, along, side } = frame(s);
        const spot = p.add(side.scale(thick(s) * 1.35)).add(v3(0, 0.02, 0));
        BABYLON.Matrix.Compose(v3(1, 1, 1).scale(on ? 1 : 0), BABYLON.Quaternion.FromEulerAngles(0, Math.atan2(along.x, along.z), 0), spot).copyToArray(spots, i * 16);
      }
      cork.thinInstanceBufferUpdated('matrix');
    },
  };
}
