// Gente do convés da arte, sem contar o mestre e o contramestre: guincheiro, homens das argolas, da rede, da proa,
// vigia da hélice e segundo do motor. Fazem com as mãos o que o jogador manda: alar, dobrar, enfiar argolas...
// Os da rede trabalham em cima do monte e nas bordas. Quem está de folga senta-se.
import { BOW_BEARING_Y, BULWARK, bowDeckY, FLOOR_Y, HOLD_Y, STERN_BEARING_Y, WORK_RAIL, gunBar, portRail } from './arte.js';
import { createWorker } from './crew.js';
import { fuseParts } from './puppets.js';

const EASE = 7;      // rapidez com que mudam de posição
const EXIT = -0.7;   // z do meio do pano que entra pela borda (ver seine.js)
const STERN_MAN = 5; // lugar do popeiro, que trabalha junto à popa
const BOW_MAN = 5;   // dos da rede, o que vai na ponta da proa
const LENT = [3, 4, 6, 1, 2, 5, 7, 8, 9]; // dos da rede, os que vão no dourado, no salabardo e na pá: um de cada borda e um do meio
const PILE = 0.6;    // m do monte inteiro, onde se põem os pés
const BOW_SEAT = 3.4; // z do homem da proa, sentado em cima da borda alta, com os pés no piso

// Cada homem do convés, por posto. Os primeiros de cada posto são os que vão sempre.
const MEN = [
  ['rings', 'bibOrange', '#e9e3d2'], ['net', 'blue', '#d9a322'],
  ['net', 'orange', '#22242a'], ['net', 'bibBlue', '#b3261e'], ['net', 'bibOrange', '#2f6b3a'],
  ['net', 'blue', '#22242a'], ['net', 'orange', '#e9e3d2'],
  ['net', 'bibBlue', '#d9a322'], ['net', 'bibOrange', '#1d2b45'],
  ['net', 'blue', '#2f6b3a'], ['net', 'orange', '#1d2b45'],
  ['winch', 'bibBlue', '#e9e3d2'], ['stern', 'blue', '#b3261e'],
  ['rings', 'orange', '#1d2b45'], ['winch', 'blue', '#d9a322'], ['stern', 'bibOrange', '#d9a322'], ['engine', 'orange', '#2f6b3a'],
].map(([post, outfit, hat], i, all) => ({ post, outfit, hat, nth: all.slice(0, i).filter((man) => man[0] === post).length }));

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const Lerp = (a, b, k) => BABYLON.Vector3.Lerp(a, b, k);
const mix = (a, b, k) => a + (b - a) * k;

/** Ponto nas medidas de um homem (direita, altura, frente) levado para as do barco. */
const beside = (x, z, turn, right, y, ahead) => v3(
  x + right * Math.cos(turn) + ahead * Math.sin(turn), y, z - right * Math.sin(turn) + ahead * Math.cos(turn));
/** As duas mãos, afastadas `apart` do meio do corpo. */
const hands = (x, z, turn, apart, y, ahead) => ({
  left: beside(x, z, turn, -apart, y, ahead), right: beside(x, z, turn, apart, y, ahead),
});

/** De pé, com as mãos caídas ao lado do corpo. y: onde pisa. */
const standing = (x, y, z, turn) => ({ x, y, z, turn, lean: 0.03, ...hands(x, z, turn, 0.27, y + 0.83, 0.1) });
/** Sentado, com as mãos nos joelhos. y: onde se senta. */
const seated = (x, y, z, turn) => ({ x, y, z, turn, sit: true, lean: 0.12, ...hands(x, z, turn, 0.12, y + 0.17, 0.36) });
/** Curvado sobre o monte, a levantar pano e a pousá-lo. */
const stooped = (x, y, z, turn, t) => {
  const up = Math.sin(t * 2.2) ** 2;
  return { x, y, z, turn, lean: 0.55 - 0.3 * up, ...hands(x, z, turn, 0.17, y + 0.64 + 0.3 * up, 0.42) };
};
/** A coser: uma mão segura a malha, a outra passa a agulha e puxa o fio. */
const stitching = (x, y, z, turn, t) => {
  const pull = Math.max(0, Math.sin(t * 3.4));
  return { x, y, z, turn, lean: 0.5, left: beside(x, z, turn, -0.14, y + 0.72, 0.42), right: beside(x, z, turn, 0.04 + 0.26 * pull, y + 0.74 + 0.3 * pull, 0.42 - 0.05 * pull) };
};
/** Mãos a puxar à vez por um cabo ou pano, de a para b. */
const handOver = (a, b, t) => {
  const pull = (phase) => 0.5 + 0.5 * Math.sin(t * 5 + phase);
  return { left: Lerp(a, b, pull(0)), right: Lerp(a, b, pull(Math.PI)) };
};

