// Peixe apanhado: o molde que todos usam e o que mexe na cova de espera.

const IN_COVA = 110;    // peixes à vista com a cova cheia

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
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
export function createSwarm(scene, name, count) {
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

export function createCatch(scene, ocean) {
  const cova = createSwarm(scene, 'cova-fish', IN_COVA);
  cova.show(0);
  let time = 0;

  return {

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
  };
}
