// Sem combustível: o motor cala-se e a arte vai para onde a corrente e o vento a levam. Arreia-se a âncora ou pede-se reboque; senão, encalha.
import { bowDeckY, boatMaterials, createWorkshop } from './arte.js';
import { createRope } from './ropes.js';
import { helpIn } from './fuel.js';
import { KNOTS, sayMinutes, tripMinutes } from './scale.js';

const AT = { x: -0.34, z: 2.74 };  // onde a âncora vai: no piso da proa, debaixo do banco do mestre
const BOW = { y: 1.95, z: 4.48 };  // por onde sai o cabo
const SCOPE = 16;                  // m à frente da proa a que o cabo se perde de vista
const DEEP = 7;                    // m de fundura até onde se desenha
const TURN = 0.35;                 // rad/s, no máximo, a virar a proa à corrente
const DRUM = 60;                   // L do bidão que ela deixa
const TOWED = 6;                   // s à espera, sem dourado, até outra arte passar o cabo
const HANDS = 4;                   // s a arrear ou a levantar a âncora, à vista
const STUCK = 3;                   // h perdidas num encalhe
const TOUCH = 1.8;                 // m da terra ou do cais: já bateu
const SIDE = 1.9;                  // m do meio da arte ao casco do dourado, quando encosta
const ENDS = [4.4, 0, -4.2];       // m, da proa à popa

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const sayHours = (hours) => sayMinutes(hours * 60);

/** Âncora da arte, mais pequena do que a do dourado, deitada e com a argola para a proa. */
function buildAnchor(scene, root) {
  const mats = boatMaterials(scene);
  const shop = createWorkshop(scene);
  const node = new BABYLON.TransformNode('arte-anchor', scene);
  node.parent = root;
  const on = (x, z, lift) => v3(x, bowDeckY(z) + lift, z);
  const [crown, eye] = [on(AT.x, AT.z - 0.26, 0.1), on(AT.x, AT.z + 0.32, 0.08)];
  shop.tube(mats.metal, [crown, eye], 0.022, 8);
  shop.tube(mats.metal, [-1, -0.6, 0, 0.6, 1].map((k) => crown.add(v3(k * 0.23, 0.005, 0.19 * Math.abs(k) ** 1.8))), 0.025, 8);
  shop.tube(mats.metal, [-0.13, 0.13].map((x) => BABYLON.Vector3.Lerp(crown, eye, 0.84).add(v3(x, 0.02, 0))), 0.016, 6);
  shop.ring(mats.metal, 0.07, 0.013, [eye.x, eye.y, eye.z + 0.03], [0.3, 0, 0], 12);
  for (const mesh of shop.finish(node)) mesh.isPickable = false;
  return { node, cable: createRope(scene, mats.rope, 0.022) };
}

