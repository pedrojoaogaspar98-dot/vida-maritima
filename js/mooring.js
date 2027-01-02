// Boia de amarração da arte: fica sempre no mesmo lugar, presa ao fundo. A arte larga-a ao
// acelerar e volta a amarrar-se quando para ao pé dela. O cabo fica na boia.
import { boatMaterials, createWorkshop } from './arte.js';
import { lashBow } from './lashing.js';
import { createRope, hang } from './ropes.js';

const SPOT = { x: -100, z: -220 }; // ao largo da praia, onde há 8 m de água: por fora do dourado
const WIND = -Math.PI / 2;         // rumo da arte amarrada: a proa contra a vaga
const YAW = 0.3;                   // rad: fica um pouco atravessada, com a boia à vista ao lado da proa
const BOW = 4.48;                  // m do centro à proa da arte
const ROPE = 5.6;                  // m
const ROPE_RADIUS = 0.032;
const REST = BOW + 5;            // m, do centro da arte à boia
const TIE_RANGE = 15;              // m, do centro da arte à boia
const TIE_SPEED = 1;               // m/s: quase parado
const TIE_DELAY = 1.2;             // s sem acelerar
const HANDLING = 1.5;              // s a passar o cabo entre a boia e a proa
const HORIZON = 600;               // m: mais longe do que isto, a boia não se vê
const EYE = 0.72;                  // altura do olhal da boia

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp = (n, limit) => Math.max(-limit, Math.min(limit, n));
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Onde a arte começa: amarrada à boia. */
export const BERTH = {
  get position() { return v3(SPOT.x - Math.sin(WIND) * REST, 0, SPOT.z - Math.cos(WIND) * REST); },
  heading: WIND + YAW,
};

function buildBuoy(scene, mats) {
  const node = new BABYLON.TransformNode('mooring-buoy', scene);
  const shop = createWorkshop(scene);
  shop.sphere(mats.orange, 1.15, [0, 0.12, 0], 14);
  shop.cylinder(mats.white, [1.165, 1.165, 0.2], [0, 0.12, 0], [0, 0, 0], 28);
  shop.cylinder(mats.metal, [0.16, 0.22, 0.08], [0, 0.69, 0], [0, 0, 0], 14);
  shop.ring(mats.metal, 0.2, 0.04, [0, EYE + 0.08, 0], [Math.PI / 2, 0, 0], 16);
  // Corrente para o fundo.
  shop.tube(mats.metal, [v3(0, -0.4, 0), v3(0, -8, 0)], 0.045, 6);
  for (const mesh of shop.finish(node)) mesh.isPickable = false;
  return node;
}

