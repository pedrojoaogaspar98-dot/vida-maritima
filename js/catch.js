// Peixe apanhado: a mexer na cova de espera, no salabardo e no interior do dourado.
import { HOLD_Y } from './arte.js';

const IN_COVA = 110;    // peixes à vista com a cova cheia
const IN_HOLD = 420;    // peixes no dourado com a carga toda
const FULL_HOLD = 400;  // kg
const IN_SCOOP = 12;

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, k) => a + (b - a) * k;
/** Número entre 0 e 1, sempre o mesmo para a mesma semente. */
const pick = (seed) => {
  const r = Math.sin(seed * 91.7 + 3.1) * 43758.5453;
  return r - Math.floor(r);
};

/** Peixe prateado, de dorso escuro, com cauda. */
function createFishModel(scene, name) {
  const body = BABYLON.MeshBuilder.CreateSphere(name, { diameterX: 0.075, diameterY: 0.12, diameterZ: 0.36, segments: 6 }, scene);
  const tail = BABYLON.MeshBuilder.CreateCylinder(`${name}-tail`, { height: 0.12, diameterTop: 0.02, diameterBottom: 0.14, tessellation: 3 }, scene);
  tail.scaling.x = 0.15;
  tail.rotation.x = Math.PI / 2;
  tail.position.z = -0.21;
  const mesh = BABYLON.Mesh.MergeMeshes([body, tail], true);
  const positions = mesh.getVerticesData('position');
  const colors = [];
  for (let i = 1; i < positions.length; i += 3) {
    const back = clamp01((positions[i] - 0.005) / 0.03);
    colors.push(mix(0.86, 0.2, back), mix(0.9, 0.32, back), mix(0.93, 0.4, back), 1);
  }
  mesh.setVerticesData('color', colors);
  const material = new BABYLON.StandardMaterial(name, scene);
  material.specularColor = new BABYLON.Color3(0.5, 0.5, 0.5);
  material.emissiveColor = new BABYLON.Color3(0.12, 0.13, 0.14);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  return mesh;
}

/** Muitos peixes de um só molde; put muda um, show diz quantos se veem. */
function createSwarm(scene, name, count) {
  const mesh = createFishModel(scene, name);
  const buffer = new Float32Array(count * 16);
  mesh.thinInstanceSetBuffer('matrix', buffer, 16, false);
  const [one, turn, at, matrix] = [v3(1, 1, 1), new BABYLON.Quaternion(), v3(0, 0, 0), new BABYLON.Matrix()];
  return {
    mesh,
    put(i, x, y, z, yaw, pitch, roll) {
      BABYLON.Quaternion.RotationYawPitchRollToRef(yaw, pitch, roll, turn);
      BABYLON.Matrix.ComposeToRef(one, turn, at.set(x, y, z), matrix);
      matrix.copyToArray(buffer, i * 16);
    },
    flush() { mesh.thinInstanceBufferUpdated('matrix'); },
    show(n) {
      mesh.thinInstanceCount = Math.max(1, n);
      mesh.setEnabled(n > 0);
    },
  };
}

/** Salabardo: aro, saco de malha e cabo comprido de madeira. */
function createScoop(scene) {
  const node = new BABYLON.TransformNode('scoop', scene);
  const plain = (name, hex) => {
    const m = new BABYLON.StandardMaterial(`scoop-${name}`, scene);
    m.diffuseColor = BABYLON.Color3.FromHexString(hex);
    m.specularColor = BABYLON.Color3.Black();
    return m;
  };
  const hoop = BABYLON.MeshBuilder.CreateTorus('scoop-hoop', { diameter: 0.78, thickness: 0.045, tessellation: 20 }, scene);
  hoop.material = plain('iron', '#7d868c');
  const bag = BABYLON.MeshBuilder.CreateSphere('scoop-bag', { diameter: 0.76, segments: 7, slice: 0.5 }, scene);
  bag.rotation.x = Math.PI;
  bag.scaling.y = 1.25;
  bag.material = plain('net', '#1d2226');
  bag.material.wireframe = true;
  const pole = BABYLON.MeshBuilder.CreateCylinder('scoop-pole', { height: 2.6, diameter: 0.055, tessellation: 8 }, scene);
  pole.rotation.z = 1.15;
  pole.position.set(-1.55, 0.53, 0);
  pole.material = plain('wood', '#a5814f');
  const fish = createSwarm(scene, 'scoop-fish', IN_SCOOP);
  for (let i = 0; i < IN_SCOOP; i++) {
    const [angle, away] = [i * 2.4, 0.22 * Math.sqrt(pick(i))];
    fish.put(i, Math.cos(angle) * away, -0.24 + 0.026 * i, Math.sin(angle) * away, i * 1.9, 0.5 * (pick(i + 9) - 0.5), pick(i + 4) * 2);
  }
  fish.flush();
  for (const mesh of [hoop, bag, pole, fish.mesh]) {
    mesh.parent = node;
    mesh.isPickable = false;
  }
  node.setEnabled(false);
  return { node, fish };
}

