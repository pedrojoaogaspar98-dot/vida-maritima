// O que anda à volta dos barcos das outras rapas, tudo em poucas malhas: cabos, luzes e o clarão delas na água, boias de amarração, rastos e a rede delas à tona.
import { createCubaWater } from './cubawater.js';
import { sagOf } from './ropes.js';

const [POINTS, SIDES] = [13, 4]; // de cada cabo
const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** Muitos cabos numa só malha. count: quantos cabem. */
export function createCables(scene, count) {
  const size = count * POINTS * SIDES;
  const [positions, normals, indices] = [new Float32Array(size * 3), new Float32Array(size * 3), []];
  for (let n = 0; n < count; n += 1) {
    for (let i = 0; i < POINTS - 1; i += 1) {
      for (let s = 0; s < SIDES; s += 1) {
        const [a, b] = [(n * POINTS + i) * SIDES + s, (n * POINTS + i) * SIDES + ((s + 1) % SIDES)];
        indices.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
      }
    }
  }
  const material = new BABYLON.StandardMaterial('rapa-rope', scene);
  material.diffuseColor = BABYLON.Color3.FromHexString('#c9ab74');
  material.emissiveColor = BABYLON.Color3.FromHexString('#2b2416');
  material.specularColor = BABYLON.Color3.Black();
  material.backFaceCulling = false;
  const mesh = new BABYLON.Mesh('rapa-ropes', scene);
  Object.assign(new BABYLON.VertexData(), { positions, normals, indices }).applyToMesh(mesh, true);
  Object.assign(mesh, { material, isPickable: false, alwaysSelectAsActiveMesh: true });
  let used = 0;
  return {
    begin() { used = 0; },
    /** De from a to, com tanto cabo; surfaceAt(x, z): onde pousa, ou null: afunda. */
    draw(from, to, length, surfaceAt, thick = 0.03) {
      if (used >= count) return;
      const sag = sagOf(BABYLON.Vector3.Distance(from, to), length);
      const [dx, dz] = [to.x - from.x, to.z - from.z];
      const far = Math.hypot(dx, dz) || 1;
      const [sx, sz] = [(dz / far) * thick, (-dx / far) * thick];
      for (let i = 0; i < POINTS; i += 1) {
        const k = i / (POINTS - 1);
        const [x, z] = [from.x + dx * k, from.z + dz * k];
        let y = from.y + (to.y - from.y) * k - 4 * sag * k * (1 - k);
        if (surfaceAt && i > 0 && i < POINTS - 1) y = Math.max(y, surfaceAt(x, z) + 0.05);
        for (let s = 0; s < SIDES; s += 1) {
          const [c, u] = [[1, 0, -1, 0][s], [0, 1, 0, -1][s]];
          const at = ((used * POINTS + i) * SIDES + s) * 3;
          positions.set([x + sx * c, y + thick * u, z + sz * c], at);
          normals.set([(c * sx) / thick, u, (c * sz) / thick], at);
        }
      }
      used += 1;
    },
    end() {
      positions.fill(0, used * POINTS * SIDES * 3);
      mesh.setEnabled(used > 0);
      if (!used) return;
      mesh.updateVerticesData('position', positions);
      mesh.updateVerticesData('normal', normals);
    },
  };
}

function glowTexture(scene, name, [r, g, b]) {
  const texture = new BABYLON.DynamicTexture(name, { width: 64, height: 64 }, scene, false);
  const ctx = texture.getContext();
  const spread = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  const tone = (k, a) => `rgba(${[r, g, b].map((v) => Math.round(v + (255 - v) * k)).join()},${a})`;
  [[0, tone(0.8, 1)], [0.18, tone(0.35, 0.75)], [0.5, tone(0, 0.2)], [1, tone(0, 0)]].forEach(([at, color]) => spread.addColorStop(at, color));
  ctx.fillStyle = spread;
  ctx.fillRect(0, 0, 64, 64);
  texture.hasAlpha = true;
  texture.update();
  return texture;
}

