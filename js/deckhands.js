// Os dois camaradas da arte, de pé na zona de trabalho do meio: um a bombordo, do lado do chumbo e das argolas,
// o outro a estibordo, do lado das boias. Fazem com as mãos o que o jogador manda: alar, dobrar, enfiar argolas...
import { FLOOR_Y, portRail } from './arte.js';
import { createWorker } from './crew.js';

const EASE = 7;      // rapidez com que mudam de posição
const EXIT = -0.7;   // z do meio do pano que entra pela borda (ver seine.js)

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const { Lerp } = BABYLON.Vector3;
const mix = (a, b, k) => a + (b - a) * k;

/** Mãos caídas ao lado do corpo. */
function resting(x, z, turn) {
  const side = (s) => v3(x + s * 0.27 * Math.cos(turn) + 0.1 * Math.sin(turn), 1.13, z - s * 0.27 * Math.sin(turn) + 0.1 * Math.cos(turn));
  return { x, z, turn, left: side(-1), right: side(1), lean: 0.03 };
}
/** Mãos a puxar à vez por um cabo ou pano, de a para b. */
const handOver = (a, b, t) => {
  const pull = (phase) => 0.5 + 0.5 * Math.sin(t * 5 + phase);
  return { left: Lerp(a, b, pull(0)), right: Lerp(a, b, pull(Math.PI)) };
};

/** Cada tarefa dá a posição do homem do chumbo e a do homem das boias, no instante t. */
function createTasks() {
  const gun = portRail(0);
  const rod = portRail(0.78);
  const rest = () => [resting(-0.5, 0.25, -0.25), resting(0.74, 0.22, 0.1)];
  const alongRail = (z) => portRail(z).add(v3(0.04, 0.09, 0));
  const line = (t) => [
    { x: -0.55, z: 0.32, turn: -0.75, lean: 0.12, ...handOver(v3(gun.x + 0.15, gun.y + 0.1, 0.08), v3(-0.62, 1.32, 0.78), t) },
    { x: 0.3, z: 0.25, turn: -0.5, lean: 0.12, ...handOver(v3(-0.3, 1.22, 0.55), v3(0.05, 1.32, 0.85), t + 0.4) },
  ];
  return {
    rest,
    mast: rest,
    /** Puxam o pano para dentro: um pela tralha do chumbo, o outro leva as boias para estibordo. */
    haul: (t) => [
      { x: -0.4, z: 0.1, turn: -2.5, lean: 0.25 + 0.1 * Math.sin(t * 5), ...handOver(v3(-1.02, 1.34, EXIT + 0.42), v3(-0.45, 1.08, EXIT + 0.4), t) },
      { x: 0.35, z: 0.1, turn: -2.75, lean: 0.25 - 0.1 * Math.sin(t * 5), ...handOver(v3(-0.25, 1.02, EXIT + 0.15), v3(0.55, 1.06, EXIT + 0.2), t + 0.6) },
    ],
    /** Levantam o pano pelas duas pontas e dobram-no para a popa. */
    net: (t) => {
      const cycle = (t * 0.7) % 1;
      const up = Math.sin(Math.PI * cycle) ** 2;
      const [y, z] = [1 + 0.42 * up, mix(-0.5, -0.95, cycle < 0.6 ? cycle / 0.6 : (1 - cycle) / 0.4)];
      return [-1, 1].map((side) => ({
        x: side * 0.5, z: 0, turn: Math.PI - side * 0.12, lean: 0.35 - 0.2 * up,
        left: v3(side * 0.5 + 0.17, y, z), right: v3(side * 0.5 - 0.17, y, z),
      }));
    },
    /** Um tira a argola do monte e enfia-a no varão; o outro dá-lhe os cabos. */
    rings: (t) => {
      const swing = 0.5 - 0.5 * Math.cos(t * 4.5);
      const at = Lerp(v3(-0.45, 1.08, -0.45), rod.add(v3(0.02, 0.42, 0)), swing);
      at.y += 0.25 * Math.sin(Math.PI * swing);
      return [
        { x: -0.6, z: 0.22, turn: mix(-2.7, -0.85, swing), lean: 0.15, left: at.add(v3(-0.03, -0.05, 0)), right: at.add(v3(0.05, 0.03, 0)) },
        { x: 0.3, z: 0.08, turn: -2.7, lean: 0.3, ...handOver(v3(0.35, 1.03, -0.6), v3(-0.15, 1.16, -0.4), t) },
      ];
    },
    line,
    coil: line,
    /** Um passa as mãos pela borracha, à procura de atritos; o outro ajeita as boias. */
    rail: (t) => {
      const z = -0.25 + 0.4 * Math.sin(t * 2.2);
      return [
        { x: -0.68, z: -0.02, turn: -Math.PI / 2, lean: 0.25, left: alongRail(z - 0.12), right: alongRail(z + 0.14) },
        { x: 0.5, z: 0, turn: Math.PI, lean: 0.35, ...handOver(v3(0.72, 1.04, -0.55), v3(0.45, 1.06, -0.75), t * 0.6) },
      ];
    },
    /** Guincho a trabalhar: um guia o cabo à saída da pistola, o outro ao pé do cabrestante. */
    purse: (t) => [
      { x: -0.45, z: 0.42, turn: -2.3, lean: 0.12, ...handOver(v3(-1.02, 1.46, 0.07), v3(-0.62, 1.46, 0.14), t) },
      { x: 0.25, z: 0.02, turn: -0.35, lean: 0.12, ...handOver(v3(-0.15, 1.45, 0.42), v3(0.12, 1.45, 0.5), t) },
    ],
  };
}

export function createDeckhands(scene, parent) {
  const men = ['bibOrange', 'blue'].map((outfit) => createWorker(scene, parent, outfit, {}));
  const tasks = createTasks();
  let task = 'rest';
  let going = false;
  let time = 0;
  const now = tasks.rest();

  return {
    meshes: men.flatMap((man) => man.meshes),
    get task() { return task; },
    /** Tarefa deste instante; moving: a mexer, ou parados nela. */
    work(name, moving = true) {
      task = name;
      going = moving;
    },
    update(dt) {
      if (going) time += dt;
      const k = 1 - Math.exp(-EASE * dt);
      tasks[task](time).forEach((goal, i) => {
        const at = now[i];
        for (const key of ['x', 'z', 'lean']) at[key] = mix(at[key], goal[key], k);
        const turn = goal.turn - at.turn;
        at.turn += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
        for (const hand of ['left', 'right']) at[hand] = Lerp(at[hand], goal[hand], Math.min(1, k * 1.6));
        men[i].stand(at.x, FLOOR_Y, at.z);
        men[i].face(at.turn);
        men[i].reach(at.left, at.right, at.lean);
      });
    },
  };
}