/** onAground(): encalhou. free(): nada em curso no mar? flow(): para onde a água leva a arte, em m/s. solids(): terra e cais, se estão ao pé. voyage: a que distância está a boia. */
export function createAdrift({ scene, boat, mooring, dourado, clock, voyage, hud, onAground, free, flow, solids, fade }) {
  const [anchorButton, towButton] = ['btn-anchor', 'btn-tow'].map((id) => document.getElementById(id));
  const { node, cable } = buildAnchor(scene, boat.root);
  let down = false;
  let called = false;
  let asked = 0; // s desde que se pediu reboque
  let working = 0; // s em que o homem da proa mexe no cabo
  let help = 0; // s que faltam para passar outra arte

  anchorButton.addEventListener('click', () => (down ? lift() : drop()));
  towButton.addEventListener('click', () => { called = true; });

  function drop() {
    down = true;
    help = helpIn(voyage.offing, Math.random()); // 1 segundo é 1 minuto
    cable.show(true);
    working = HANDS;
    hud.showMessage('Âncora no fundo: a arte está segura', true);
  }
  function lift() {
    down = false;
    working = HANDS;
    cable.show(false);
  }

  /** Volta à boia com os bidões cheios. */
  function home(hours, words) {
    if (down) lift();
    called = false;
    fade();
    if (dourado.called) dourado.land();
    mooring.moor();
    clock.pass(hours);
    boat.fill();
    hud.showMessage(words, false);
  }

  /** Horas até à boia: o reboque vem de lá e volta com a arte. */
  const away = () => tripMinutes(voyage.miles, KNOTS.dourado) / 60 + voyage.back;

  function touching() {
    const [sin, cos] = [Math.sin(boat.heading), Math.cos(boat.heading)];
    return ENDS.some((ahead) => solids().some((c) => {
      const [x, z] = [boat.position.x + sin * ahead, boat.position.z + cos * ahead];
      return Math.hypot(x - Math.max(c.minX, Math.min(c.maxX, x)), z - Math.max(c.minZ, Math.min(c.maxZ, z))) < TOUCH;
    }));
  }

  /** O cabo sai pela proa e perde-se na água, à frente. */
  function drawCable() {
    const from = BABYLON.Vector3.TransformCoordinates(v3(0, BOW.y, BOW.z), boat.root.computeWorldMatrix(true));
    const to = v3(from.x + Math.sin(boat.heading) * SCOPE, -DEEP, from.z + Math.cos(boat.heading) * SCOPE);
    cable.draw(Array.from({ length: 13 }, (_, i) => {
      const point = BABYLON.Vector3.Lerp(from, to, i / 12);
      point.y -= 1.6 * Math.sin((Math.PI * i) / 12);
      return point;
    }));
  }

  return {
    get anchored() { return down; },
    get working() { return working > 0; },
    update(dt, { throttle }) {
      working = Math.max(0, working - dt);
      const empty = boat.fuel <= 0 && !mooring.tied;
      if (down && (mooring.tied || (throttle !== 0 && !empty))) lift(); // com motor outra vez, levanta-se ao arrancar
      if (!empty) called = false;
      asked = called ? asked + dt : 0;
      node.setEnabled(!down && !mooring.tied); // na boia fica em terra

      const lost = empty && free();
      anchorButton.hidden = !(lost || down);
      towButton.hidden = !lost;
      towButton.disabled = called;
      const [words, tow] = [down ? 'LEVANTAR ÂNCORA' : 'ARREAR ÂNCORA', called ? 'REBOQUE A CAMINHO' : 'PEDIR REBOQUE'];
      if (anchorButton.textContent !== words) anchorButton.textContent = words;
      if (towButton.textContent !== tow) towButton.textContent = tow;

      if (down) {
        const water = flow();
        boat.heading += Math.max(-TURN, Math.min(TURN, 0.5 * wrap(Math.atan2(-water.x, -water.z) - boat.heading))) * dt;
        boat.speed *= Math.exp(-1.5 * dt);
        drawCable();
      }
      if (!lost) return;
      if (!down) {
        const water = flow();
        boat.position.x += water.x * dt;
        boat.position.z += water.z * dt;
        if (touching() || voyage.ashore) {
          onAground();
          home(STUCK, `A arte encalhou: o casco ficou danificado e perderam-se ${sayHours(STUCK)}`);
          return;
        }
      } else if (!called && (help -= dt) <= 0) {
        boat.fuel += DRUM;
        if (voyage.under) lift(); // segue viagem
        hud.showMessage(`Passou outra arte e deixou um bidão: mais ${DRUM} L`, true);
        return;
      }
      if (called && dourado.small) {
        const hours = away();
        if (asked > TOWED) home(hours, `Outra arte rebocou a tua até à boia: ${sayHours(hours)}`);
        return;
      }
      if (called && dourado.ready) dourado.call(() => ({ position: boat.position, heading: boat.heading, side: SIDE * boat.grow, grow: boat.grow }));
      if (called && dourado.beside) {
        const hours = away();
        home(hours, `O dourado rebocou a arte até à boia: ${sayHours(hours)}`);
      }
    },
  };
}