/** As luzes, às cores, que se veem de longe no escuro, e o clarão na água. */
export function createGlows(scene) {
  const made = {};
  const TONES = { white: [255, 236, 190], red: [255, 60, 40], green: [70, 255, 110], lamp: [255, 232, 160], pool: [190, 205, 150] };
  const poolOf = (tone) => {
    if (made[tone]) return made[tone];
    const flat = tone === 'pool';
    const material = new BABYLON.StandardMaterial(`rapa-${tone}`, scene);
    material.emissiveTexture = material.opacityTexture = glowTexture(scene, `rapa-${tone}`, TONES[tone]);
    Object.assign(material, { disableLighting: true, disableDepthWrite: true, fogEnabled: false, alphaMode: BABYLON.Constants.ALPHA_ADD, backFaceCulling: false, alpha: flat ? 0.5 : 1, zOffset: flat ? -6 : 0 });
    const model = BABYLON.MeshBuilder.CreatePlane(`rapa-${tone}`, { size: 1 }, scene);
    Object.assign(model, { material, isPickable: false, applyFog: false });
    model.setEnabled(false);
    return (made[tone] = { model, list: [], used: 0, flat });
  };
  return {
    begin() { for (const pool of Object.values(made)) pool.used = 0; },
    /** tone: white, red, green ou lamp; pool: o clarão, deitado na água. size: m. */
    put(tone, x, y, z, size) {
      const pool = poolOf(tone);
      let one = pool.list[pool.used];
      if (!one) {
        one = pool.model.createInstance(pool.model.name);
        one.isPickable = false;
        if (pool.flat) one.rotation.x = Math.PI / 2;
        else one.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
        pool.list.push(one);
      }
      pool.used += 1;
      one.setEnabled(true);
      one.position.set(x, y, z);
      one.scaling.setAll(size);
    },
    end() { for (const { list, used } of Object.values(made)) for (let i = used; i < list.length; i += 1) if (list[i].isEnabled(false)) list[i].setEnabled(false); },
  };
}

/** As boias de amarração, cada uma com a sua cor. */
export function createBuoys(scene, ocean) {
  const TONES = ['#e2641f', '#f0c022', '#e8e2cf', '#c8342b', '#2f8f5b', '#3b78c9'];
  const model = BABYLON.MeshBuilder.CreateSphere('rapa-buoy', { diameter: 1, segments: 10 }, scene);
  const material = new BABYLON.StandardMaterial('rapa-buoy', scene);
  material.specularColor = new BABYLON.Color3(0.1, 0.1, 0.1);
  Object.assign(model, { material, isPickable: false });
  model.registerInstancedBuffer('color', 4);
  model.instancedBuffers.color = new BABYLON.Color4(1, 1, 1, 1);
  model.isVisible = false;
  const list = [];
  return {
    /** spots: [{ x, z, size, tone }]; os que sobram escondem-se. */
    update(spots) {
      spots.forEach(({ x, z, size, tone }, i) => {
        if (!list[i]) {
          list[i] = model.createInstance('rapa-buoy');
          list[i].isPickable = false;
        }
        const buoy = list[i];
        buoy.setEnabled(true);
        buoy.instancedBuffers.color = BABYLON.Color4.FromHexString(`${TONES[tone % TONES.length]}ff`);
        buoy.position.set(x, ocean.heightAt(x, z) + 0.1 * size, z);
        buoy.scaling.setAll(size);
      });
      for (let i = spots.length; i < list.length; i += 1) list[i].setEnabled(false);
    },
  };
}

/** Água à volta dos barcos que andam perto: só os mais chegados, que são poucos à vista. */
const BIG = { wide: 1.27, stern: -4.55, bow: 3.4, rasto: [1.35, 1.5, 2.4] };
const SMALL = { wide: 0.88, stern: -2.38, bow: 2.02, rasto: [1, 1, 1] };
export function createWakes(scene, ocean, { big = 5, small = 4 } = {}) {
  const hulls = [...Array(big).fill(BIG), ...Array(small).fill(SMALL)];
  const water = createCubaWater(scene, ocean, hulls);
  const held = hulls.map(() => null);
  return {
    /** list: [{ craft, root, heading, speed, fish, size, small, far }], o mais perto primeiro. */
    update(dt, list) {
      const wanted = new Map();
      const count = [0, 0];
      for (const one of list) if (count[Number(one.small)]++ < (one.small ? small : big)) wanted.set(one.craft, one);
      held.forEach((craft, i) => { if (craft && !wanted.has(craft)) held[i] = null; });
      for (const [craft, one] of wanted) {
        if (held.includes(craft)) continue;
        const slot = held.findIndex((other, i) => !other && (hulls[i] === SMALL) === one.small);
        if (slot >= 0) held[slot] = craft;
      }
      water.update(dt, held.map((craft) => {
        const one = craft && wanted.get(craft);
        return one ? { shown: true, cuba: one.root, heading: one.heading, speed: one.speed, fish: one.fish, size: one.size } : { shown: false };
      }));
    },
  };
}

