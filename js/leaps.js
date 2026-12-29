// Peixe a saltar: dentro do cerco, tanto mais quanto mais peixe ficou cercado; e, de dia, por cima do cardume à solta, um aqui e outro ali.

import { play } from './effects.js';

const TIME = 0.95;   // s de um salto
const FULL = 36;     // caixas para saltarem todos

const FULL_SIZE = 45; // m: mais longe crescem, para se verem
const MAX_SIZE = 3;

/** count: quantos peixes; rest: s, a mais ou menos, entre os saltos de cada um. */
export function createLeaps(scene, ocean, { count = 40, rest = 1.4 } = {}) {
  const material = new BABYLON.StandardMaterial('leap', scene);
  material.diffuseColor = BABYLON.Color3.FromHexString('#d7e2ea');
  material.emissiveColor = new BABYLON.Color3(0.45, 0.48, 0.5);
  const model = BABYLON.MeshBuilder.CreateSphere('leap', { diameterX: 0.2, diameterY: 0.34, diameterZ: 1.05, segments: 5 }, scene);
  model.material = material;
  const fish = Array.from({ length: count }, (_, i) => {
    const mesh = model.createInstance('leap-fish');
    mesh.isPickable = false;
    mesh.setEnabled(false);
    return { mesh, wait: i * 0.1 * rest, x: 0, z: 0, way: 0, tall: 1, fly: 0 };
  });
  model.isVisible = false; // só serve de molde
  return {
    /** boxes: caixas de peixe cercado; 0 esconde. area: { x, z, radius }. eye: donde se vê, se for de longe. */
    update(dt, boxes, area, eye = area) {
      const size = Math.max(1, Math.min(MAX_SIZE, Math.hypot(area.x - eye.x, area.z - eye.z) / FULL_SIZE));
      const jumping = Math.ceil(count * Math.min(1, boxes / FULL));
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
        const x = f.x + Math.sin(f.way) * f.fly * 1.6 * size;
        const z = f.z + Math.cos(f.way) * f.fly * 1.6 * size;
        f.mesh.setEnabled(true);
        f.mesh.position.set(x, ocean.heightAt(x, z) - 0.2 * size + f.tall * size * Math.sin(Math.PI * f.fly), z);
        f.mesh.scaling.setAll(size);
        f.mesh.rotation.set(-1.1 * Math.cos(Math.PI * f.fly), f.way, 0);
        if (f.fly >= 1) {
          f.fly = 0;
          play('splash', 0.6, f, 30);
          f.wait = 0.3 + Math.random() * rest;
        }
        return undefined;
      });
    },
  };
}
