// As luzes da cuba: à volta, em cima da borda, cada uma no seu pé e virada para a água. Um cabo liga-as ao gerador.
import { boatMaterials, createWorkshop } from './arte.js';

const POST = 0.5;        // m acima da borda
const REACH = 0.24;      // m para fora da borda
const GLOW = 0.8;        // m do clarão, visto de perto
const FULL_SIZE = 18;    // m: mais longe, o clarão cresce, para se ver a luz ao largo
const MAX_SIZE = 5;

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

/** Lâmpada com o prato por cima. */
function buildLamp(shop, mats, [x, y, z], bulb) {
  shop.cylinder(mats.white, [0.06, 0.22, 0.1], [x, y, z], [0, 0, 0], 14);
  shop.cylinder(mats.rubber, [0.05, 0.05, 0.08], [x, y + 0.07, z], [0, 0, 0], 8);
  shop.sphere(bulb, 0.13, [x, y - 0.06, z], 8);
}

/** Uma luz com o pé dela. at: { x, y, z, side }, o sítio na borda e o lado para onde se vira. Devolve onde fica a lâmpada. */
export function buildLight(shop, mats, { x, y, z, side }, bulb) {
  shop.box(mats.metal, [0.09, 0.025, 0.09], [x, y + 0.012, z]);
  const lamp = [x + side * REACH, y + POST - 0.12, z];
  shop.tube(mats.metal, BABYLON.Curve3.CreateCatmullRomSpline(
    [v3(x, y, z), v3(x, y + POST * 0.75, z), v3(x + side * REACH * 0.4, y + POST, z), v3(lamp[0], lamp[1] + 0.1, z)], 5).getPoints(), 0.014, 6);
  buildLamp(shop, mats, lamp, bulb);
  return lamp;
}

/** As luzes de uma cuba guardadas numa caixa, na lobá. full: com elas lá dentro. */
export function buildLampCrate(shop, mats, full = true) {
  for (const side of [-1, 1]) {
    shop.box(mats.trim, [0.03, 0.2, 0.86], [side * 0.27, 0.12, 0]);
    shop.box(mats.trim, [0.56, 0.2, 0.03], [0, 0.12, side * 0.43]);
  }
  shop.box(mats.trim, [0.54, 0.03, 0.86], [0, 0.03, 0]);
  if (full) for (const z of [-0.3, -0.1, 0.1, 0.3]) for (const side of [-1, 1]) buildLight(shop, mats, { x: side * 0.05, y: 0.05, z, side: side * 0.5 }, mats.yellow);
}

/** A luz do fundo: uma lâmpada grande de LED, fechada, com a grade à volta. */
export function buildDeepLamp(shop, mats, bulb) {
  shop.cylinder(bulb, [0.2, 0.2, 0.26], [0, 0.17, 0], [0, 0, 0], 14);
  for (const y of [0.03, 0.32]) shop.cylinder(mats.metal, [0.26, 0.26, 0.05], [0, y, 0], [0, 0, 0], 14);
  for (let i = 0; i < 6; i++) shop.cylinder(mats.metal, [0.014, 0.014, 0.28], [0.12 * Math.cos((i * Math.PI) / 3), 0.17, 0.12 * Math.sin((i * Math.PI) / 3)], [0, 0, 0], 5);
  shop.cylinder(mats.rubber, [0.05, 0.09, 0.09], [0, 0.38, 0], [0, 0, 0], 8);
}

let shine = null; // o mesmo clarão para todas
export function glowMaterial(scene) {
  if (shine) return shine;
  const texture = new BABYLON.DynamicTexture('lamp-glow', { width: 64, height: 64 }, scene, false);
  const ctx = texture.getContext();
  const spread = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  [[0, 'rgba(255,246,205,1)'], [0.25, 'rgba(255,232,160,.5)'], [1, 'rgba(255,220,130,0)']].forEach(([at, color]) => spread.addColorStop(at, color));
  ctx.fillStyle = spread;
  ctx.fillRect(0, 0, 64, 64);
  texture.hasAlpha = true;
  texture.update();
  shine = new BABYLON.StandardMaterial('lamp-shine', scene);
  shine.emissiveTexture = shine.opacityTexture = texture;
  shine.disableLighting = true;
  shine.disableDepthWrite = true;
  return shine;
}

/** spots: os sítios na borda, seguidos da popa para a proa, um de cada lado. plugs: { nome: onde o cabo sai do gerador }, um por cada sítio onde ele pode ir. */
export function createLamps(scene, parent, spots, plugs) {
  const mats = boatMaterials(scene);
  const bulb = mats.white.clone('lamp-bulb');
  const shop = createWorkshop(scene);
  const lamps = spots.map((spot) => buildLight(shop, mats, spot, bulb));
  // O cabo corre por dentro da borda, de luz em luz, e desce da mais próxima para o gerador.
  const lines = [-1, 1].map((side) => spots.filter((spot) => spot.side === side).map(({ x, y, z }) => v3(x - side * 0.03, y + 0.02, z)));
  for (const along of lines) shop.tube(mats.rubber, along, 0.011, 5);
  shop.finish(parent);
  const leads = Object.entries(plugs).map(([name, plug]) => {
    const node = new BABYLON.TransformNode(`lamp-leads-${name}`, scene);
    node.parent = parent;
    const wires = createWorkshop(scene);
    lines.forEach((along, i) => {
      const side = i ? 1 : -1;
      const near = along.reduce((best, p) => (Math.abs(p.z - plug.z) < Math.abs(best.z - plug.z) ? p : best));
      const end = v3(plug.x + side * 0.18, plug.y, plug.z);
      wires.tube(mats.rubber, BABYLON.Curve3.CreateCatmullRomSpline(
        [near, v3(near.x - side * 0.06, near.y - 0.12, (near.z + plug.z) / 2), v3((near.x - side * 0.06 + end.x) / 2, Math.min(near.y, plug.y) - 0.1, plug.z), end], 5).getPoints(), 0.011, 5);
    });
    wires.finish(node);
    return [name, node];
  });

  const model = BABYLON.MeshBuilder.CreatePlane('lamp-glow', { size: GLOW }, scene);
  model.material = glowMaterial(scene);
  const glows = lamps.map((at, i) => {
    const plane = i ? model.createInstance('lamp-glow') : model;
    plane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    plane.parent = parent;
    plane.position.set(at[0], at[1] - 0.06, at[2]);
    plane.isPickable = false;
    return plane;
  });

  let lit = null;
  return {
    /** Onde está o gerador: liga-se por esse lado. */
    plug(name) { for (const [own, node] of leads) node.setEnabled(own === name); },
    get lit() { return lit; },
    /** eye: a câmara, para a luz se ver de longe. */
    update(on, eye) {
      if (on !== lit) {
        lit = on;
        bulb.emissiveColor.set(on ? 1 : 0, on ? 0.93 : 0, on ? 0.68 : 0);
        for (const glow of glows) glow.setEnabled(on);
      }
      if (!on) return;
      const size = Math.max(1, Math.min(MAX_SIZE, BABYLON.Vector3.Distance(eye, parent.getAbsolutePosition()) / FULL_SIZE));
      for (const glow of glows) glow.scaling.setAll(size);
    },
  };
}