/** Os dois da frente, na zona de trabalho: o do chumbo e das argolas e o das boias. */
function createFront() {
  const gun = portRail(0);
  const bar = gunBar(0.2);
  const stand = () => [standing(-0.5, FLOOR_Y, 0.25, -0.25), standing(0.74, FLOOR_Y, 0.22, 0.1)];
  // De folga, um em cada borda.
  const [port, starboard] = [portRail(-0.5), portRail(0.02)];
  const rest = () => [seated(port.x + 0.02, port.y, -0.5, Math.PI / 2), seated(-starboard.x - 0.02, starboard.y, 0.02, -Math.PI / 2)];
  const alongRail = (z) => portRail(z).add(v3(0.04, 0.09, 0));
  const line = (t) => [
    { x: -0.55, z: 0.32, turn: -0.75, lean: 0.12, ...handOver(v3(gun.x + 0.15, gun.y + 0.1, 0.08), v3(-0.62, 1.32, 0.78), t) },
    { x: 0.3, z: 0.25, turn: -0.5, lean: 0.12, ...handOver(v3(-0.3, 1.22, 0.55), v3(0.05, 1.32, 0.85), t + 0.4) },
  ];
  return {
    rest,
    mast: stand,
    set: stand,
    ready: stand,
    bow: rest,
    throw: stand,
    reel: stand,
    /** Seguram o rasgo aberto para os outros coserem. */
    sew: () => [-1, 1].map((side) => ({
      x: side * 0.5, z: 0.1, turn: Math.PI - side * 0.12, lean: 0.3, left: v3(side * 0.5 + 0.17, 1.2, -0.42), right: v3(side * 0.5 - 0.17, 1.2, -0.42),
    })),
    /** Num empacho: os dois a puxar o pano encravado para fora. */
    clear: (t) => [
      { x: -0.55, z: 0.1, turn: -2.4, lean: 0.35, ...handOver(v3(-1.05, 1.42, -0.42), v3(-0.5, 1.15, -0.3), t * 1.4) },
      { x: 0.3, z: 0.1, turn: -2.8, lean: 0.35, ...handOver(v3(-0.2, 1.05, -0.55), v3(0.4, 1.12, -0.4), t * 1.4 + 0.6) },
    ],
    /** Puxam o pano para dentro: um pela tralha do chumbo, o outro leva as boias para a popa. */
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
    /** Um tira a argola do monte e enfia-a na pistola; o outro dá-lhe os cabos. */
    rings: (t) => {
      const swing = 0.5 - 0.5 * Math.cos(t * 4.5);
      const at = Lerp(v3(-0.45, 1.08, -0.45), bar.add(v3(0.02, 0, 0)), swing);
      at.y += 0.25 * Math.sin(Math.PI * swing);
      return [
        { x: -0.6, z: 0.22, turn: mix(-2.7, -1.5, swing), lean: 0.15, left: at.add(v3(-0.03, -0.05, 0)), right: at.add(v3(0.05, 0.03, 0)) },
        { x: 0.45, z: 0.05, turn: -2.7, lean: 0.3, ...handOver(v3(0.4, 1.03, -0.6), v3(-0.05, 1.16, -0.4), t) },
      ];
    },
    line,
    coil: line,
    /** Um passa as mãos pela borracha, à procura de atritos; o outro ajeita as boias. */
    rail: (t) => {
      const z = -0.45 + 0.35 * Math.sin(t * 2.2);
      return [
        { x: -0.68, z: -0.02, turn: -Math.PI / 2, lean: 0.25, left: alongRail(z - 0.12), right: alongRail(z + 0.14) },
        { x: 0.5, z: 0, turn: Math.PI, lean: 0.35, ...handOver(v3(0.72, 1.04, -0.55), v3(0.45, 1.06, -0.75), t * 0.6) },
      ];
    },
    /** Guincho a trabalhar: um guia o cabo por cima da borracha, o outro ao pé do guincho. */
    purse: (t) => [
      { x: -0.45, z: 0.42, turn: -2.3, lean: 0.12, ...handOver(v3(-1.02, 1.46, 0.07), v3(-0.62, 1.46, 0.14), t) },
      { x: 0.25, z: 0.02, turn: -0.35, lean: 0.12, ...handOver(v3(-0.15, 1.45, 0.42), v3(0.12, 1.45, 0.5), t) },
    ],
  };
}

