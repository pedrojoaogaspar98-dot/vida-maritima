// O peixe na proa da arte: quando o dourado ou as cubas já não levam mais, o que sobra vai para o espaço aberto da proa.
// O monte cresce com as caixas e o guincheiro despeja lá o salabardo.
import { HOLD_Y } from './arte.js';
import { createSwarm } from './catch.js';
import { BOW_BOXES } from './fish.js';
import { createPile } from './pile.js';
import { DUMP_AT, HOOP, createScoop } from './salabardo.js';

const FISH = 170;                            // peixes à vista por cima do monte
const SPACE = { middle: 1.15, aft: 0.36, fore: 0.55, start: 0.22, top: 0.95, heavy: 14, full: BOW_BOXES, dump: { x: -0.35, z: 1.15 } }; // entre a divisão do meio e o piso da proa
const HOLDER = [0.3, 1.36];                  // x e z de quem tem o salabardo
const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const smooth = (t) => t * t * (3 - 2 * t);
const between = (k, from, to) => smooth(clamp01((k - from) / (to - from)));

export function createBowFish(scene, boat) {
  const pile = createPile(createSwarm(scene, 'bow-fish', FISH), FISH, boat.root, SPACE);
  const wood = new BABYLON.StandardMaterial('bow-scoop-wood', scene);
  wood.diffuseColor = BABYLON.Color3.FromHexString('#a5814f');
  wood.specularColor = BABYLON.Color3.Black();
  const scoop = createScoop(scene, boat.root, wood);
  const show = (on) => { for (const mesh of [...scoop.meshes, scoop.pole.mesh]) mesh.setEnabled(on); };
  show(false);
  scoop.fish.show(0);

  /** Quanto pisam acima do fundo: enterram-se um pouco no peixe. */
  const footing = () => Math.max(0, pile.topAt(0, SPACE.middle) - HOLD_Y - 0.28);

  return {
    /** boxes: caixas na proa. k: a volta do salabardo, de 0 a 1; from: o meio da cova, no mundo. */
    update(dt, boxes, k = 0, from = null) {
      pile.setLoad(boxes);
      pile.spread(dt);
      pile.update(dt);
      const { deckhands } = boat;
      deckhands.footing = footing();
      const on = k > 0 && from !== null;
      show(on);
      deckhands.scoop = null;
      if (!on) return void scoop.fish.show(0);
      // Mergulha na cova, sobe por cima da borda, vira no monte e volta.
      const dip = BABYLON.Vector3.TransformCoordinates(from, BABYLON.Matrix.Invert(boat.root.computeWorldMatrix(true)));
      const over = v3(SPACE.dump.x, Math.max(1.5, pile.topAt(SPACE.dump.x, SPACE.dump.z) + 0.6), SPACE.dump.z);
      const away = between(k, 0.25, DUMP_AT - 0.08) * (1 - between(k, DUMP_AT + 0.08, 1));
      const at = BABYLON.Vector3.Lerp(dip, over, away);
      at.y += 1.0 * Math.sin(Math.PI * away) + 0.35 * (1 - away) * (1 - Math.sin(Math.PI * clamp01(k / 0.3)));
      scoop.node.position.copyFrom(at);
      scoop.node.rotation.set(0, 0, 1.5 * Math.sin(Math.PI * clamp01((k - DUMP_AT + 0.08) / 0.2)));
      scoop.fish.show(k > 0.15 && k < DUMP_AT ? 14 : 0);
      const grip = v3(HOLDER[0], HOLD_Y + footing() + 1.2, HOLDER[1]);
      const along = grip.subtract(at).normalize();
      scoop.pole.aim(at.add(along.scale(HOOP)), along);
      const reach = Math.min(2.7, BABYLON.Vector3.Distance(grip, at));
      const hand = (slide) => at.add(along.scale(Math.max(0.45, reach - slide)));
      deckhands.scoop = { x: HOLDER[0], z: HOLDER[1], turn: Math.atan2(at.x - HOLDER[0], at.z - HOLDER[1]), hands: [hand(0.42), hand(0)] };
    },
  };
}
