// Carros de carga que vão à praia: cabina e caixa, sem marca. A frente é +z.

/** open: caixa aberta, de taipais baixos, para a rede; senão é a caixa branca fechada do carro do fresco. */
export function buildTruck(scene, { open = false } = {}) {
  const node = new BABYLON.TransformNode('truck', scene);
  const cabin = open ? '#3f7d46' : '#2467a8';
  const groups = new Map();
  const add = (hex, mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    if (!groups.has(hex)) groups.set(hex, []);
    groups.get(hex).push(mesh);
    return mesh;
  };
  const box = (hex, width, height, depth, x, y, z) => add(hex, BABYLON.MeshBuilder.CreateBox('truck', { width, height, depth }, scene), x, y, z);
  if (open) {
    box('#8a6a42', 2.05, 0.1, 3.7, 0, BED.floor - 0.05, BED.z);
    for (const side of [-1, 1]) {
      box('#5c9a62', 0.07, 0.5, 3.7, side * 1.0, BED.floor + 0.25, BED.z);
      for (const z of [-2.7, -1.5, -0.35, 0.8]) box('#2d5a33', 0.1, 0.56, 0.08, side * 1.01, BED.floor + 0.25, z);
    }
    box('#5c9a62', 2.05, 0.8, 0.07, 0, BED.floor + 0.4, 0.87);
    box('#5c9a62', 2.0, 0.07, 0.5, 0, BED.floor - 0.05, -3.02); // taipal de trás descido
  } else {
    box('#eef1f0', 2.05, 2.0, 3.7, 0, 1.95, -0.95);
    box('#2f7fb8', 2.09, 0.22, 3.74, 0, 1.4, -0.95);
    box('#10161b', 1.84, 1.7, 0.03, 0, 1.95, -2.83); // de portas abertas, para se carregar por trás
    for (const side of [-1, 1]) box('#dfe4e4', 0.05, 1.86, 0.95, side * 1.03, 1.95, -3.28);
  }
  box('#30343c', 1.7, 0.2, 5.6, 0, 0.78, 0);
  box(cabin, 1.95, 1.0, 1.6, 0, 1.3, 1.85);
  box(cabin, 1.85, 0.8, 1.25, 0, 2.15, 1.7);
  box('#1b262e', 1.65, 0.58, 0.04, 0, 2.16, 2.33);
  for (const side of [-1, 1]) {
    box('#1b262e', 0.04, 0.5, 0.8, side * 0.93, 2.16, 1.75);
    box('#f6eec2', 0.3, 0.2, 0.05, side * 0.7, 1.2, 2.66);
    for (const z of [1.75, -1.7]) {
      add('#17181a', BABYLON.MeshBuilder.CreateCylinder('wheel', { diameter: 0.86, height: 0.28, tessellation: 18 }, scene), side * 0.86, 0.43, z).rotation.z = Math.PI / 2;
      add('#a9b1b5', BABYLON.MeshBuilder.CreateCylinder('hub', { diameter: 0.4, height: 0.3, tessellation: 12 }, scene), side * 0.86, 0.43, z).rotation.z = Math.PI / 2;
    }
  }
  box('#30343c', 1.95, 0.2, 0.12, 0, 0.75, 2.68);
  for (const [hex, parts] of groups) {
    const material = new BABYLON.StandardMaterial(`truck-${hex}`, scene);
    material.diffuseColor = BABYLON.Color3.FromHexString(hex);
    material.specularColor = new BABYLON.Color3(0.06, 0.06, 0.06);
    const mesh = BABYLON.Mesh.MergeMeshes(parts, true);
    mesh.material = material;
    mesh.parent = node;
    mesh.isPickable = false;
  }
  return node;
}

/** Caixa aberta: altura do chão dela e z do meio. */
export const BED = { floor: 1.0, z: -0.95 };