/** O segundo das argolas ajuda o primeiro. */
function secondRings(task, t) {
  const stand = (x, z, turn, a, b) => ({ x, y: FLOOR_Y, z, turn, lean: 0.12, ...handOver(a, b, t + 0.9) });
  if (task === 'rings') return stand(0, 0.42, -2.5, v3(-0.05, 1.12, -0.15), v3(-0.35, 1.25, 0.1));
  if (task === 'haul') return stand(-0.92, 0.32, -2.95, v3(-1.12, 1.38, -0.18), v3(-0.92, 1.18, -0.1));
  if (task === 'purse') return stand(-0.82, -0.05, -1.75, v3(-1.25, 1.46, -0.02), v3(-0.95, 1.46, 0.04));
  if (task === 'line' || task === 'coil') return stand(-0.12, 0.5, -0.3, v3(-0.4, 1.28, 0.72), v3(-0.2, 1.34, 0.98));
  if (task === 'rest') return seated(-0.4, BOW_BEARING_Y, 0.75, Math.PI); // na divisão da proa
  return standing(0.1, FLOOR_Y, 0.48, -0.1);
}

/** O homem da popa, na largada: uma mão no cunho, a outra a encostar-lhe o pano. */
function atPost(t) {
  const post = portRail(WORK_RAIL.cleatZ);
  return {
    x: -0.62, y: FLOOR_Y + 0.12, z: -2.72, turn: -1.15, lean: 0.12,
    left: v3(post.x + 0.05, post.y + 0.45, post.z), right: v3(-0.98, 1.42 + 0.06 * Math.sin(t * 5), -2.4),
  };
}

/** O homem da popa com a boia da safa: larga-a por bombordo, ou recolhe o cabo mão sobre mão. */
function atBuoy(task, t) {
  const stand = { x: -0.7, y: FLOOR_Y + 0.12, z: -2.4, turn: -1.65 };
  if (task === 'reel') return { ...stand, lean: 0.3 + 0.08 * Math.sin(t * 5), ...handOver(v3(-1.5, 1.3, -2.45), v3(-0.95, 1.5, -2.42), t) };
  const swing = Math.min(1, t / 0.8);
  const out = mix(-0.95, -1.5, swing);
  const up = 1.35 + 0.45 * Math.sin(Math.PI * swing);
  return { ...stand, lean: 0.1 + 0.35 * swing, left: v3(out, up, -2.62), right: v3(out, up, -2.22) };
}

/** Onde trabalha cada um dos que estão em cima do monte: [x, z, para onde se vira]. */
const ON_PILE = { 6: [0.05, -1.2, Math.PI], 7: [0.05, -2.1, 0.3], 8: [-0.42, -1.65, 1.2], 9: [0.46, -1.65, -1.2] };

