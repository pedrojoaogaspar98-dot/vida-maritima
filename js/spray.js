// Salpicos que a proa levanta dos dois lados, mais altos e mais cheios quanto mais depressa a arte anda.

// ===== VALORES PARA AFINAR =====
const GOTAS = 300;      // borrifos por segundo, a toda a força
const NOS = [1.2, 4.6]; // m/s da arte: a que começam e a que estão cheios
// ===============================
const MOST = 300;
const CUT = { ahead: 5.9, side: 0.25 }; // m do meio da arte: onde a proa corta a água

/** Um borrifo: muitas gotas soltas, mais juntas ao meio. */
export function createSplash(scene) {
  const size = 64;
  const alpha = new Float32Array(size * size);
  const chance = (n) => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); }; // ao acaso, mas sempre igual
  for (let n = 0; n < 90; n++) {
    const angle = chance(n) * 6.28;
    const away = 27 * chance(n + 200) ** 0.8;
    const [cx, cy] = [32 + Math.cos(angle) * away, 32 + Math.sin(angle) * away];
    const r = 0.7 + 2.4 * chance(n + 500) ** 2 * (1 - away / 40);
    for (let y = Math.max(0, Math.floor(cy - r - 1)); y <= Math.min(size - 1, cy + r + 1); y++) {
      for (let x = Math.max(0, Math.floor(cx - r - 1)); x <= Math.min(size - 1, cx + r + 1); x++) {
        alpha[y * size + x] = Math.max(alpha[y * size + x], Math.min(1, Math.max(0, r + 0.5 - Math.hypot(x - cx, y - cy))));
      }
    }
  }
  const pixels = new Uint8Array(size * size * 4).fill(255);
  alpha.forEach((a, i) => { pixels[i * 4 + 3] = 255 * a; });
  return BABYLON.RawTexture.CreateRGBATexture(pixels, size, size, scene, true, false, BABYLON.Texture.TRILINEAR_SAMPLINGMODE);
}

export function createSpray(scene, boat, ocean) {
  const drops = new BABYLON.ParticleSystem('spray', MOST, scene);
  drops.particleTexture = createSplash(scene);
  drops.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
  drops.emitter = BABYLON.Vector3.Zero();
  [drops.minInitialRotation, drops.maxInitialRotation] = [0, 6.28];
  drops.gravity = new BABYLON.Vector3(0, -7, 0);
  [drops.minLifeTime, drops.maxLifeTime] = [0.5, 1.1];
  [drops.minEmitPower, drops.maxEmitPower] = [0.8, 1.2];
  drops.updateSpeed = 1 / 60;
  let push = 0; // força, de 0 a 1
  let side = 1; // ora de um lado, ora do outro
  drops.startPositionFunction = (_, at) => {
    side = -side;
    const [s, c] = [Math.sin(boat.heading), Math.cos(boat.heading)];
    const back = 1.6 * Math.random();
    const [ahead, out] = [(CUT.ahead - back) * boat.grow, side * (CUT.side + 0.42 * back) * boat.grow];
    const [x, z] = [boat.position.x + s * ahead + c * out, boat.position.z + c * ahead - s * out];
    at.set(x, ocean.heightAt(x, z) + 0.05, z);
  };
  drops.startDirectionFunction = (_, way) => {
    const [s, c] = [Math.sin(boat.heading), Math.cos(boat.heading)];
    const out = side * (1 + 3 * Math.random()) * boat.grow;
    const ahead = boat.speed * (0.95 + 0.6 * Math.random());
    way.set(s * ahead + c * out, (1.2 + 4.4 * Math.random() ** 1.6) * (0.4 + 0.6 * push), c * ahead - s * out);
  };

  return {
    update(on, night) {
      push = Math.max(0, Math.min(1, (boat.speed - NOS[0]) / (NOS[1] - NOS[0])));
      drops.emitRate = on ? GOTAS * push : 0;
      [drops.minSize, drops.maxSize] = [0.25, 0.8];
      const light = 1 - 0.55 * night;
      drops.color1.set(light, light, light, 1);
      drops.color2.set(0.85 * light, 0.94 * light, 0.97 * light, 0.8);
      drops.colorDead.set(light, light, light, 0.15);
      if (on && !drops.isStarted()) drops.start();
    },
  };
}
