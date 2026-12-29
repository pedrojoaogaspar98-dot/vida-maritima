// Água embarcada: vê-se nos espaços fundos da popa e da proa, a subir à volta dos bidões e do peixe.
import { HOLD_Y, closestSection, widthAt } from './arte.js';

const WELLS = [[-4.05, -3.05], [0.85, 2.3]]; // popa e proa: z de cada espaço
const DEEP = 0.62;                          // m de água, com a arte cheia dela

/** Devolve show(parte), de 0 a 1. */
export function createBilge(scene, parent) {
  const skin = new BABYLON.StandardMaterial('bilge', scene);
  skin.diffuseColor = BABYLON.Color3.FromHexString('#3d6f80');
  skin.specularColor = new BABYLON.Color3(0.5, 0.5, 0.5);
  skin.alpha = 0.72;
  skin.backFaceCulling = false;
  const pools = WELLS.map(([from, to], n) => {
    const rim = Array.from({ length: 7 }, (_, i) => {
      const z = from + ((to - from) * i) / 6;
      return [Math.max(0.05, widthAt(closestSection(z), HOLD_Y + 0.3) - 0.08), z];
    });
    const mesh = BABYLON.MeshBuilder.CreateRibbon(`bilge-${n}`, {
      pathArray: [-1, 1].map((side) => rim.map(([x, z]) => new BABYLON.Vector3(side * x, 0, z))),
    }, scene);
    mesh.material = skin;
    mesh.parent = parent;
    mesh.isPickable = false;
    mesh.setEnabled(false);
    return mesh;
  });
  return (share) => {
    for (const mesh of pools) {
      if (mesh.isEnabled() !== share > 0.02) mesh.setEnabled(share > 0.02);
      mesh.position.y = HOLD_Y + 0.02 + DEEP * share;
    }
  };
}
