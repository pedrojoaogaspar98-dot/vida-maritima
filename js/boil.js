// Água a ferver por cima do cardume: salpicos à superfície e, de perto, a mancha: escura com brilhos, ou prateada quando o peixe sobe todo junto.

import { createSplash } from './spray.js';

const DROPS = 110;
const FULL_SIZE = 55;     // m: mais longe os salpicos crescem, para se verem
const MAX_SIZE = 4;
const STAIN = [80, 35];   // m: a mancha começa a ver-se e vê-se toda
// Pouco peixe, ou mais aberto, mexe menos a água.
const SILVER = 0.45;      // daqui para cima, perto da superfície, os costados já espelham a luz
const LOW = [9, 30];       // m de altura da câmara: vista de baixo, a água salta em borrifos; de cima, mal se veriam
const BURSTS = 230;        // borrifos por segundo, no maior cardume
const FAR = [700, 160];     // m: até onde os borrifos se veem, de dia e de noite
const SPARSE = 0.35;      // peixe espalhado: quase não mexe a água

const clamp01 = (n) => Math.max(0, Math.min(1, n));

export function createBoil(scene, ocean) {
  const material = new BABYLON.StandardMaterial('boil', scene);
  material.diffuseColor = BABYLON.Color3.White();
  material.emissiveColor = new BABYLON.Color3(0.45, 0.48, 0.5);
  material.specularColor = BABYLON.Color3.Black();
  const model = BABYLON.MeshBuilder.CreateSphere('boil-drop', { diameter: 1, segments: 3 }, scene);
  model.material = material;
  const drops = Array.from({ length: DROPS }, (_, i) => {
    const mesh = model.createInstance('boil-drop');
    mesh.isPickable = false;
    mesh.setEnabled(false);
    return { mesh, age: i / DROPS, life: 0.5 + 0.35 * ((i * 0.618) % 1), x: 0, z: 0, tall: 1 };
  });
  model.isVisible = false; // só serve de molde
  const area = { x: 0, z: 0, radius: 1 };
  const splash = new BABYLON.ParticleSystem('splash', 260, scene);
  splash.particleTexture = createSplash(scene);
  splash.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
  splash.emitter = BABYLON.Vector3.Zero();
  splash.updateSpeed = 1 / 60;
  splash.gravity = new BABYLON.Vector3(0, -7, 0);
  [splash.minLifeTime, splash.maxLifeTime] = [0.5, 1.1];
  [splash.minEmitPower, splash.maxEmitPower] = [0.8, 1.2];
  [splash.minInitialRotation, splash.maxInitialRotation] = [0, 6.28];
  splash.startPositionFunction = (_, at) => {
    const [angle, away] = [Math.random() * 2 * Math.PI, 0.8 * area.radius * Math.sqrt(Math.random())];
    const [x, z] = [area.x + Math.cos(angle) * away, area.z + Math.sin(angle) * away];
    at.set(x, ocean.heightAt(x, z), z);
  };
  splash.startDirectionFunction = (_, way) => way.set(Math.random() - 0.5, 1.8 + 3.8 * Math.random() ** 1.5, Math.random() - 0.5);

  return {
    /** clear: quanto se vê a mancha na água (na foz, nada); loose: à solta, sem rede à volta, e só assim salta em borrifos. mood: { boil, size, stain }, quanto ferve agora, de que tamanho e quanto se lê da mancha, de 0 a 1. */
    update(dt, shoal, eye, from, clear = 1, loose = false, mood = { boil: 1, size: 1, stain: 1 }) {
      const distance = Math.hypot(shoal.x - eye.x, shoal.z - eye.z);
      const size = Math.max(1, Math.min(MAX_SIZE, distance / FULL_SIZE)) * Math.max(0.35, Math.min(1, shoal.radius / 9)); // apertado no saco, salpica menos
      const thin = (shoal.layer === 'fundo' || shoal.hushed ? 0 : shoal.scattered ? SPARSE : Math.min(1, 0.4 + 0.4 * shoal.compact + shoal.boxes / 160)) * (1 - 0.9 * shoal.alarm); // assustado, a água acalma
      const strength = mood.boil * thin * shoal.surface * (0.55 + 0.45 * shoal.shallow);
      const near = Math.hypot(shoal.x - from.x, shoal.z - from.z); // da arte, não da câmara
      ocean.showShoal(shoal, strength, mood.stain * clear * thin * shoal.surface * clamp01((STAIN[0] - near) / (STAIN[0] - STAIN[1])), shoal.compact * clamp01((shoal.shallow - SILVER) / (1 - SILVER)));

      const low = clamp01((LOW[1] - eye.y) / (LOW[1] - LOW[0]));
      Object.assign(area, { x: shoal.x, z: shoal.z, radius: shoal.radius * mood.size });
      splash.emitRate = BURSTS * strength * low * (loose && distance < FAR[Number(ocean.dusk.night > 0.4)] ? 1 : 0);
      [splash.minSize, splash.maxSize] = [Math.sqrt(size), 3 * Math.sqrt(size)];
      const light = 1 - 0.6 * ocean.dusk.night;
      splash.color1.set(light, light, light, 1);
      splash.color2.set(0.8 * light, 0.9 * light, 0.95 * light, 0.85);
      splash.colorDead.set(light, light, light, 0.1);
      if (splash.emitRate > 0 && !splash.isStarted()) splash.start();
      drops.forEach((drop, i) => {
        drop.age += dt / drop.life;
        if (drop.age >= 1) {
          drop.age %= 1;
          const angle = Math.random() * 2 * Math.PI;
          const away = shoal.radius * mood.size * 0.85 * Math.sqrt(Math.random());
          drop.x = Math.cos(angle) * away;
          drop.z = Math.sin(angle) * away;
          drop.tall = 0.4 + 0.6 * Math.random();
          drop.on = i / DROPS < strength * mood.size * Math.min(1, Math.max(0.5, shoal.radius / 15));
        }
        drop.mesh.setEnabled(Boolean(drop.on));
        if (!drop.on) return;
        const [x, z] = [shoal.x + drop.x, shoal.z + drop.z];
        const up = Math.sin(Math.PI * drop.age);
        drop.mesh.position.set(x, ocean.heightAt(x, z) + up * 0.45 * drop.tall * size, z);
        const wide = 0.16 * size * (1 - 0.5 * low);
        drop.mesh.scaling.set(wide, (0.1 + 0.4 * up * drop.tall) * size, wide);
      });
    },
  };
}