export function createMooring(scene, boat) {
  const mats = boatMaterials(scene);
  const node = buildBuoy(scene, mats);
  const rope = createRope(scene, mats.rope, ROPE_RADIUS);
  const turns = lashBow(scene, boat.root, mats, ROPE_RADIUS);
  let tied = true;
  let held = 1;        // 1: cabo na proa; 0: a boiar
  let waiting = 0;     // s parado ao pé da boia
  let aside = 0;       // m que o casco afasta a boia ao passar
  let leaving = false; // largada à mão: só volta a amarrar depois de se afastar
  let time = 0;
  const drift = { range: 0, angle: 0 };

  /** Ponto visto da arte: ahead para a proa, side para a direita. */
  function fromBoat({ x, z }) {
    const [sin, cos] = [Math.sin(boat.heading), Math.cos(boat.heading)];
    const [dx, dz] = [x - boat.position.x, z - boat.position.z];
    return { ahead: dx * sin + dz * cos, side: dx * cos - dz * sin, right: { x: cos, z: -sin } };
  }

  /** Quanto falta para um ponto ficar fora do casco, a esta folga. */
  function push(point, room, way) {
    const { ahead, side, right } = fromBoat(point);
    if (ahead > 4.8 || ahead < -5.8) return { amount: 0, right };
    const k = ahead > 0 ? ahead / 4.8 : ahead / 8.5;
    const beam = 1.55 * (1 - k * k * Math.abs(k)) + room;
    if (Math.abs(side) >= beam) return { amount: 0, right };
    const sign = way || (side < 0 ? -1 : 1);
    return { amount: sign * beam - side, right };
  }

  function letGo() {
    tied = false;
    waiting = 0;
  }

  function tie() {
    tied = true;
    drift.range = drift.angle = 0;
  }

  /** Presa pela proa: a vaga leva-a para trás da boia e ela fica a rondar devagar. */
  function swing(dt) {
    const [dx, dz] = [SPOT.x - boat.position.x, SPOT.z - boat.position.z];
    const range = Math.max(0.5, Math.hypot(dx, dz));
    const angle = Math.atan2(dx, dz);
    const ease = 1 - Math.exp(-dt);
    const turn = wrap(WIND + 0.16 * Math.sin(time * 0.13) + 0.05 * Math.sin(time * 0.37) - angle);
    drift.angle += (clamp(turn * 0.2, 0.06) - drift.angle) * ease;
    drift.range += (clamp((REST + 0.3 * Math.sin(time * 0.7) - range) * 0.6, 0.7) - drift.range) * ease;
    const [a, r] = [angle + drift.angle * dt, range + drift.range * dt];
    boat.position.x = SPOT.x - Math.sin(a) * r;
    boat.position.z = SPOT.z - Math.cos(a) * r;
    boat.heading += clamp(wrap(a + YAW - boat.heading) * 0.6, 0.35) * dt;
    boat.speed *= Math.exp(-1.5 * dt);
  }

  function drawRope(ocean, eye) {
    // Solto: a boiar na direção da vaga, desviado do casco.
    const loose = Array.from({ length: 21 }, (_, i) => {
      const k = i / 20;
      const point = v3(eye.x + ROPE * k * 0.92, 0, eye.z + 0.5 * Math.sin(k * 5 + time * 0.4) * k);
      const { amount, right } = push(point, 0.25, Math.sign(aside));
      point.x += right.x * amount;
      point.z += right.z * amount;
      point.y = ocean.heightAt(point.x, point.z) + 0.03;
      return point;
    });
    loose[0].copyFrom(eye);
    loose[1].y = (eye.y + loose[2].y) / 2;
    if (held === 0) return rope.draw(loose);
    const bow = BABYLON.Vector3.TransformCoordinates(turns.at, boat.root.computeWorldMatrix(true));
    const fast = hang(eye, bow, ROPE, ocean.heightAt);
    const k = held * held * (3 - 2 * held);
    return rope.draw(fast.map((point, i) => BABYLON.Vector3.Lerp(loose[i], point, k)));
  }

  return {
    mapMarker: SPOT,
    /** Donde parte o cabo, nas voltas do bico da proa: é aí que se prende também uma cuba encostada. */
    bowKnot: turns.at,
    get tied() { return tied; },
    /** O homem da proa está a largar ou a apanhar a boia. */
    get working() { return Math.abs(held - (tied ? 1 : 0)) > 0.02; },

    /** De um dia para o outro: a arte está outra vez amarrada à boia. */
    moor() {
      boat.position.copyFrom(BERTH.position);
      boat.heading = BERTH.heading;
      boat.speed = 0;
      tied = true;
      held = 1;
      waiting = aside = drift.range = drift.angle = 0;
      leaving = false;
    },

    /** Larga a boia sem ser preciso acelerar. */
    release() {
      if (!tied) return;
      letGo();
      leaving = true;
    },

    /** coast: m a que a costa já ficou para trás; longe, a boia não se vê nem se apanha. */
    update(dt, { throttle }, ocean, coast = 0) {
      time += dt;
      const gone = coast > HORIZON;
      node.setEnabled(!gone);
      rope.show(!gone);
      if (gone) return turns.node.setEnabled(false);
      const distance = Math.hypot(SPOT.x - boat.position.x, SPOT.z - boat.position.z);
      if (tied && (throttle !== 0 || distance > TIE_RANGE * 2)) letGo();
      if (!tied) {
        if (distance > TIE_RANGE * 1.5) leaving = false;
        const near = !leaving && coast === 0 && throttle === 0 && Math.abs(boat.speed) < TIE_SPEED && distance < TIE_RANGE;
        waiting = near ? waiting + dt : 0;
        if (waiting > TIE_DELAY) tie();
      }
      if (tied) swing(dt);
      held = Math.max(0, Math.min(1, held + (tied ? dt : -dt) / HANDLING));

      // Boia ao sabor da onda; se o casco passa por cima, afasta-se e volta.
      const { amount, right } = push(SPOT, 0.65, Math.sign(aside));
      aside += (amount - aside) * (1 - Math.exp(-(amount ? 12 : 1.5) * dt));
      if (Math.abs(aside) < 0.01) aside = 0;
      const [x, z] = [SPOT.x + right.x * aside, SPOT.z + right.z * aside];
      node.position.set(x + coast, ocean.heightAt(x, z), z);
      node.rotation.x = (ocean.heightAt(x, z - 1) - ocean.heightAt(x, z + 1)) * 0.7;
      node.rotation.z = (ocean.heightAt(x + 1, z) - ocean.heightAt(x - 1, z)) * 0.7;
      turns.node.setEnabled(held > 0.9);
      drawRope(ocean, BABYLON.Vector3.TransformCoordinates(v3(0, EYE + 0.14, 0), node.computeWorldMatrix(true)));
    },
  };
}
