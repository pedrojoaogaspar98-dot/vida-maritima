// Cabos que se mexem: forma que um cabo toma entre dois pontos e malha que a acompanha.

/** Quanto descai, a meio, um cabo deste comprimento entre pontos a esta distância. Esticado: 0. */
export const sagOf = (distance, length) => Math.sqrt(Math.max(0, (3 * distance * (length - distance)) / 8));

/** Pontos de um cabo pendurado de from a to; surfaceAt(x, z) é onde ele pousa (água ou areia). */
export function hang(from, to, length, surfaceAt, steps = 20) {
  const sag = sagOf(BABYLON.Vector3.Distance(from, to), length);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const k = i / steps;
    const point = BABYLON.Vector3.Lerp(from, to, k);
    point.y -= 4 * sag * k * (1 - k);
    if (i > 0 && i < steps) point.y = Math.max(point.y, surfaceAt(point.x, point.z) + 0.03);
    return point;
  });
}

/** Cabo redesenhado com draw(pontos), sempre com o mesmo número de pontos. */
export function createRope(scene, material, radius) {
  let mesh = null;
  return {
    show(on) { mesh?.setEnabled(on); },
    /** thick: m de raio, se não for o de sempre. */
    draw(path, thick = radius) {
      const shape = { path, radius: thick, tessellation: 7 };
      if (mesh) {
        BABYLON.MeshBuilder.CreateTube('rope', { ...shape, instance: mesh });
        return;
      }
      mesh = BABYLON.MeshBuilder.CreateTube('rope', { ...shape, updatable: true }, scene);
      mesh.material = material;
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = true;
    },
  };
}
