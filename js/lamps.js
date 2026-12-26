// As luzes, à parte das cubas: uma jangada pequena com quatro lâmpadas. Vai arrumada na cuba e, no sítio, o homem das luzes
// põe-na na água, ao lado, ligada ao gerador por um cabo.
import { boatMaterials, createWorkshop } from './arte.js';
import { createRope, hang } from './ropes.js';

const PLACING = 3;       // s a pôr ou a tirar da água
const BAR = 1.22;        // m, altura da travessa das lâmpadas
const BULBS = [[-0.42, 0], [-0.14, 0], [0.14, 0], [0.42, 0]];
const CABLE = 3.4;       // m

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** Lâmpada com o prato por cima. */
function buildLamp(shop, mats, [x, y, z], bulb) {
  shop.cylinder(mats.white, [0.07, 0.25, 0.11], [x, y, z], [0, 0, 0], 16);
  shop.cylinder(mats.rubber, [0.06, 0.06, 0.09], [x, y + 0.08, z], [0, 0, 0], 10);
  shop.sphere(bulb, 0.14, [x, y - 0.07, z], 8);
}

/** Jangada de tábuas sobre dois flutuadores, com o poste e a travessa das lâmpadas. */
export function buildLampFloat(shop, mats, bulb = mats.yellow) {
  for (const side of [-1, 1]) shop.cylinder(mats.blue, [0.2, 0.2, 0.62], [side * 0.2, 0.1, 0], [Math.PI / 2, 0, 0], 14);
  for (const z of [-0.22, 0, 0.22]) shop.box(mats.trim, [0.62, 0.035, 0.17], [0, 0.215, z]);
  shop.cylinder(mats.metal, [0.045, 0.045, BAR - 0.2], [0, BAR / 2 + 0.1, 0], [0, 0, 0], 10);
  shop.cylinder(mats.metal, [0.035, 0.035, 0.96], [0, BAR, 0], [0, 0, Math.PI / 2], 8);
  for (const side of [-1, 1]) shop.tube(mats.metal, [v3(side * 0.26, 0.23, 0), v3(0, 0.75, 0)], 0.012, 6);
  for (const [x, z] of BULBS) buildLamp(shop, mats, [x, BAR - 0.11, z], bulb);
}

function createGlow(scene) {
  const texture = new BABYLON.DynamicTexture('lamp-glow', { width: 64, height: 64 }, scene, false);
  const ctx = texture.getContext();
  const spread = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  [[0, 'rgba(255,246,205,1)'], [0.25, 'rgba(255,232,160,.5)'], [1, 'rgba(255,220,130,0)']].forEach(([at, color]) => spread.addColorStop(at, color));
  ctx.fillStyle = spread;
  ctx.fillRect(0, 0, 64, 64);
  texture.hasAlpha = true;
  texture.update();
  const shine = new BABYLON.StandardMaterial('lamp-shine', scene);
  shine.emissiveTexture = shine.opacityTexture = texture;
  shine.disableLighting = true;
  shine.disableDepthWrite = true;
  return shine;
}

/** cuba: o barco que a leva, com o sítio de a arrumar, o da água e a ponta do cabo. */
export function createLamps(scene, ocean, cuba) {
  const mats = boatMaterials(scene);
  const node = new BABYLON.TransformNode('lamps', scene);
  const bulb = mats.white.clone('lamp-bulb');
  const shop = createWorkshop(scene);
  buildLampFloat(shop, mats, bulb);
  shop.finish(node);
  const shine = createGlow(scene);
  const glows = BULBS.map(([x, z]) => {
    const plane = BABYLON.MeshBuilder.CreatePlane('lamp-glow', { size: 0.95 }, scene);
    plane.material = shine;
    plane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    plane.parent = node;
    plane.position.set(x, BAR - 0.18, z);
    plane.isPickable = false;
    return plane;
  });
  const cable = createRope(scene, mats.rubber, 0.014);
  let out = 0;     // 0: arrumadas na cuba; 1: na água
  let lit = null;

  function shineOn(on) {
    if (on === lit) return;
    lit = on;
    bulb.emissiveColor.set(on ? 1 : 0, on ? 0.93 : 0, on ? 0.68 : 0);
    for (const glow of glows) glow.setEnabled(on);
  }
  shineOn(false);

  return {
    /** Arrumadas outra vez na cuba. */
    get stowed() { return out === 0; },
    /** Na água, a dar luz. */
    get afloat() { return out === 1; },
    /** Já, sem se ver. */
    stow() { out = 0; },
    /** wanted: na água; on: acesas. */
    update(dt, wanted, on) {
      out = Math.max(0, Math.min(1, out + (wanted ? dt : -dt) / PLACING));
      const matrix = cuba.root.computeWorldMatrix(true);
      const at = (point) => BABYLON.Vector3.TransformCoordinates(point, matrix);
      const k = out * out * (3 - 2 * out);
      const water = at(cuba.lampSpot);
      water.y = ocean.heightAt(water.x, water.z) - 0.08;
      BABYLON.Vector3.LerpToRef(at(cuba.lampRest), water, k, node.position);
      node.position.y += 0.75 * Math.sin(Math.PI * k); // por cima da borda
      const slope = (dx, dz) => (ocean.heightAt(water.x + dx, water.z + dz) - ocean.heightAt(water.x - dx, water.z - dz)) / 1.2;
      const { x, y, z } = cuba.root.rotation;
      node.rotation.set(x * (1 - k) - slope(0, 0.6) * k * 0.6, y, z * (1 - k) + slope(0.6, 0) * k * 0.6);
      shineOn(out === 1 && on);
      cable.show(out > 0);
      if (out > 0) {
        const [from, to] = [at(cuba.plug), node.position.add(v3(0, 0.3, 0))];
        cable.draw(hang(from, to, Math.max(CABLE, BABYLON.Vector3.Distance(from, to) * 1.02), ocean.heightAt, 14));
      }
    },
  };
}
