// Outra arte que passa ao longe, durante a viagem: o casco, o mastro com o pilo-pilo, o motor e três homens. Só se faz quando é precisa.
import { FLOAT_Y, MOTOR_MOUNT, NET, boatMaterials, bowDeckY, buildHull, buildOutboard, buildStern, createWorkshop } from './arte.js';
import { createWorker } from './crew.js';
import { buildMast, createPiloPilo } from './mast.js';
import { restOnWaves } from './ocean.js';

const AT = { side: -95, ahead: 130 }; // m, vista da nossa: cruza por bombordo, ao contrário
const SPEED = 3.2;                    // m/s
const STAYS = 75;                     // s à vista
const MAST_Z = 2.05;
const MEN = [['bibBlue', 0.5, -1.4], ['orange', -0.6, 0.2], ['blue', 0.2, 2.7]]; // roupa, lado e ao comprido

export function createPassing(scene, ocean) {
  let arte = null;
  let left = 0;
  let heading = 0;

  function build() {
    const mats = boatMaterials(scene);
    const root = new BABYLON.TransformNode('passing-arte', scene);
    const shop = createWorkshop(scene);
    buildHull(shop, mats);
    buildStern(shop, mats);
    buildMast(shop, mats, MAST_Z, bowDeckY(MAST_Z));
    shop.rounded(mats.rubber, [2, 0.6, NET.to - NET.from], [0, NET.base + 0.25, (NET.from + NET.to) / 2], 0.3); // o monte da rede
    const light = createPiloPilo(scene, shop, mats, root, MAST_Z);
    shop.finish(root);
    const outboard = buildOutboard(scene, mats);
    outboard.node.parent = root;
    outboard.node.position.set(...MOTOR_MOUNT);
    for (const [outfit, x, z] of MEN) createWorker(scene, root, outfit, {}).stand(x, z > 2 ? bowDeckY(z) : NET.base + 0.5, z);
    return { root, light };
  }

  return {
    start(boat) {
      arte ??= build();
      const [sin, cos] = [Math.sin(boat.heading), Math.cos(boat.heading)];
      const { side, ahead } = AT;
      arte.root.position.set(boat.position.x + side * cos + ahead * sin, 0, boat.position.z - side * sin + ahead * cos);
      arte.root.setEnabled(true);
      arte.night = boat.night;
      heading = boat.heading + Math.PI - 0.12;
      left = STAYS;
    },
    stop() {
      left = 0;
      arte?.root.setEnabled(false);
    },
    update(dt) {
      if (left <= 0) return;
      left -= dt;
      const { root, light } = arte;
      const { position } = root;
      position.x += Math.sin(heading) * SPEED * dt;
      position.z += Math.cos(heading) * SPEED * dt;
      const { level, pitch, roll } = restOnWaves(ocean, position, heading, 3.6, 1.3);
      position.y = level + FLOAT_Y;
      root.rotation.set(pitch, heading, roll);
      light.update(dt, arte.night);
      if (left <= 0) root.setEnabled(false);
    },
  };
}
