// As lanternas da arte, de noite, desde que se pega a boia até a rede estar arrumada: alumiam o convés e a rede que está perto.
// São duas à vista, e a luz delas não é uma lâmpada a mais no motor 3D: clareiam-se as que já há, a rede e a água, para não pesar no telemóvel.
import { boatMaterials, createWorkshop } from './arte.js';
import { glowMaterial } from './lamps.js';

// ===== VALORES PARA AFINAR =====
/** barcos: vezes a luz da noite nos barcos e na gente; rede: que parte do escuro sai de toda a rede, para se ler a malha; mar: o mesmo na água; clarao: a luz na água e na rede ao pé da arte. */
export const LANTERNA = { barcos: 2.1, rede: 0.6, mar: 0.3, clarao: 0.6 };
// ===============================

const FADE = 1.5; // s a acender e a apagar
const SPOTS = [[0.62, 2.55, 2.2], [0.95, 2.05, -2.55]]; // à proa e à popa, a estibordo
const FEET = [1.75, 1.2]; // altura donde sai a vara de cada uma

export function createLanterns({ scene, boat, environment, ocean, seine }) {
  const mats = boatMaterials(scene);
  const node = new BABYLON.TransformNode('lanterns', scene);
  node.parent = boat.root;
  const shop = createWorkshop(scene);
  const bulb = mats.white.clone('lamp-lantern');
  bulb.emissiveColor = new BABYLON.Color3(1, 0.86, 0.55);
  SPOTS.forEach(([x, y, z], i) => {
    shop.cylinder(mats.metal, [0.03, 0.03, y - FEET[i]], [x + 0.1, (y + FEET[i]) / 2, z], [0, 0, 0], 6);
    shop.cylinder(mats.metal, [0.02, 0.02, 0.14], [x + 0.04, y, z], [0, 0, Math.PI / 2], 6);
    shop.cylinder(bulb, [0.09, 0.09, 0.14], [x, y - 0.12, z], [0, 0, 0], 10);
    for (const dy of [-0.2, -0.03]) shop.cylinder(mats.metal, [0.12, 0.12, 0.03], [x, y + dy, z], [0, 0, 0], 10);
  });
  shop.finish(node);
  for (const [x, y, z] of SPOTS) {
    const glow = BABYLON.MeshBuilder.CreatePlane('lantern-glow', { size: 1.1 }, scene);
    glow.material = glowMaterial(scene);
    glow.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    glow.isPickable = false;
    glow.parent = node;
    glow.position.set(x, y - 0.12, z);
  }
  node.setEnabled(false);
  let lit = 0;

  return {
    /** on: a trabalhar na rede; night: quanto é noite, de 0 a 1; moonlight: a lua de hoje. */
    update(dt, on, night, moonlight) {
      const before = lit;
      lit = Math.max(0, Math.min(1, lit + (on && night > 0 ? dt : -dt) / FADE));
      if (lit === 0 && before === 0) return;
      node.setEnabled(lit > 0 && night > 0.4);
      const power = lit * night;
      environment.setLantern(power * (LANTERNA.barcos - 1));
      ocean.setNight(night * (1 - LANTERNA.mar * lit), moonlight);
      ocean.setLamp(2, boat.position.x, boat.position.z, LANTERNA.clarao * power);
      seine.setNight(night * (1 - LANTERNA.rede * lit), { x: boat.position.x, z: boat.position.z, power: LANTERNA.clarao * power });
    },
  };
}
