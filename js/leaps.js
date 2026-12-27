// Peixe a saltar dentro do cerco, tanto mais quanto mais peixe ficou cercado.

import { play } from './effects.js';

const COUNT = 40;
const TIME = 0.95;   // s de um salto
const FULL = 36;     // caixas para saltarem todos

export function createLeaps(scene, ocean) {
  const material = new BABYLON.StandardMaterial('leap', scene);
  material.diffuseColor = BABYLON.Color3.FromHexString('#d7e2ea');
  material.emissiveColor = new BABYLON.Color3(0.45, 0.48, 0.5);
  const model = BABYLON.MeshBuilder.CreateSphere('leap', { diameterX: 0.2, diameterY: 0.34, diameterZ: 1.05, segments: 5 }, scene);
  model.material = material;
  const fish = Array.from({ length: COUNT }, (_, i) => {
    const mesh = model.createInstance('leap-fish');
    mesh.isPickable = false;
    mesh.setEnabled(false);
    return { mesh, wait: i * 0.13, x: 0, z: 0, way: 0, tall: 1, fly: 0 };
  });
  model.isVisible = false; // só serve de molde
  return {
    /** boxes: caixas de peixe cercado; 0 esconde. area: { x, z, radius }. */
    update(dt, boxes, area) {
      const jumping = Math.ceil(COUNT * Math.min(1, boxes / FULL));
      fish.forEach((f, i) => {
        const on = boxes > 0 && i < jumping;
        if (!on) return f.mesh.setEnabled(false);
        f.wait -= dt;
        if (f.wait > 0) return f.mesh.setEnabled(false);
        if (f.fly === 0) {
          const [angle, away] = [Math.random() * 2 * Math.PI, area.radius * Math.sqrt(Math.random())];
          f.x = area.x + Math.cos(angle) * away;
          f.z = area.z + Math.sin(angle) * away;
          f.way = Math.random() * 2 * Math.PI;
          f.tall = 0.7 + Math.random() * 0.9;
        }
        f.fly += dt / TIME;
        const x = f.x + Math.sin(f.way) * f.fly * 1.6;
        const z = f.z + Math.cos(f.way) * f.fly * 1.6;
        f.mesh.setEnabled(true);
        f.mesh.position.set(x, ocean.heightAt(x, z) - 0.2 + f.tall * Math.sin(Math.PI * f.fly), z);
        f.mesh.rotation.set(-1.1 * Math.cos(Math.PI * f.fly), f.way, 0);
        if (f.fly >= 1) {
          f.fly = 0;
          play('splash', 0.6, f, 30);
          f.wait = 0.3 + Math.random() * 1.4;
        }
        return undefined;
      });
    },
  };
}