/** Os outros da rede, do 1 ao 9, e o popeiro. top: altura do monte; left: parte da rede a bordo. */
function netman(nth, task, t, top, left) {
  if ((task === 'set' || task === 'clear') && nth === STERN_MAN) return atPost(t);
  if ((task === 'throw' || task === 'reel') && nth === STERN_MAN) return atBuoy(task, t);
  if (task === 'set' && nth === 4) return { x: -0.42, y: FLOOR_Y, z: -0.72, turn: -2.35, lean: 0.25, ...handOver(v3(-0.5, 1.12, -1.35), v3(-1, 1.38, -1.4), t) };
  const starboard = nth <= 3;
  const [pileX, pileZ, pileTurn] = ON_PILE[nth] ?? [];
  const phase = t + nth * 1.3;
  const rail = (z) => { const p = portRail(z); return [p.x, p.y, z]; };
  if (task === 'haul') {
    // Dois puxam o pano de cima do monte, um das boias e outro do chumbo; um puxa-o de pé na borda.
    if (nth === 6 || nth === 7) {
      const z = nth === 6 ? EXIT - 0.15 : EXIT - 0.75;
      return { x: -0.3, y: top, z, turn: -1.6, lean: 0.3 + 0.12 * Math.sin(phase * 5), ...handOver(v3(-1.05, 1.42, z), v3(-0.6, 1.3, z), phase) };
    }
    if (nth === 4) {
      const [x, y, z] = rail(EXIT - 1.15);
      return { x: x + 0.02, y, z, turn: 0.25, lean: 0.4 + 0.12 * Math.sin(phase * 5), ...handOver(v3(x - 0.12, y + 0.62, z + 0.42), v3(x + 0.35, y + 0.75, z + 0.4), phase) };
    }
  }
  if (task === 'sew') {
    if (nth >= 6) return stitching(pileX, top, pileZ, pileTurn, phase);
    if (nth !== STERN_MAN) return stitching(starboard ? 0.72 : -0.72, top, starboard ? -0.05 - 0.72 * nth : -1.65 - 0.75 * (nth - 4), starboard ? -Math.PI / 2 : Math.PI / 2, phase);
  }
  const working = task === 'net' || task === 'clear' || task === 'haul' || (task === 'set' && nth >= 6)
    || (['rings', 'line', 'coil', 'rail'].includes(task) && nth % 3 === 0);
  if (working) {
    if (nth >= 6) return stooped(task === 'set' && nth < 8 ? 0.35 : pileX, top, pileZ, pileTurn, phase);
    return stooped(starboard ? 0.72 : -0.72, top, starboard ? -0.05 - 0.72 * nth : -1.65 - 0.75 * (nth - 4), starboard ? -Math.PI / 2 : Math.PI / 2, phase);
  }
  // De folga: sentados nas bordas, virados para dentro, ou em cima do monte.
  if (nth >= 6) {
    const z = pileZ + 0.05;
    const turn = [0.2, -0.2, 0.6, -0.6][nth - 6];
    return left > 0.8 ? seated(pileX, top + 0.36, z, turn) : standing(nth < 8 ? 0.3 : pileX, top, z, nth < 8 ? -1.2 : pileTurn);
  }
  const [x, y, z] = rail(starboard ? 0.05 - 0.75 * nth : -1.25 - 0.7 * (nth - 4)); // à frente do cunho
  return seated(starboard ? -x - 0.02 : x + 0.02, y, z, starboard ? -Math.PI / 2 : Math.PI / 2);
}

/** A arrear, os de estibordo deitam o corpo para fora e os do monte chegam-se para lá. k: de 0 a 1. */
function hike(nth, man, k, task) {
  if (task === 'haul') return nth === 4 ? man : { ...man, x: man.x + 0.12 * k };
  if (nth <= 3) return { ...man, x: man.x + 0.12 * k, lean: man.lean - 0.5 * k };
  if (nth < 6) return man;
  const by = v3(0.35 * k, 0, 0);
  return { ...man, x: man.x + by.x, left: man.left.add(by), right: man.right.add(by) };
}