/** hold: nó do dourado, onde o peixe fica pousado. */
export function createCatch(scene, ocean, hold) {
  const cova = createSwarm(scene, 'cova-fish', IN_COVA);
  cova.show(0);
  const load = createSwarm(scene, 'hold-fish', IN_HOLD);
  load.mesh.parent = hold;
  // Espalhado no fundo, entre a popa e a proa, e a subir em monte.
  for (let i = 0; i < IN_HOLD; i++) {
    const layer = i / IN_HOLD;
    const wide = 0.72 - 0.25 * layer;
    const x = (pick(i) * 2 - 1) * wide;
    const z = 0.3 + (pick(i + 500) * 2 - 1) * (1.75 - 0.5 * layer);
    load.put(i, x, HOLD_Y + 0.1 + 0.42 * layer * (1 - 0.5 * (x / 0.8) ** 2) + 0.12 * (x / 0.8) ** 2, z, pick(i + 90) * 6.3, 0.5 * (pick(i + 7) - 0.5), 1.2 + pick(i + 33));
  }
  load.flush();
  load.show(0);
  const scoop = createScoop(scene);
  let time = 0;

  return {
    /** Peixe já no dourado, em kg. */
    setLoad(kg) { load.show(Math.round(IN_HOLD * clamp01(kg / FULL_HOLD))); },

    /** center, a, b e heading: a cova. share: quanto peixe lá está, de 0 a 1. */
    drawCova(dt, { x, z, a, b }, heading, share) {
      time += dt;
      const count = Math.round(IN_COVA * Math.min(1, share));
      cova.show(count);
      const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
      for (let i = 0; i < count; i++) {
        const way = i % 3 ? 1 : -1;
        const angle = pick(i) * 6.28 + way * time * (0.5 + pick(i + 60));
        const away = 0.86 * Math.sqrt(pick(i + 30));
        const [dx, dz] = [Math.cos(angle) * a * away, Math.sin(angle) * b * away];
        const beat = time * (5 + 4 * pick(i + 3)) + i;
        // Quando está apertado salta e vira de lado.
        const jump = Math.max(0, Math.sin(time * (1 + pick(i + 80)) + i * 1.7) - 0.86) * 3.2;
        const [px, pz] = [x + dx * cos + dz * sin, z - dx * sin + dz * cos];
        cova.put(i, px, ocean.heightAt(px, pz) + 0.03 - 0.07 * pick(i + 40) + jump, pz, heading - angle + (way > 0 ? 0 : Math.PI) + 0.4 * Math.sin(beat), 0.5 * Math.cos(beat) * jump, 1.1 * Math.sin(beat * 0.4 + i));
      }
      if (count) cova.flush();
    },
    hideCova() { cova.show(0); },

    /** Uma volta do salabardo, k de 0 a 1: mergulha em from, enche, passa por cima da borda e despeja em to. */
    drawScoop(k, from, to, heading) {
      scoop.node.setEnabled(k > 0);
      if (k <= 0) return;
      const across = smooth(clamp01((k - 0.3) / 0.3)) * (1 - smooth(clamp01((k - 0.78) / 0.22)));
      const dip = Math.max(1 - clamp01(k / 0.14), 0);
      const low = 1 - smooth(clamp01((k - 0.16) / 0.16)); // dentro da água
      const back = smooth(clamp01((k - 0.9) / 0.1));
      const y = mix(from.y + 1.25, from.y - 0.12, Math.max(low * (1 - dip), 0)) + 0.35 * Math.sin(Math.PI * across) + back * 0;
      scoop.node.position.set(mix(from.x, to.x, across), across > 0.5 ? Math.max(y, to.y + 0.75) : y, mix(from.z, to.z, across));
      const tip = smooth(clamp01((k - 0.62) / 0.08)) * (1 - smooth(clamp01((k - 0.78) / 0.1)));
      scoop.node.rotation.set(0, heading, tip * 1.9);
      scoop.fish.show(k > 0.12 && k < 0.68 ? IN_SCOOP : 0);
    },
  };
}
