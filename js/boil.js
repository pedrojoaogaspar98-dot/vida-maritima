// Água a ferver por cima do cardume: salpicos à superfície e, de perto, a mancha: escura com brilhos, ou prateada quando o peixe sobe todo junto.

const DROPS = 72;
const FULL_SIZE = 55;     // m: mais longe os salpicos crescem, para se verem
const MAX_SIZE = 4;
const STAIN = [80, 35];   // m: a mancha começa a ver-se e vê-se toda
// Pouco peixe, ou mais aberto, mexe menos a água.
const SILVER = 0.45;      // daqui para cima, perto da superfície, os costados já espelham a luz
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

  return {
    /** clear: quanto se vê a mancha na água (na foz, nada). */
    update(dt, shoal, eye, from, clear = 1) {
      const distance = Math.hypot(shoal.x - eye.x, shoal.z - eye.z);
      const size = Math.max(1, Math.min(MAX_SIZE, distance / FULL_SIZE)) * Math.max(0.35, Math.min(1, shoal.radius / 9)); // apertado no saco, salpica menos
      const thin = (shoal.layer === 'fundo' || shoal.hushed ? 0 : shoal.scattered ? SPARSE : Math.min(1, 0.4 + 0.4 * shoal.compact + shoal.boxes / 160)) * (1 - 0.9 * shoal.alarm); // assustado, a água acalma
      const strength = thin * shoal.surface * (0.55 + 0.45 * shoal.shallow);
      const near = Math.hypot(shoal.x - from.x, shoal.z - from.z); // da arte, não da câmara
      ocean.showShoal(shoal, strength, clear * thin * shoal.surface * clamp01((STAIN[0] - near) / (STAIN[0] - STAIN[1])), shoal.compact * clamp01((shoal.shallow - SILVER) / (1 - SILVER)));

      drops.forEach((drop, i) => {
        drop.age += dt / drop.life;
        if (drop.age >= 1) {
          drop.age %= 1;
          const angle = Math.random() * 2 * Math.PI;
          const away = shoal.radius * 0.85 * Math.sqrt(Math.random());
          drop.x = Math.cos(angle) * away;
          drop.z = Math.sin(angle) * away;
          drop.tall = 0.4 + 0.6 * Math.random();
          drop.on = i / DROPS < strength * Math.min(1, Math.max(0.5, shoal.radius / 15));
        }
        drop.mesh.setEnabled(Boolean(drop.on));
        if (!drop.on) return;
        const [x, z] = [shoal.x + drop.x, shoal.z + drop.z];
        const up = Math.sin(Math.PI * drop.age);
        drop.mesh.position.set(x, ocean.heightAt(x, z) + up * 0.45 * drop.tall * size, z);
        drop.mesh.scaling.set(0.16 * size, (0.1 + 0.4 * up * drop.tall) * size, 0.16 * size);
      });
    },
  };
}