/** E no fim da volta: debruçado por bombordo, a deitar a mão à boia. */
function reaching(t) {
  const stretch = 0.12 * Math.sin(t * 6);
  return { x: -0.78, y: FLOOR_Y + 0.12, z: -2.35, turn: -Math.PI / 2, lean: 0.6, left: v3(-1.6 - stretch, 1.05, -2.52), right: v3(-1.62 + stretch, 1, -2.18) };
}

/** Na ponta da proa, a meter mão ao cabo da âncora ou da boia de amarração. */
function atBow(t) {
  const y = bowDeckY(3.62);
  return { x: 0.22, y, z: 3.62, turn: -0.12, lean: 0.35, ...handOver(v3(0.08, y + 0.62, 4.2), v3(0.2, y + 0.95, 3.95), t) };
}

/** A passar o peixe para a proa: { x, z, turn, hands }, ver bowfish.js. */
const scooping = ({ x, z, turn, hands: [left, right] }, up) => ({ x, y: HOLD_Y + up, z, turn, lean: 0.15, left, right });

function winchman(task, t, going) {
  // À frente dos cabos, com a mão na vareta de cima do guincho; a outra no motor.
  const working = going && task === 'purse';
  const right = working ? v3(0.61 + 0.04 * Math.sin(t * 3), 1.84, 1.09) : v3(0.52, 1.48, 1.22);
  return { x: 0.2, y: HOLD_Y, z: 1.38, turn: 1.75, lean: 0.12, left: v3(0.46, 1.5, 1.62), right };
}

/** O segundo guincheiro: do outro lado do espaço aberto da proa, com as mãos no cabo quando ele puxa. */
function secondWinchman(task, t, going) {
  const spot = [-0.42, HOLD_Y, 1.5, 1.5];
  if (task !== 'purse' || !going) return standing(...spot);
  const [x, y, z, turn] = spot;
  return { x, y, z, turn, lean: 0.15, ...handOver(v3(0.02, 1.32, 1.3), v3(-0.22, 1.25, 1.4), t) };
}