/** A rede de outra rapa: as boias em fila e a malha aberta à tona. */
const CORKS = 84;
export function createRivalNet(scene, ocean) {
  const model = BABYLON.MeshBuilder.CreateSphere('rapa-cork', { diameterX: 0.3, diameterY: 0.3, diameterZ: 0.5, segments: 4 }, scene);
  const yellow = new BABYLON.StandardMaterial('rapa-cork', scene);
  yellow.diffuseColor = BABYLON.Color3.FromHexString('#f0c022');
  yellow.emissiveColor = BABYLON.Color3.FromHexString('#5a4508');
  yellow.specularColor = BABYLON.Color3.Black();
  Object.assign(model, { material: yellow, isPickable: false, alwaysSelectAsActiveMesh: true });
  const buffer = new Float32Array(CORKS * 16);
  model.thinInstanceSetBuffer('matrix', buffer, 16, false);
  const positions = new Float32Array(CORKS * 9);
  const colors = new Float32Array(CORKS * 12);
  const indices = [];
  for (let i = 0; i < CORKS - 1; i += 1) for (const c of [0, 1]) indices.push(i * 3 + c, i * 3 + c + 3, i * 3 + c + 1, i * 3 + c + 1, i * 3 + c + 3, i * 3 + c + 4);
  const band = new BABYLON.Mesh('rapa-band', scene);
  const mesh = new BABYLON.StandardMaterial('rapa-band', scene);
  Object.assign(mesh, { backFaceCulling: false, disableLighting: true, specularColor: BABYLON.Color3.Black(), emissiveColor: new BABYLON.Color3(0.05, 0.1, 0.1) });
  Object.assign(new BABYLON.VertexData(), { positions, colors, indices, normals: new Float32Array(CORKS * 9).map((_, i) => Number(i % 3 === 1)) }).applyToMesh(band, true);
  Object.assign(band, { material: mesh, hasVertexAlpha: true, isPickable: false, alwaysSelectAsActiveMesh: true, alphaIndex: 1 });
  const [scale, turn, at, matrix] = [v3(1, 1, 1), new BABYLON.Quaternion(), v3(0, 0, 0), new BABYLON.Matrix()];
  const hide = () => { for (const part of [model, band]) part.setEnabled(false); };
  hide();
  return {
    hide,
    /** path: [{ x, z }], por onde a rede está; middle: { x, z }, o lado de dentro; grow: vezes que as boias crescem. */
    draw(path, middle, grow, night) {
      if (path.length < 2) return hide();
      for (const part of [model, band]) part.setEnabled(true);
      scale.setAll(grow);
      yellow.emissiveColor.set(0.35 * (1 - 0.6 * night), 0.27 * (1 - 0.6 * night), 0.03);
      for (let i = 0; i < CORKS; i += 1) {
        const k = (i / (CORKS - 1)) * (path.length - 1);
        const [a, b] = [path[Math.floor(k)], path[Math.min(path.length - 1, Math.floor(k) + 1)]];
        const f = k % 1;
        const [x, z] = [a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f];
        const y = ocean.heightAt(x, z);
        BABYLON.Quaternion.RotationYawPitchRollToRef(Math.atan2(b.x - a.x, b.z - a.z), 0, 0, turn);
        BABYLON.Matrix.ComposeToRef(scale, turn, at.set(x, y + 0.08, z), matrix);
        matrix.copyToArray(buffer, i * 16);
        const [dx, dz] = [middle.x - x, middle.z - z];
        const far = Math.hypot(dx, dz) || 1;
        for (let c = 0; c < 3; c += 1) {
          const w = Math.min(far, [0, 1.1, 3][c] * grow);
          positions.set([x + (dx / far) * w, y + 0.05 - 0.02 * c, z + (dz / far) * w], (i * 3 + c) * 3);
          colors.set([1, 1, 1, [0.75, 0.42, 0][c]], (i * 3 + c) * 4);
        }
      }
      model.thinInstanceBufferUpdated('matrix');
      band.updateVerticesData('position', positions);
      band.updateVerticesData('color', colors);
    },
  };
}
