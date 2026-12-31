// A espirrada de cada argola que cai na água, a arrear: umas gotas para cima e uma roda de espuma que abre e se apaga.
import { play } from './effects.js';
import { createSplash } from './spray.js';

// ===== VALORES PARA AFINAR =====
const GOTAS = 16;         // por argola
const RODA = [0.5, 2.6];  // m de largura da roda de espuma, ao nascer e a apagar-se
const DURA = 1.1;         // s
// ===============================
const POOL = 5; // rodas ao mesmo tempo

export function createRingSplash(scene, ocean) {
  const drops = new BABYLON.ParticleSystem('ring-splash', 120, scene);
  drops.particleTexture = createSplash(scene);
  drops.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
  drops.emitter = BABYLON.Vector3.Zero();
  drops.createPointEmitter(new BABYLON.Vector3(-0.9, 2.6, -0.9), new BABYLON.Vector3(0.9, 4.4, 0.9));
  drops.gravity = new BABYLON.Vector3(0, -9, 0);
  [drops.minLifeTime, drops.maxLifeTime] = [0.45, 0.85];
  [drops.minSize, drops.maxSize] = [0.35, 0.8];
  [drops.minEmitPower, drops.maxEmitPower] = [0.7, 1.1];
  [drops.minInitialRotation, drops.maxInitialRotation] = [0, 6.28];
  drops.updateSpeed = 1 / 60;
  drops.emitRate = 0;

  const texture = new BABYLON.DynamicTexture('ring-foam', { width: 64, height: 64 }, scene, true);
  const ctx = texture.getContext();
  const spread = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  [[0, 0.25], [0.5, 0.1], [0.78, 0.95], [1, 0]].forEach(([at, alpha]) => spread.addColorStop(at, `rgba(255,255,255,${alpha})`));
  ctx.fillStyle = spread;
  ctx.fillRect(0, 0, 64, 64);
  texture.hasAlpha = true;
  texture.update();
  const wheels = Array.from({ length: POOL }, () => {
    const material = new BABYLON.StandardMaterial('lamp-ring-foam', scene); // lamp: a noite não lhe mexe, a cor vem daqui
    material.opacityTexture = texture;
    material.disableLighting = true;
    const mesh = BABYLON.MeshBuilder.CreateGround('ring-foam', { width: 1, height: 1 }, scene);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.setEnabled(false);
    return { mesh, material, age: DURA };
  });
  let next = 0;

  return {
    at(x, z) {
      const y = ocean.heightAt(x, z);
      const light = 1 - 0.5 * ocean.dusk.night;
      drops.emitter.set(x, y + 0.05, z);
      drops.color1.set(light, light, light, 1);
      drops.color2.set(0.85 * light, 0.94 * light, 0.97 * light, 0.85);
      drops.colorDead.set(light, light, light, 0.1);
      drops.manualEmitCount = GOTAS;
      if (!drops.isStarted()) drops.start();
      const wheel = wheels[next = (next + 1) % POOL];
      wheel.age = 0;
      wheel.material.emissiveColor.set(0.95 * light, light, light);
      wheel.mesh.position.set(x, y, z);
      play('splash', 0.7, { x, z }, 45);
    },
    update(dt) {
      for (const wheel of wheels) {
        const on = wheel.age < DURA;
        if (wheel.mesh.isEnabled() !== on) wheel.mesh.setEnabled(on);
        if (!on) continue;
        wheel.age += dt;
        const k = Math.min(1, wheel.age / DURA);
        const { position } = wheel.mesh;
        wheel.mesh.scaling.setAll(RODA[0] + (RODA[1] - RODA[0]) * Math.sqrt(k));
        position.y = ocean.heightAt(position.x, position.z) + 0.12;
        wheel.mesh.visibility = 0.9 * (1 - k);
      }
    },
  };
}