export function createDeckhands(scene, parent) {
  const frame = new BABYLON.TransformNode('deck-crew', scene); // parado na origem: as medidas são as do barco
  const front = createFront();
  const bowRail = portRail(BOW_SEAT);
  const crew = MEN.map((man) => ({
    ...man, aboard: true, signed: true, still: false, now: null,
    body: createWorker(scene, frame, man.outfit, { wear: { hat: man.hat, simple: true } }),
  }));
  const parts = crew.flatMap(({ body }) => body.meshes);
  const each = parts.length / crew.length;
  const fused = fuseParts(scene, 'deck-crew', parts, parent);
  let task = 'rest';
  let going = false;
  let time = 0;
  let grabbing = false;
  let hiking = 0; // de 0 a 1: chegados a estibordo, para compensar
  let left = 1; // parte da rede a bordo
  let lent = 0; // quantos dos da rede estão no dourado

  let looking = false;
  function muster() {
    const gone = LENT.slice(0, lent);
    crew.forEach((man, i) => {
      man.aboard = man.signed && !(man.post === 'net' && gone.includes(man.nth));
      man.still = false;
      man.body.holder.scaling.setAll(man.aboard && !(looking && man.post === 'net' && man.nth === BOW_MAN) ? 1 : 0);
      man.body.holder.position.set(0, 0.5, 0);
      fused.sync(i * each, (i + 1) * each);
    });
  }

  /** A ver-se da proa, o homem que lá vai sentado tapava o mar: não se desenha, mas continua a contar. */
  function look(on) {
    if (on === looking) return;
    looking = on;
    muster();
  }

  function goalOf({ post, nth }, pair) {
    const top = FLOOR_Y + PILE * left;
    if (post === 'stern') {
      // O primeiro trabalha à popa; o segundo senta-se na divisão, virado para a hélice.
      if (nth) return seated(0.46, STERN_BEARING_Y, -2.97, Math.PI + 0.1);
      if (grabbing) return reaching(time);
      const place = netman(STERN_MAN, task, time, top, left);
      return hiking > 0 && (task === 'set' || task === 'haul') ? hike(STERN_MAN, place, hiking, task) : place;
    }
    if (post === 'net' && nth === BOW_MAN) return task === 'bow' ? atBow(time) : seated(-bowRail.x - 0.03, bowRail.y + BULWARK.height, BOW_SEAT, -0.95);
    if (post === 'net' && (task === 'set' || task === 'haul') && nth && hiking > 0) return hike(nth, netman(nth, task, time, top, left), hiking, task);
    if (post === 'net') return nth ? netman(nth, task, time, top, left) : { y: FLOOR_Y, ...pair[1] };
    if (post === 'rings') return nth ? secondRings(task, time) : { y: FLOOR_Y, ...pair[0] };
    if (post === 'winch') {
      if (hands.scoop && !nth) return scooping(hands.scoop, hands.footing);
      const spot = nth ? secondWinchman(task, time, going) : winchman(task, time, going);
      return { ...spot, y: spot.y + hands.footing }; // o peixe da proa está-lhes debaixo dos pés
    }
    return seated(-0.55, 0.905, -4.05, 0.45); // segundo do motor, a descansar ao lado
  }

  function place(man, i, goal, k) {
    const at = man.now;
    let moved = Math.abs(goal.y - at.y) + Math.abs(goal.x - at.x) + Math.abs(goal.z - at.z) + Math.abs(goal.lean - at.lean);
    for (const key of ['x', 'y', 'z', 'lean']) at[key] = mix(at[key], goal[key], k);
    const turn = Math.atan2(Math.sin(goal.turn - at.turn), Math.cos(goal.turn - at.turn));
    at.turn += turn * k;
    moved += Math.abs(turn);
    for (const hand of ['left', 'right']) {
      moved += BABYLON.Vector3.Distance(at[hand], goal[hand]);
      at[hand] = Lerp(at[hand], goal[hand], Math.min(1, k * 1.6));
    }
    // Quem está quieto não precisa de contas.
    if (moved < 0.004 && man.still && at.sit === Boolean(goal.sit)) return;
    man.still = moved < 0.004;
    at.sit = Boolean(goal.sit);
    man.body.sit(at.sit);
    man.body.stand(at.x, at.y, at.z);
    man.body.face(at.turn);
    man.body.reach(at.left, at.right, at.lean);
    fused.sync(i * each, (i + 1) * each);
  }

  const hands = {
    meshes: [fused.mesh],
    footing: 0,  // m de peixe na proa, debaixo dos guincheiros
    scoop: null, // o guincheiro tem o salabardo
    get task() { return task; },
    /** Metros de cada homem ao meio do barco, para bombordo, somados. */
    get port() { return crew.reduce((sum, { aboard, now }) => sum - (aboard && now ? now.x : 0), 0); },
    /** Quantos vão a bordo: counts de roster.js. */
    board(counts) {
      for (const man of crew) man.signed = man.nth < counts[man.post] - (man.post === 'engine' ? 1 : 0); // o primeiro do motor é o contramestre
      muster();
    },
    /** Quantos dos da rede estão no dourado, a tratar do peixe. */
    lend(n) {
      if (n === lent) return;
      lent = n;
      muster();
    },
    /** Tarefa deste instante; moving: a mexer, ou parados nela. */
    work(name, moving = true) {
      if (name === 'throw' && task !== name) time = 0; // o gesto começa do princípio
      task = name;
      going = moving;
    },
    look,
    /** Compensam o adernamento com o corpo, de 0 a 1. */
    hike(k) { hiking = k; },
    /** O homem da popa está a pegar a boia. */
    grab(on) { grabbing = on; },
    /** onDeck: parte da rede a bordo, de 0 a 1. */
    update(dt, onDeck) {
      if (going || grabbing) time += dt;
      left = onDeck;
      const k = 1 - Math.exp(-EASE * dt);
      const pair = front[task](time);
      crew.forEach((man, i) => {
        if (!man.aboard) return;
        const goal = goalOf(man, pair);
        man.now ??= { ...goal, sit: Boolean(goal.sit) };
        place(man, i, goal, k);
      });
    },
  };
  return hands;
}
