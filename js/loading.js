// O material da semana, da areia para os barcos: o que se leva, em que viagem e para que lugar. Os gestos de carregar estão em dockers.js.
// O primeiro a ir é sempre o motor. Com dourado, monta-se primeiro o dele, e daí em diante é ele que faz as viagens; sem dourado, é a cuba.
import { CANS, DRUMS, HOLD_Y, MOTOR_MOUNT, SONAR, VESTS, boatMaterials, closestSection, railAt } from './arte.js';
import { GOODS, buildLashing, createProp, turnsOf } from './cargo.js';
import { PACE, during, placeOf, smooth, together, until } from './dockers.js';
import { VESTS_SPOT } from './dourado.js';
import { play } from './effects.js';
import { CUBA as IN_CUBA, A_CARREGAR, MONTADO } from './motor.js';
import { createRope, hang } from './ropes.js';

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const { PI } = Math;
const SIZE = 0.9;          // do dourado, face à arte
const STERN = -4.63;       // a popa, nas medidas da arte
const ACROSS = 0.9;        // m do meio da cuba à borda, com a folga a que encosta
const BUMP = 0.035;        // m que os barcos vão e vêm, encostados
const BACKED = 2.3;        // m que a cuba se afasta, para se montar o motor
const ROWING = 7;          // m que se veem, a chegar
const LYING = { y: 0.6, z: -0.05 }; // o meio do motor deitado na cuba, com a coluna por cima do banco
const PAIR = 0.33;         // m do meio a cada motor, quando vão dois
const SHALLOW = -0.05;     // m: o fundo debaixo da popa do dourado, encalhado para carregar
const SHOULDER = 1.15;     // m do meio da cuba ao material, ainda do lado de fora
const DECK = 0.89;         // altura do piso da popa, nos dois barcos
const AISLE = [0, 0.52, -3.5]; // na popa: a tábua dos pés, ao meio, donde um homem chega aos dois lados

// Na cuba: onde vai cada coisa. side: por que borda entra.
const IN = {
  c1: { at: [-0.48, 0.345, -1.55], side: -1 }, c2: { at: [0.48, 0.345, -1.55], side: 1 },
  c3: { at: [0, 0.345, 1.62], side: 1 }, c4: { at: [0, 0.045, 1.06], side: -1 },
  hoseA: { at: [0, 0.97, 1.62], side: 1 }, hoseB: { at: [0, 1.04, 1.62], side: -1 },
  v1: { at: [-0.36, 0.045, -0.5], side: -1 }, v2: { at: [0.36, 0.045, -0.5], side: 1 },
  b1: { at: [-0.34, 0.565, 0.63], side: -1, turn: PI }, b2: { at: [0.1, 0.565, 0.63], side: 1 }, b3: { at: [0.42, 0.565, 0.63], side: 1 },
  genA: { at: [0, 0.5616, 0.6272], side: 1, turn: PI / 2 }, genB: { at: [0, 0.0416, -0.9], side: -1, turn: PI / 2 },
  crateA: { at: [0, 0.0416, -0.14], side: 1, turn: PI / 2 }, crateB: { at: [0, 0.0416, 1.08], side: -1, turn: PI / 2 },
  deep: { at: [0.04, 0.345, 1.65], side: 1 },
};
// No dourado, do banco do meio para trás: à direita e à esquerda.
const hold = (side, z, turn = 0, y = 0.13) => ({ at: [side * 0.5, y, z], side, turn });

/**
 * stage: os homens (dockers.js); crew: os do mar, pelos números deles; shore: os seis rabuteiros.
 * ferry: { cuba, along, reach } a cuba que está na areia e o caminho dela para o mar.
 */
export function createLoading({ scene, boat, dourado, tow, motors, groundAt, douradoSpot, stage, crew, shore }) {
  const { land } = stage;
  const arte = { ...placeOf(boat.root, () => boat.heading), name: 'arte', size: 1, half: 1.33, at: () => boat.position, way: () => boat.heading, motor: motors.arte };
  const truck = { ...placeOf(dourado.root, () => dourado.heading), name: 'dourado', size: SIZE, half: 1.33 * SIZE, at: () => dourado.position, way: () => dourado.heading, motor: motors.dourado };
  const rope = createRope(scene, boatMaterials(scene).rope, 0.022); // o cabo que prende a cuba à popa
  let cuba = null;    // a que faz as viagens
  let skiff = null;   // a mesma, como sítio onde se anda
  let lashings = [];
  let berth = null;   // onde está a cuba: { host, x, z, turn } visto do barco a que encosta
  let ride = null;    // onde está o dourado: o mesmo, ou { x, z, heading, raised, manned, tied }
  let tied = null;    // () => [a, b], as pontas do cabo
  let waiting = null; // à espera de que o jogador monte o motor
  let clock = 0;
  let parked = null;  // a cuba que fica à espera enquanto a outra trabalha: { cuba, berth }
  const things = {};  // o material, pelo nome
  let dispose = [];

  const seen = (host, x, z) => {
    const [sin, cos] = [Math.sin(host.way()), Math.cos(host.way())];
    const at = host.at();
    return { x: at.x + x * cos + z * sin, z: at.z - x * sin + z * cos };
  };

  // ---------- o material ----------
  const addMotor = (name, motor, at, turn) => { things[name] = stage.addMotor(motor, land, at, turn); };
  function add(name, kind, at, turn = 0, size = 1) {
    const node = createProp(scene, kind);
    dispose.push(node);
    things[name] = stage.add(kind, land, v3(at.x, groundAt(at.x, at.z), at.z), turn, { node, size });
  }
  const weigh = () => stage.loads.reduce((sum, load) => sum + (load.on === skiff ? GOODS[load.kind].tons : 0), 0);

  // ---------- os barcos ----------
  /** Põe cada barco onde a cena diz, encostados e a bater de leve. */
  function settle(dt) {
    clock += dt;
    for (const [one, way] of [[cuba, berth], [parked?.cuba, parked?.berth]]) {
      if (!one || !way) continue;
      const nudge = BUMP * Math.sin(clock * 1.9) * (way.free ? 0 : 1);
      const across = Boolean(way.turn);
      Object.assign(one, seen(way.host, way.x + nudge * Math.sign(way.x) * Number(!across), way.z - nudge * Number(across)), { heading: way.host.way() + way.turn + 0.012 * Math.sin(clock * 1.3) });
      one.stroke += dt * (way.free ? 4.4 : 0.9);
      one.scull(one.stroke);
    }
    if (ride?.host) {
      const nudge = BUMP * Math.sin(clock * 1.7);
      const at = seen(ride.host, ride.x + nudge * Math.sign(ride.x) * Number(!ride.turn), ride.z - nudge * Number(Boolean(ride.turn)));
      dourado.lead({ ...at, heading: ride.host.way() + ride.turn, manned: ride.manned ?? true });
    } else if (ride) dourado.lead(ride);
    if (tied) {
      const [a, b] = tied();
      rope.draw(hang(a, b, BABYLON.Vector3.Distance(a, b) * 1.06, () => -1));
    }
    rope.show(Boolean(tied));
  }
  /** Leva um barco (berth ou ride) até estes números, aos poucos. */
  function* glide(what, to, seconds) {
    const from = { ...what };
    what.free = true;
    yield* during(seconds, (k) => { for (const [name, value] of Object.entries(to)) what[name] = from[name] + (value - from[name]) * (1 - (1 - k) ** 2); });
    what.free = false;
  }

  // ---------- passar o motor ----------
  /** Um cabo da cuba à popa do barco, junto ao canto. */
  const tie = (host) => () => [skiff.world(v3(0.8, 0.68, -1.35)), host.world(v3(0.98, 1.3, -4.5))];
  const turnTo = stage.tilt;
  /** Os quatro lugares do motor por cima da popa, nas medidas do barco: à borda, seguro ao meio, com a coluna para trás e por cima do encaixe. */
  const [mx, my, mz] = MOTOR_MOUNT;
  const ABOVE = { edge: [-0.1, 1.62, -4.72], held: [-0.2, 1.68, -4.1], astern: [0, 1.62, -4.35], over: [mx, my + 0.55, mz - 0.5], home: [mx, my, mz - 0.4] };
  const POSTS = { stern: [[1.0, DECK, -4.02], [-0.8, DECK, -4.02]], sides: [[0.6, DECK, -4.1], [-0.6, DECK, -4.1]] };
  const tighten = (host, man, side) => { man.hands = () => [-1, 1].map((n) => host.world(v3(side * 0.13 + 0.05 * n, 1.16 + 0.03 * n * Math.sin(clock * 9), -4.5 - 0.05 * n * Math.cos(clock * 9)))); man.look = () => host.world(v3(0, 1, -4.6)); man.lean = 0.45; };

  /** A cuba encosta atravessada à popa, amarra-se, e o motor passa de mão em mão; depois afasta-se e monta-se. tap: quem o monta é o jogador. */
  function* passMotor(host, load, { lifters, catcher, helper, tap, vessel = skiff, from = null }) {
    const near = STERN * host.size - (vessel === skiff ? ACROSS : 1.33 * SIZE + 0.08);
    const mover = vessel === skiff ? berth : ride;
    if (vessel === skiff) yield* glide(berth, { x: 0.6, z: near }, 4.5);
    else yield* glide(ride, { x: from, z: near }, 5);
    play('plunge', 0.25, host.at(), 40);
    const [motor, x] = [host.motor, load.at.x];
    catcher.seat = false;
    yield* during(0.5);
    yield* stage.hop(catcher, host, v3(...POSTS.stern[0]), PI);
    if (vessel === skiff) {
      catcher.hands = () => [tie(host)()[1], tie(host)()[1].add(v3(0.1, 0.05, 0))];
      tied = tie(host);
      yield* during(0.9);
      catcher.hands = null;
      yield* stage.post(lifters, skiff, [[x * 0.6, 0.345, -1.46], [x < 0 ? -0.42 : 0.42, 0.06, 1.02]]);
      for (const man of lifters) Object.assign(man, { lean: 0.5, hands: () => [v3(-0.1, 0, 0), v3(0.1, 0, 0)].map((p) => skiff.world(v3(x + p.x, 0.86, man === lifters[0] ? -0.75 : 0.35))) });
      yield* during(0.9); // desamarram-no das bordas
      const loose = lashings.shift();
      loose?.setEnabled(false);
      lashings[0]?.setEnabled(true);
    } else yield* stage.post(lifters, vessel, [[0.35 * Math.sign(x), HOLD_Y, load.at.z - 1.0], [0.35 * Math.sign(x), HOLD_Y, load.at.z + 0.7]]);
    motor.to(A_CARREGAR);
    stage.grab(lifters, load);
    for (const man of lifters) man.lean = 0.25;
    yield* turnTo(load, 1.3, vessel, [x, load.at.y + 0.62, load.at.z], 'level');
    yield* turnTo(load, 1.6, host, ABOVE.edge, 'across');
    stage.grab([catcher], load); // o da popa deita-lhe a mão, e seguram-no todos por cima da borda
    yield* together(during(0.9), stage.hop(helper, host, v3(...POSTS.stern[1]), PI));
    stage.grab([helper], load);
    yield* during(0.4);
    stage.release(lifters, load);
    yield* turnTo(load, 1.4, host, ABOVE.held, 'across');
    // Desamarra-se e afasta-se, para dar lugar.
    if (vessel === skiff) {
      tied = null;
      yield* glide(mover, { z: near - BACKED, x: 2.4 }, 1.8);
    } else yield* glide(mover, { z: near - BACKED }, 2.2);
    yield* together(turnTo(load, 1.6, host, ABOVE.astern, 'astern'), ...[catcher, helper].map((man, i) => stage.walk(man, [v3(...POSTS.sides[i])], PACE.aboard)));
    yield* turnTo(load, 1.5, host, ABOVE.over, 'upright');
    if (tap) {
      waiting = motor;
      motor.shine(true);
      yield* until(() => !waiting);
      motor.shine(false);
    }
    yield* turnTo(load, 1.5, host, ABOVE.home, 'upright');
    play('ring', 0.5, host.at(), 30);
    stage.release([catcher, helper], load);
    motor.to(MONTADO);
    tighten(host, catcher, 1);
    tighten(host, helper, -1);
    yield* during(1.8);
    for (const man of [catcher, helper]) Object.assign(man, { hands: null, look: null, lean: 0.04 });
  }

  // ---------- pousar na popa ----------
  /** Por onde entra um bidão: só pelo meio, entre as duas tábuas; lá em baixo encosta-se ao lugar. */
  function inBay({ side, i, at, turn }) {
    const [x, , z] = at;
    const down = { 0: [[side * 0.47, HOLD_Y, -3.45]], 1: [], 2: [[side * 0.5, 0.42, -3.37]] }[i];
    return { over: [side * 1.27, 1.33, -3.55], path: [[x, 1.08, -3.47], ...down, at], turn: turn + 0, posts: [AISLE, [side * 0.95, 0.5, -3.12]], z: -3.55 * 1 + 0 * z };
  }
  const vestsIn = (side, from = side) => {
    const { at, turn } = VESTS(side);
    return { over: [from * 1.25, 1.34, -3.5], path: [...(from === side ? [] : [[0.2 * from, 1.3, -3.3]]), [side * 0.8, 1.3, -3.38], at], turn, posts: [AISLE], z: -3.5 };
  };
  /** Os do dourado vão para o piso da proa. */
  const vestsInBow = () => {
    const { at, turn } = VESTS_SPOT();
    return { over: [1.2, 1.5, 0.95], path: [[0.6, 1.55, 1.7], at], turn, posts: [[0.25, 0.13, 1.6]], z: 0.95 };
  };
  const hoseIn = (side) => ({ over: [side * 1.25, 1.34, -3.6], path: [[side * 0.6, 1.25, -3.75], [-0.28, 0.9, -3.94]], turn: 0, posts: [AISLE], z: -3.6 });
  const inHold = ({ at, side, turn }) => {
    const [x, y, z] = at;
    const aft = z - 0.62 > -2.75 && Math.abs(z - 0.62 + 0.5) > 0.3 ? z - 0.62 : z + 0.66;
    return { over: [side * 1.3, 1.34, z], path: [[x, 1.05, z], at], turn, posts: [[-side * 0.06, 0.13, z], [x, 0.13, aft]], z, y };
  };

  /** De um barco para o outro, encostados. slot: o lugar em to; spots: os postos de quem o dá. */
  function* give(load, givers, takers, to, slot, from, spots) {
    const alone = GOODS[load.kind].men === 1;
    const [dar, tomar] = [givers.slice(0, alone ? 1 : 2), takers.slice(0, alone ? 1 : 2)];
    yield* together(stage.post(dar, from, spots), stage.post(tomar, to, slot.posts));
    dar.forEach((man) => { man.look = () => stage.baseOf(load); });
    yield* during(0.15);
    stage.grab(dar, load);
    yield* during(0.45);
    yield* stage.hand(load, dar, tomar, { on: to, at: v3(...slot.over) }, { on: to, path: slot.path, turn: slot.turn });
  }
  /** Onde se põem os que tiram da cuba o que está em at. */
  const spotsIn = ([x, , z]) => {
    const floor = (at) => (at < -1.3 || at > 1.44 ? 0.345 : 0.05);
    const [fore, back] = [z + 0.5, z - 0.46];
    if (z > 1.3) return [[x + 0.28, 0.05, 1.0], [x - 0.28, 0.05, 1.0]];
    return [[x * 0.9, floor(fore), fore], [x, floor(back), back]];
  };
  const spotsInHold = (load) => inHold({ at: [load.at.x, load.at.y, load.at.z], side: Math.sign(load.at.x), turn: 0 }).posts;

  // ---------- na areia ----------
  /** Os homens de terra, aos pares, a levar o material por esta ordem. jobs: { load, points, back, lock, put(team) }. */
  function* work(pairs, jobs, home) {
    const queue = [...jobs];
    const taken = {}; // de cada passagem, quem lá está: passa o primeiro a chegar
    const mine = (job) => {
      taken[job.lock] ??= job;
      return taken[job.lock] === job;
    };
    function* one(team, job) {
      yield* stage.carry(team, job.load, job.points, () => mine(job));
      let free = false;
      stage.run((function* put() {
        yield* job.put(team, () => { free = true; });
        free = true;
        taken[job.lock] = null;
      })());
      yield* until(() => free);
      yield* together(...team.map((man, i) => stage.walk(man, job.back.map((p) => ({ x: p.x + 0.5 * i, z: p.z + 0.5 * i })))));
    }
    yield* together(...pairs.map((pair, i) => (function* go() {
      yield* during(i * 0.9);
      while (queue.length) {
        const job = queue.shift();
        if (GOODS[job.load.kind].men > 1) yield* one(pair, job);
        else {
          const next = queue.length && GOODS[queue[0].load.kind].men === 1 ? queue.shift() : null;
          yield* next ? together(one([pair[0]], job), one([pair[1]], next)) : one([pair[0]], job);
        }
      }
      yield* together(...pair.map((man, n) => stage.walk(man, [home(i * 2 + n)])));
    })()));
    yield* until(() => jobs.every(({ load }) => load.placed));
  }

  /** O que vai para dentro da cuba, com ela na areia: pousam-no de fora, debruçados na borda. */
  function toCuba(name, slot, turned = slot.turn ?? 0) {
    const load = things[name];
    const ground = (x, z) => { const p = skiff.world(v3(x, 0, z)); return { x: p.x, z: p.z }; };
    const { at, side } = slot;
    const motor = load.kind === 'motor';
    return {
      load,
      lock: `cuba${side}`,
      points: [ground(side * 2.1, -4.2), ground(side * (SHOULDER + 0.25), -2.6), ground(side * SHOULDER, at[2])],
      back: [ground(side * 2.5, at[2] - 0.6), ground(side * 2.9, -3.4)],
      *put(team) {
        const over = { on: skiff, at: v3(side * 0.78, motor ? 1.15 : 0.85, at[2]), turn: motor ? 0 : undefined };
        if (motor) lay(load);
        yield* stage.hand(load, team, team, over, { on: skiff, path: [[at[0], motor ? 1.05 : Math.max(0.85, at[1] + 0.15), at[2]], at], turn: turned });
      },
    };
  }
  /** O motor pousa com a coluna um pouco levantada, por cima do banco. */
  function lay(load) {
    stage.run((function* wait() {
      yield* during(1.4);
      load.was = load.pose;
      load.pose = turnsOf().lying;
    })());
  }
  /** Para dentro do dourado, encalhado: os de terra erguem-no até à borda e os de bordo arrumam-no. */
  function toTruck(name, slot, takers) {
    const load = things[name];
    const ground = (x, z) => { const p = truck.world(v3(x, 0, z)); return { x: p.x, z: p.z }; };
    const side = Math.sign(slot.over[0]);
    const alone = GOODS[load.kind].men === 1;
    return {
      load,
      lock: 'dourado',
      points: [ground(side * 2.3, -6.4), ground(side * 1.85, slot.z)],
      back: [ground(side * 2.9, slot.z - 1), ground(side * 3.6, -5.6)],
      *put(team, after) {
        const tomar = takers.slice(0, alone ? 1 : 2);
        yield* stage.post(tomar, truck, slot.posts);
        yield* stage.hand(load, team, tomar, { on: truck, at: v3(...slot.over) }, { on: truck, path: slot.path, turn: slot.turn }, after);
      },
    };
  }

  // ---------- as cenas ----------
  const view = (host, eye, aim) => () => {
    const at = ([side, up, ahead]) => { const { x, z } = seen(host(), side, ahead); return [x, up, z]; };
    return { eye: at(eye), aim: at(aim) };
  };
  const pairs = [[0, 1], [2, 3], [4, 5]].map((pair) => pair.map((i) => shore[i]));
  const men = (...ids) => ids.map((id) => crew[id]);
  const onlyShow = (list) => { for (const man of stage.men) if (!list.includes(man)) stage.hide(man); };
  /** Sentados nas bordas da cuba. */
  const SEATS = { 0: [-1, 0.12], 3: [1, 0.12], 1: [-1, 1.05], 2: [1, 1.05], 4: [1, 0.58], 5: [-1, 0.58] };
  const sit = (ids) => { for (const id of ids) { const [side, z] = SEATS[id]; stage.set(crew[id], skiff, [side * cuba.seats.edge, cuba.seats.rail, z], -side * PI / 2, true); } };
  /** De folga na arte, sentados nas bordas. */
  const idle = (ids) => ids.forEach((id, i) => { const z = -0.4 - i * 0.7; const side = i % 2 ? -1 : 1; stage.set(crew[id], arte, [side * (closestSection(z).beam - 0.06), railAt(z) + 0.09, z], -side * PI / 2, true); });
  const aboard = (ids) => ids.forEach((id, i) => stage.set(crew[id], truck, [i ? 0.3 : -0.3, 0.13, -1.2 - i * 0.5], 0));

  /** O dourado encalha de popa, com o motor levantado, e fica preso ao poste. */
  const beached = () => {
    const { z } = douradoSpot.stern;
    let { x } = douradoSpot.stern;
    while (groundAt(x, z) < SHALLOW) x += 0.05;
    return { x: x - 4.36 * SIZE, z, heading: -PI / 2 };
  };
  const helm = (on) => {
    if (ride) ride.manned = on;
    if (on) stage.hide(crew[0]);
    else stage.set(crew[0], truck, [0.55, 1.0, -4.05], -0.45, true);
  };
  function* comeAshore(out = 11) {
    const spot = beached();
    ride = { ...spot, x: spot.x - out, manned: true, raised: false, tied: false };
    yield* during(4, (k) => { ride.x = spot.x - out * (1 - k) ** 2; if (k > 0.75) ride.raised = true; });
    Object.assign(ride, { manned: false, tied: true });
    helm(false);
  }
  function* putOut() {
    const x = ride.x;
    yield* stage.walk(crew[0], [v3(0.3, DECK, -4.0)], PACE.aboard);
    Object.assign(ride, { raised: false, tied: false });
    helm(true);
    yield* during(3.2, (k) => { ride.x = x - 12 * k * k; });
  }

  /** Tudo o que se leva hoje, arrumado na areia, e as cenas por esta ordem. goods: { all, sets, deep, cans, big }: o material da semana, quantos geradores, a luz do fundo, bidões de reserva. */
  function plan({ ferry, goods, hasTruck, lit }) {
    cuba = ferry?.cuba ?? null;
    skiff = cuba && placeOf(cuba.root, () => cuba.heading, groundAt);
    const scenes = [];
    const embarking = !goods.all ? [0, 1, 2, 3, 4] : hasTruck ? [0, 1, 2, 3, 4, 5] : [1, 2, 4, 5]; // os do mar, à espera de embarcar
    const spotAt = (x, z) => { const a = cuba.heading; return { x: cuba.x + x * Math.cos(a) + z * Math.sin(a), z: cuba.z - x * Math.sin(a) + z * Math.cos(a) }; };
    const landing = beached();
    /** Na areia, atrás da cuba ou do dourado, do lado por onde vai entrar. */
    const pile = (near, side, n, far = 0) => (near === 'cuba' ? spotAt(side * (0.9 + 0.75 * (n % 3)), -5.6 - far - 0.85 * Math.floor(n / 3)) : { x: landing.x + 4.36 * SIZE + 3.2 + far + 0.85 * Math.floor(n / 3), z: landing.z - side * (-1) * (2.1 + 0.75 * (n % 3)) });
    const count = {};
    const put = (name, kind, near, side, size = 1, turn = 0) => {
      const key = `${near}${side}`;
      count[key] = (count[key] ?? -1) + 1;
      add(name, kind, pile(near, side, count[key]), turn, size);
    };
    const drumOf = (who, side, i) => DRUMS.find((d) => d.side === side && d.i === i) && `${who}${side < 0 ? 'b' : 'e'}${i}`;
    const slotOf = (side, i) => inBay(DRUMS.find((d) => d.side === side && d.i === i));
    const lightGoods = []; // geradores, caixas de luzes e a luz do fundo: [nome, tipo, lugar na cuba]
    for (const i of goods.gens) lightGoods.push([`gen${i}`, 'generator', i ? IN.genB : IN.genA]);
    for (const i of goods.crates) lightGoods.push([`crate${i}`, 'crate', i ? IN.crateB : IN.crateA]);
    if (goods.deep) lightGoods.push(['deep', 'deep', IN.deep]);
    const bow = goods.cans ? CANS().slice(0, goods.cans) : [];
    const beachCam = () => { const at = spotAt(3.5, -11); return { eye: [at.x + 1.5, 4.6, at.z], aim: [spotAt(0.4, -2).x, 0.7, spotAt(0.4, -2).z] }; };
    const truckCam = () => ({ eye: [landing.x + 13.5, 5.2, landing.z - 7.5], aim: [landing.x + 2.6, 0.7, landing.z - 0.1] });
    const passCam = (host) => view(() => host, [4.6, 4.1, -10.4], [0.5, 0.95, -4.5]);
    const sideCam = (host, side) => view(() => host, [side * 3.4, 4.3, -10.2], [side * 1.0, 0.6, -2.8]);
    const restAt = (n) => spotAt(-3.6 - 0.1 * n, -4 - 0.7 * n);

    // ---------- só as luzes, num dia em que o resto já está a bordo ----------
    if (!goods.all) {
      lightGoods.forEach(([name, kind, slot], i) => put(name, kind, 'cuba', slot.side, 1, 0));
      const near = () => { const at = spotAt(3.6, -8.2); return { ...beachCam(), eye: [at.x + 1.2, 3.6, at.z] }; };
      scenes.push({ ...loadCuba(lightGoods.map(([name, , slot]) => [name, slot]), 'Carregam os geradores e as luzes na cuba.'), view: near });
      return { scenes, after: lit !== cuba ? [lights(() => 'cuba')] : things.crate0 ? [fitting()] : [] };
    }

    // ---------- uma cena de carregar a cuba ----------
    function loadCuba(list, words) {
      return {
        words, view: beachCam, cut: true, ashore: true,
        *play() {
          onlyShow([]);
          embarking.forEach((id, i) => { const p = spotAt(3.1, 0.4 - i * 0.75); stage.set(crew[id], land, [p.x, p.z], cuba.heading - PI / 2); });
          cuba.scull(null);
          shore.forEach((man, i) => { const p = spotAt(-2.6 + i * 0.95, -8.4 - (i % 2) * 0.5); stage.set(man, land, [p.x, p.z], cuba.heading); });
          yield* work(pairs, list.map(([name, slot]) => toCuba(name, slot)), restAt);
          if (lashings.length && list.some(([name]) => name.startsWith('motor'))) { lashings[0].setEnabled(true); for (const motor of [motors.dourado, motors.arte]) if (things[motor.size < 1 ? 'motorD' : 'motorA']?.on === skiff) motor.to(IN_CUBA); }
          yield* during(0.5);
        },
      };
    }
    /** As luzes saem da caixa, uma a uma, para a borda da cuba. */
    function* fitLamps(team) {
      const crate = things.crate0;
      if (!crate) return;
      crate.node.dispose();
      crate.node = createProp(scene, 'box');
      dispose.push(crate.node);
      const [x, y, z] = IN.crateA.at;
      const lamps = cuba.spots.map(({ x: at, y: up, z: ahead, side }, i) => {
        const node = createProp(scene, 'lamp');
        dispose.push(node);
        return { side, to: v3(at, up, ahead), load: stage.add('lamp', skiff, v3(x + 0.1 * (i % 4) - 0.15, y + 0.05, z + 0.05 * side), side > 0 ? 0 : PI, { node }) };
      });
      yield* together(...team.map((man, n) => (function* go() {
        const side = n ? 1 : -1;
        for (const { to, load } of lamps.filter((lamp) => lamp.side === side).sort((a, b) => (n ? -1 : 1) * (a.to.z - b.to.z))) {
          const spot = v3(side * 0.3, to.z < -1.3 || to.z > 1.44 ? 0.345 : 0.05, Math.abs(to.z - 0.63) < 0.4 ? to.z - 0.6 : to.z);
          yield* stage.walk(man, [v3(side * 0.3, 0.05, -0.55)], PACE.free);
          stage.grab([man], load);
          yield* during(0.2);
          const held = v3(side * 0.42, 0.9, spot.z);
          yield* together(stage.walk(man, [spot], PACE.free), stage.shift(load, 0.7, skiff, held, load.turn));
          yield* stage.shift(load, 0.5, skiff, to, load.turn);
          stage.release([man], load);
        }
      })()));
    }
    /** A cuba que trouxe as luzes é a mesma que as leva: já ao pé da arte, põem-nas na borda. */
    function fitting() {
      return {
        words: 'Põem as luzes na borda da cuba.', view: sideCam(arte, 1), cut: true,
        *play() {
          onlyShow([]);
          sit([1, 2]);
          idle([4, 5]);
          berth = { host: arte, x: arte.half + ACROSS + 1.5, z: -ROWING - 3, turn: 0 };
          yield* glide(berth, { x: arte.half + ACROSS, z: -3 }, 4);
          for (const [i, man] of men(1, 2).entries()) { man.seat = false; yield* stage.post([man], skiff, [[i ? 0.3 : -0.3, 0.05, -0.6]]); }
          yield* fitLamps(men(1, 2));
          yield* during(0.6);
        },
      };
    }
    /** Os geradores e as luzes, para a cuba que os leva ao mar: chega-se ao barco que os trouxe. */
    function lights(from) {
      return {
        words: 'Passam os geradores e as luzes para a cuba.', cut: true,
        view: () => view(() => (from() === 'cuba' ? boat && arte : truck), from() === 'cuba' ? [5.6, 4.3, -10.4] : [4.2, 4.3, -9.4], from() === 'cuba' ? [3.2, 0.5, -3] : [1.6, 0.5, -0.9])(),
        *play() {
          const old = from() === 'cuba' ? { cuba, skiff } : null;
          const source = old ? old.skiff : truck;
          if (old) parked = { cuba: old.cuba, berth: berth ?? { host: arte, x: arte.half + ACROSS, z: -3, turn: 0 } };
          else if (cuba !== lit) parked = { cuba, berth };
          tow.lend(lit);
          cuba = lit;
          skiff = placeOf(cuba.root, () => cuba.heading, groundAt);
          const host = old ? { at: () => old.cuba, way: () => old.cuba.heading } : truck;
          const givers = old ? men(1, 2) : men(0, 3);
          const takers = old ? men(4, 5) : men(1, 2);
          if (old) { onlyShow([]); givers.forEach((man, i) => stage.set(man, source, [0, 0.05, -0.5 + i * 0.7], PI / 2)); } else stage.hide(crew[4]);
          takers.forEach((man, i) => stage.set(man, skiff, [0, 0.05, -0.35 + i * 1.3], 0));
          berth = { host, x: (old ? ACROSS * 2 : truck.half + ACROSS) + 1.2, z: -ROWING, turn: 0 };
          const beside = berth.x - 1.2;
          yield* glide(berth, { x: beside, z: 0 }, 4);
          for (const [name, , slot] of lightGoods) {
            const load = things[name];
            const z = load.at.z * (old ? 1 : SIZE) - slot.at[2];
            if (Math.abs(berth.z - z) > 0.5) yield* glide(berth, { z }, 1.2 + Math.abs(berth.z - z) * 0.5);
            const [x, y, sz] = slot.at;
            const posts = name === 'deep' ? [[0.28, 0.05, 1.05]] : [[0, sz + 0.65 > 1.44 ? 0.345 : 0.05, sz + 0.65], [-0.2, sz - 0.6 < -1.3 ? 0.345 : 0.05, sz - 0.6]];
            yield* give(load, givers, takers, skiff, { over: [-0.84, 0.86, sz], path: [[x, y + 0.25, sz], slot.at], turn: slot.turn ?? 0, posts }, source, old ? spotsIn(load.at.asArray()) : spotsInHold(load));
          }
          yield* fitLamps(takers);
          yield* during(0.8);
        },
      };
    }

    // ---------- a semana toda ----------
    const big = goods.big ? 1.15 : 1;
    const tall = (name) => { if (big > 1) things[name].node.scaling.y = big; };
    const [D, A] = ['d', 'a'];
    /** Bidões e mangueira da cuba para a popa de um barco. list: [nome, lugar na popa]. */
    const alongside = (host, side, list, { givers, takers, words, plug, plugged, walker = null }) => ({
      words, view: sideCam(host, side), cut: false,
      *play() {
        const [dar, tomar] = [men(...givers), men(...takers)];
        for (const man of stage.men) man.seat = man.seat && !dar.includes(man) && !tomar.includes(man);
        const x = side * (host.half + ACROSS);
        if (!berth || berth.turn) { // de trás da popa até ao lado
          berth = { host, x: side * (Math.abs(x) + 1.3), z: -ROWING - 3.4, turn: 0 };
        }
        for (const [name, slot, bowed] of list) {
          const load = things[name];
          if (bowed) { yield* bowed(load); continue; }
          const z = slot.z * host.size - load.at.z;
          yield* glide(berth, { x, z }, Math.min(4, 0.8 + 0.5 * Math.abs(berth.z - z)));
          yield* give(load, dar, tomar, host, slot, skiff, spotsIn(load.at.asArray()));
        }
        if (plug) { // a mangueira, do bidão para o motor
          const man = tomar[0];
          man.hands = () => [v3(-0.3, 0.95, -3.9), v3(-0.2, 0.95, -3.75)].map((p) => host.world(p));
          man.look = () => host.world(v3(-0.25, 0.9, -3.9));
          yield* during(1);
          plug.node.setEnabled(false);
          plugged();
          Object.assign(man, { hands: null, look: null });
        }
        yield* walker?.() ?? [];
        yield* during(0.4);
      },
    });
    /** Sozinho, pela borda de estibordo até ao banco do mestre. */
    const toBow = (id, from) => function* go(load) {
      const man = crew[id];
      const on = from();
      yield* stage.post([man], on, [[load.at.x * 0.6, load.at.y > 0.3 ? 0.05 : load.at.y, load.at.z - 0.5]]);
      stage.grab([man], load);
      const rail = (z) => v3(closestSection(z).beam - 0.05, railAt(z) + 0.09, z);
      const lap = () => { const feet = man.at; return v3(feet.x + 0.36 * Math.sin(man.turn), feet.y + GOODS[load.kind].carry, feet.z + 0.36 * Math.cos(man.turn)); };
      const follow = function* () { while (man.load === load) { yield; stage.fix(load, man.on, lap().add(v3(0, man.hop, 0)), man.turn); } };
      stage.run(follow());
      yield* stage.hop(man, arte, rail(-1.1), 0, 1);
      yield* stage.walk(man, [rail(-0.2), rail(0.9), rail(1.7), rail(2.35), v3(0.45, railAt(2.73) + 0.03, 2.6)], 1.2);
      const spot = load.kind === 'sonar' ? SONAR() : { at: bow[Number(load === things.can1)], turn: 0 };
      man.turn = load.kind === 'sonar' ? -PI / 2 : PI;
      const feet = man.at.clone();
      const [end, turn] = [v3(...spot.at), spot.turn];
      man.load = null;
      load.by = [];
      man.look = () => arte.world(end);
      man.hands = () => [-0.16, 0.16].map((n) => { const p = stage.baseOf(load); return v3(p.x + n, p.y + 0.12, p.z); });
      yield* stage.shift(load, 1.1, arte, end, turn, 0.1);
      Object.assign(man, { hands: null, look: null, at: feet });
      load.placed = true;
      yield* stage.walk(man, [rail(2.35), rail(1.4), rail(0.2), rail(-0.6)], 1.5);
    };

    const beach = (list, words) => ({
      words, view: truckCam, cut: true,
      *play() {
        onlyShow([]);
        aboard([0, 3]);
        shore.forEach((man, i) => stage.set(man, land, [landing.x + 9.6 + (i % 2) * 0.7, landing.z + (i - 2.5) * 1.15], -PI / 2));
        helm(true);
        yield* comeAshore();
        const list2 = list();
        yield* work(pairs, list2, (n) => ({ x: landing.x + 9.8 + (n % 2) * 0.6, z: landing.z + (n - 2.5) * 1.1 }));
        yield* during(0.4);
        yield* putOut();
      },
    });
    /** O dourado encosta à arte e passa o que trouxe para ela. */
    const deliver = (side, list, words, walkers = []) => ({
      words, view: sideCam(arte, side), cut: true,
      *play() {
        onlyShow([]);
        if (cuba) berth = { host: arte, x: -7, z: -9, turn: 0.4, free: false }; // já largou o que trazia: espera afastada
        aboard([0, 3]);
        idle([1, 2]);
        stage.set(crew[4], arte, AISLE, side * PI / 2);
        stage.set(crew[5], arte, [side * 0.95, 0.5, -3.12], -side * PI / 2);
        helm(true);
        const x = side * (arte.half + truck.half + 0.08);
        ride = { host: arte, x: x + side * 1.6, z: -13, turn: 0, manned: true };
        yield* glide(ride, { x, z: -2.05 }, 4.5);
        helm(false);
        ride.manned = false;
        for (const [name, slot] of list) {
          const z = Math.max(-3.4, Math.min(-0.6, slot.z - things[name].at.z * SIZE)); // chega-se para o material ficar em frente do lugar dele
          if (Math.abs(z - ride.z) > 0.25) yield* glide(ride, { z }, 0.9 + 0.5 * Math.abs(z - ride.z));
          yield* give(things[name], men(0, 3), men(4, 5), arte, slot, truck, spotsInHold(things[name]));
        }
        for (const [name, walker] of walkers) yield* walker(things[name]);
        yield* during(0.5);
      },
    });
    const stow = (load, name) => inHold(load) && toTruck(name, inHold(load), men(0, 3));
    const mine = (who, side, i) => toTruck(drumOf(who, side, i), slotOf(side, i), men(0, 3));

    if (!cuba) return alone();
    lashings = (hasTruck ? [[PAIR, -PAIR], [-PAIR]] : [[0]]).map((xs) => {
      const node = buildLashing(scene, cuba.root, cuba.seats, xs);
      dispose.push(node);
      return node;
    });
    const motorSpot = (x) => ({ at: [x, LYING.y, LYING.z], side: x < 0 ? -1 : 1 });
    const standMotor = (name, motor, side, n) => { const p = spotAt(side * 1.5, -6.2 - n); addMotor(name, motor, v3(p.x, groundAt(p.x, p.z) + 0.42, p.z), cuba.heading); };

    if (hasTruck) {
      standMotor('motorD', motors.dourado, 1, 0);
      standMotor('motorA', motors.arte, -1, 0.6);
      put(drumOf(D, -1, 0), 'drum', 'cuba', 1, SIZE, PI);
      put(drumOf(D, -1, 1), 'drum', 'cuba', -1, SIZE, PI);
      put(drumOf(A, -1, 0), 'drum', 'cuba', 1, 1, PI);
      put(drumOf(A, -1, 1), 'drum', 'cuba', -1, 1, PI);
      put('hoseA', 'hose', 'cuba', 1);
      put('hoseD', 'hose', 'cuba', -1, SIZE);
      // O resto, ao pé de onde o dourado encalha.
      for (const [side, i] of [[1, 0], [1, 1], [1, 2], [-1, 2]]) put(drumOf(D, side, i), 'drum', 'dourado', side, SIZE, side < 0 ? PI : 0);
      put(drumOf(A, -1, 2), 'drum', 'dourado', 1, 1, PI);
      put('vestsAb', 'vests', 'dourado', 1);
      for (const i of [0, 1, 2]) put(drumOf(A, 1, i), 'drum', 'dourado', -1);
      put('vestsAe', 'vests', 'dourado', -1);
      put('sonar', 'sonar', 'dourado', -1);
      bow.forEach((_, i) => put(`can${i}`, 'can', 'dourado', -1));
      put('vestsD', 'vests', 'dourado', 1, SIZE);
      lightGoods.forEach(([name, kind], i) => put(name, kind, 'dourado', i % 2 && kind === 'crate' && name === 'crate1' ? -1 : 1));
      for (const [side, i] of [[-1, 0], [-1, 1], [-1, 2], [1, 0], [1, 1], [1, 2]]) tall(drumOf(A, side, i));

      const crewIds = [0, 1, 2, 3, 4, 5];
      scenes.push(loadCuba([
        ['motorD', motorSpot(PAIR)], ['motorA', motorSpot(-PAIR)], [drumOf(D, -1, 0), IN.c2], [drumOf(D, -1, 1), IN.c1],
        [drumOf(A, -1, 1), IN.c4], [drumOf(A, -1, 0), IN.c3], ['hoseA', IN.hoseA], ['hoseD', IN.hoseB],
      ], 'Os motores vão primeiro, com os primeiros bidões.'), { push: crewIds }, { off: crewIds });
      scenes.push({
        words: 'O primeiro motor é o do dourado.', view: passCam(truck), cut: true,
        *play() {
          onlyShow([]);
          sit(crewIds);
          const spot = dourado.position.clone();
          const way = dourado.heading;
          ride = { x: spot.x, z: spot.z, heading: way, manned: false };
          berth = { host: truck, x: 0.6 + ROWING, z: STERN * SIZE - ACROSS - 2.2, turn: -PI / 2 };
          yield* passMotor(truck, things.motorD, { lifters: men(1, 2), catcher: crew[3], helper: crew[0], tap: false });
          yield* stage.post(men(1, 2), skiff, [[0.3, 0.05, -0.9], [0.4, 0.05, 1.0]]);
        },
      }, alongside(truck, -1, [['hoseD', hoseIn(-1)], [drumOf(D, -1, 0), slotOf(-1, 0)], [drumOf(D, -1, 1), slotOf(-1, 1)]], {
        givers: [1, 2], takers: [3, 0], words: 'Dois bidões e a mangueira: o dourado já anda sozinho.',
        get plug() { return things.hoseD; }, plugged: () => dourado.plug(true),
        *walker() { // liga o motor e vai-se embora buscar o resto
          yield* glide(berth, { x: berth.x - 2.4 }, 1.6);
          stage.set(crew[3], truck, [-0.3, 0.13, -1.2], 0);
          helm(true);
          const { x, z, heading } = ride;
          berth.host = { at: () => ({ x, z }), way: () => heading };
          yield* during(3.4, (k) => { ride.x = x + Math.sin(heading) * 13 * k * k; ride.z = z + Math.cos(heading) * 13 * k * k; });
        },
      }));
    } else {
      standMotor('motorA', motors.arte, 1, 0);
      put(drumOf(A, -1, 0), 'drum', 'cuba', 1, 1, PI);
      put(drumOf(A, -1, 1), 'drum', 'cuba', -1, 1, PI);
      put(drumOf(A, -1, 2), 'drum', 'cuba', 1, 1, PI);
      put('hoseA', 'hose', 'cuba', -1);
      for (const i of [0, 1, 2]) put(drumOf(A, 1, i), 'drum', 'cuba', i % 2 ? 1 : -1);
      put('vestsAb', 'vests', 'cuba', -1);
      put('vestsAe', 'vests', 'cuba', 1);
      put('sonar', 'sonar', 'cuba', -1);
      bow.forEach((_, i) => put(`can${i}`, 'can', 'cuba', 1));
      lightGoods.forEach(([name, kind, slot]) => put(name, kind, 'cuba', slot.side));
      for (const [side, i] of [[-1, 0], [-1, 1], [-1, 2], [1, 0], [1, 1], [1, 2]]) tall(drumOf(A, side, i));
      const crewIds = [1, 2, 4, 5];
      scenes.push(loadCuba([['motorA', motorSpot(0)], [drumOf(A, -1, 0), IN.c2], [drumOf(A, -1, 1), IN.c1], [drumOf(A, -1, 2), IN.c3], ['hoseA', IN.hoseA]], 'O motor vai primeiro, com os primeiros bidões.'), { push: crewIds }, { off: crewIds });
    }

    const firstBow = hasTruck ? [[drumOf(A, -1, 0), slotOf(-1, 0)], [drumOf(A, -1, 1), slotOf(-1, 1)]] : [[drumOf(A, -1, 0), slotOf(-1, 0)], [drumOf(A, -1, 1), slotOf(-1, 1)], [drumOf(A, -1, 2), slotOf(-1, 2)]];
    scenes.push({
      words: 'O motor da arte passa de mão em mão. Toca nele para o montar.', view: passCam(arte), cut: true,
      *play() {
        onlyShow([]);
        if (hasTruck) ride = { ...beached(), manned: false, tied: true, raised: true }; // entretanto vai buscar o resto
        sit([1, 2, 4, 5]);
        berth = { host: arte, x: 0.6 + ROWING, z: STERN - ACROSS - 2.2, turn: -PI / 2 };
        yield* passMotor(arte, things.motorA, { lifters: men(1, 2), catcher: crew[4], helper: crew[5], tap: true });
      },
    }, alongside(arte, -1, [['hoseA', hoseIn(-1)], ...firstBow], {
      givers: [1, 2], takers: [4, 5], words: 'Os primeiros bidões ficam na popa da arte.',
      get plug() { return things.hoseA; }, plugged: () => boat.plug(true),
    }));

    if (hasTruck) {
      scenes.push(
        beach(() => [
          mine(D, 1, 0), mine(D, 1, 1), mine(D, 1, 2), mine(D, -1, 2),
          stow(hold(1, -1.5, PI), drumOf(A, -1, 2)), stow(hold(1, -2.1), 'vestsAb'),
        ], 'O dourado encalha para vir buscar o resto.'),
        deliver(-1, [['vestsAb', vestsIn(-1)], [drumOf(A, -1, 2), slotOf(-1, 2)]], 'O dourado encosta e passa o que trouxe.'),
        beach(() => [
          toTruck('vestsD', vestsInBow(), men(0, 3)),
          ...[0, 1, 2].map((i) => stow(hold(-1, [-2.1, -1.5, -0.95][2 - i]), drumOf(A, 1, 2 - i))),
          stow({ ...hold(-1, -2.55), at: [-0.5, 0.13, -2.55] }, 'vestsAe'),
          { ...stow({ at: [-0.45, 1.13, -0.5], side: -1, turn: PI }, 'sonar') },
          ...bow.map((_, i) => stow({ at: [-0.05 + 0.3 * i, 1.13, -0.5], side: -1, turn: 0 }, `can${i}`)),
          ...lightGoods.map(([name]) => stow({ gen0: hold(1, -1.2), gen1: hold(1, -2.15), crate0: { ...hold(1, 0.3), at: [0.42, 0.13, 0.3] }, crate1: { ...hold(-1, 0.3), at: [-0.42, 0.13, 0.3] }, deep: { at: [0.55, 1.13, -0.5], side: 1, turn: 0 } }[name], name)),
        ], 'Segunda viagem: o que falta.'),
        deliver(1, [[drumOf(A, 1, 0), slotOf(1, 0)], [drumOf(A, 1, 1), slotOf(1, 1)], [drumOf(A, 1, 2), slotOf(1, 2)], ['vestsAe', vestsIn(1)]], 'O dourado encosta e passa o que trouxe.',
          [['sonar', toBow(3, () => truck)], ...bow.map((_, i) => [`can${i}`, toBow(3, () => truck)])]),
      );
      if (lightGoods.length) scenes.push(lights(() => 'dourado'));
    } else {
      // A cuba vai e vem.
      const trip = (list) => [{ back: true }, loadCuba(list, 'A cuba volta para levar o resto.'), { push: [1, 2], short: true }, { off: [1, 2] }];
      const second = [[drumOf(A, 1, 0), IN.c1], [drumOf(A, 1, 1), IN.c2], [drumOf(A, 1, 2), IN.c4], ['vestsAb', IN.v1], ['vestsAe', IN.v2], ['sonar', IN.b1], ...bow.map((_, i) => [`can${i}`, i ? IN.b3 : IN.b2])];
      const arrive = (scene) => ({ ...scene, cut: true, before() { onlyShow([]); sit([1, 2]); berth = null; stage.set(crew[4], arte, AISLE, PI / 2); stage.set(crew[5], arte, [0.95, 0.5, -3.12], -PI / 2); } });
      scenes.push(...trip(second), arrive(alongside(arte, 1, [
        [drumOf(A, 1, 0), slotOf(1, 0)], [drumOf(A, 1, 1), slotOf(1, 1)], [drumOf(A, 1, 2), slotOf(1, 2)], ['vestsAb', vestsIn(-1, 1)], ['vestsAe', vestsIn(1)],
        ['sonar', null, toBow(1, () => skiff)], ...bow.map((_, i) => [`can${i}`, null, toBow(1, () => skiff)]),
      ], { givers: [1, 2], takers: [4, 5], words: 'A cuba encosta e passa o que trouxe.' })));
      if (lightGoods.length) {
        scenes.push(...trip(lightGoods.map(([name, , slot]) => [name, slot])));
        if (lit && lit !== cuba) scenes.push({ ...lights(() => 'cuba'), before() { berth = null; } });
        else scenes.push(fitting());
      }
    }
    return { scenes, after: [] };

    /** Uma rapa sem cuba: o dourado passou o domingo encalhado, recebe o motor ali mesmo e leva tudo à arte. */
    function alone() {
      const p = (side, n) => ({ x: landing.x + 4.36 * SIZE + 3.4 + n, z: landing.z + side * 1.5 });
      const lay = (name, motor, side, n) => { const at = p(side, n); addMotor(name, motor, v3(at.x, groundAt(at.x, at.z) + 0.42, at.z), -PI / 2); };
      lay('motorD', motors.dourado, 1, 0.6);
      lay('motorA', motors.arte, 1, 3.2);
      put('hoseD', 'hose', 'dourado', -1, SIZE);
      for (const [side, i] of [[-1, 0], [-1, 1], [-1, 2], [1, 0], [1, 1], [1, 2]]) put(drumOf(D, side, i), 'drum', 'dourado', side, SIZE, side < 0 ? PI : 0);
      put('hoseA', 'hose', 'dourado', 1);
      for (const i of [0, 1]) put(drumOf(A, -1, i), 'drum', 'dourado', 1, 1, PI);
      put(drumOf(A, -1, 2), 'drum', 'dourado', -1, 1, PI);
      put('vestsD', 'vests', 'dourado', 1, SIZE);
      put('vestsAb', 'vests', 'dourado', 1);
      for (const i of [0, 1, 2]) put(drumOf(A, 1, i), 'drum', 'dourado', -1);
      put('vestsAe', 'vests', 'dourado', -1);
      put('sonar', 'sonar', 'dourado', -1);
      bow.forEach((_, i) => put(`can${i}`, 'can', 'dourado', -1));
      for (const [side, i] of [[-1, 0], [-1, 1], [-1, 2], [1, 0], [1, 1], [1, 2]]) tall(drumOf(A, side, i));
      const motorA = { over: [1.3, 1.6, -1.55], path: [[0.5, 1.2, -1.55], [0.5, 0.52, -1.55]], turn: 0, posts: [[0, 0.13, -2.5], [0, 0.13, -0.95]], z: -1.55 };
      scenes.push({
        words: 'O primeiro motor é o do dourado, montado ali mesmo.', view: truckCam, cut: true,
        *play() {
          onlyShow([]);
          ride = { ...landing, raised: false, manned: false, tied: true };
          shore.forEach((man, i) => stage.set(man, land, [landing.x + 9.6 + (i % 2) * 0.7, landing.z + (i - 2.5) * 1.15], -PI / 2));
          stage.set(crew[0], truck, POSTS.sides[0], PI);
          stage.set(crew[3], truck, POSTS.sides[1], PI);
          men(1, 2, 4, 5).forEach((man, i) => stage.set(man, land, [landing.x + 9.4, landing.z - 3.6 - i * 0.7], -PI / 2));
          const load = things.motorD;
          const behind = truck.world(v3(0, 0, -6.9));
          yield* stage.carry(pairs[0], load, [{ x: behind.x, z: behind.z }]);
          motors.dourado.to(IN_CUBA);
          motors.dourado.to(A_CARREGAR);
          yield* turnTo(load, 1.5, truck, [0, 1.5, -5.7], 'astern');
          stage.grab(men(0, 3), load);
          yield* during(0.8);
          yield* turnTo(load, 1.6, truck, ABOVE.over, 'upright');
          stage.release(pairs[0], load);
          stage.run(together(...pairs[0].map((man, i) => stage.walk(man, [{ x: landing.x + 9.6 + i, z: landing.z - 2.6 + i }]))));
          yield* turnTo(load, 1.4, truck, ABOVE.home, 'upright');
          stage.release(men(0, 3), load);
          motors.dourado.to(MONTADO);
          tighten(truck, crew[0], 1);
          tighten(truck, crew[3], -1);
          yield* during(1.6);
          for (const man of men(0, 3)) Object.assign(man, { hands: null, look: null });
          ride.raised = true;
        },
      }, {
        words: 'Carregam o dourado.', view: truckCam,
        *play() {
        yield* work(pairs.map((pair) => pair), [
          toTruck('motorA', motorA, men(0, 3)), toTruck('hoseD', hoseIn(-1), men(0, 3)), ...[[-1, 0], [1, 0], [-1, 1], [1, 1], [-1, 2], [1, 2]].map(([side, i]) => mine(D, side, i)),
          stow(hold(1, 0.25, PI), drumOf(A, -1, 0)), stow(hold(-1, -0.95, PI), drumOf(A, -1, 1)), stow(hold(-1, -1.5, PI), drumOf(A, -1, 2)), stow({ at: [0.4, 1.13, -0.5], side: 1, turn: 0 }, 'hoseA'),
        ], (n) => ({ x: landing.x + 9.8 + (n % 2) * 0.6, z: landing.z + (n - 2.5) * 1.1 }));
        things.hoseD.node.setEnabled(false);
        dourado.plug(true);
        motors.arte.to(IN_CUBA);
        // Os outros saltam para dentro, por cima da borda.
        yield* together(...men(1, 2, 4, 5).map((man, i) => (function* go() {
          yield* during(i * 1.1);
          const [beside, astern] = [[-1.85, -1.9], [-2.3, -6]].map(([x, z]) => { const at = truck.world(v3(x, 0, z)); return { x: at.x, z: at.z }; });
          yield* stage.walk(man, [astern, beside]);
          yield* stage.hop(man, truck, v3(i % 2 ? 0.1 : -0.1, 0.13, -2.6 + i * 0.55), PI / 2, 1.1);
        })()));
        yield* during(0.4);
        yield* putOut();
        },
      });
      scenes.push({
        words: 'O motor da arte passa de mão em mão. Toca nele para o montar.', view: passCam(arte), cut: true,
        *play() {
          onlyShow([]);
          helm(true);
          men(1, 2, 4, 5).forEach((man, i) => stage.set(man, truck, [i % 2 ? 0.1 : -0.1, 0.13, -2.6 + i * 0.55], PI / 2));
          stage.set(crew[3], truck, [-0.6, 0.13, 0.4], 0);
          ride = { host: arte, x: 9, z: STERN - 5, turn: -PI / 2, manned: true };
          yield* passMotor(arte, things.motorA, { lifters: men(1, 2), catcher: crew[4], helper: crew[5], tap: true, vessel: truck, from: -1.3 });
        },
      });
      scenes.push({
        words: 'O dourado encosta e passa o que trouxe.', view: sideCam(arte, -1), cut: true,
        *play() {
          yield* deliver(-1, [['hoseA', hoseIn(-1)], [drumOf(A, -1, 0), slotOf(-1, 0)], [drumOf(A, -1, 1), slotOf(-1, 1)], [drumOf(A, -1, 2), slotOf(-1, 2)]], '').play();
          things.hoseA.node.setEnabled(false);
          boat.plug(true);
          yield* during(0.5);
        },
      }, beach(() => [
        toTruck('vestsD', vestsInBow(), men(0, 3)), stow(hold(1, -2.1), 'vestsAb'),
        ...[0, 1, 2].map((i) => stow(hold(-1, [-2.1, -1.5, -0.95][2 - i]), drumOf(A, 1, 2 - i))),
        stow({ ...hold(-1, -2.55) }, 'vestsAe'), stow({ at: [-0.45, 1.13, -0.5], side: -1, turn: PI }, 'sonar'),
        ...bow.map((_, i) => stow({ at: [-0.05 + 0.3 * i, 1.13, -0.5], side: -1, turn: 0 }, `can${i}`)),
      ], 'Segunda viagem: o que falta.'),
      deliver(1, [[drumOf(A, 1, 0), slotOf(1, 0)], [drumOf(A, 1, 1), slotOf(1, 1)], [drumOf(A, 1, 2), slotOf(1, 2)], ['vestsAe', vestsIn(1)], ['vestsAb', vestsIn(-1, 1)]], 'O dourado encosta e passa o que trouxe.',
        [['sonar', toBow(3, () => truck)], ...bow.map((_, i) => [`can${i}`, toBow(3, () => truck)])]));
      return { scenes, after: [] };
    }
  }

  /** Fim da semana: o motor da arte sai da popa, passa de mão em mão para a cuba e fica deitado ao meio, amarrado. */
  function back({ cuba: boatman }) {
    cuba = boatman;
    skiff = placeOf(cuba.root, () => cuba.heading, groundAt);
    const near = STERN - ACROSS;
    return {
      words: 'O motor sai da arte e vem para a cuba.', view: view(() => arte, [4.6, 4.1, -10.4], [0.5, 0.95, -4.5]), cut: true,
      *play() {
        for (const man of stage.men) stage.hide(man);
        const load = things.motorA = stage.addMotor(motors.arte, arte, v3(...ABOVE.home), 0, 'upright');
        lashings = [buildLashing(scene, cuba.root, cuba.seats, [0])];
        dispose.push(lashings[0]);
        const [inside, outside] = [[1, 2], [3, 4]].map((ids) => ids.map((id) => crew[id]));
        inside.forEach((man, i) => stage.set(man, skiff, [0, i ? 0.06 : 0.345, i ? 1.02 : -1.46], PI / 2));
        outside.forEach((man, i) => { stage.set(man, arte, POSTS.sides[i], PI); tighten(arte, man, i ? -1 : 1); });
        berth = { host: arte, x: 2.4, z: near - BACKED, turn: -PI / 2 };
        yield* during(1.6); // desapertam-no
        for (const man of outside) Object.assign(man, { hands: null, look: null, lean: 0.04 });
        motors.arte.to(A_CARREGAR);
        stage.grab(outside, load);
        yield* stage.tilt(load, 1.5, arte, ABOVE.over, 'upright');
        yield* stage.tilt(load, 1.5, arte, ABOVE.astern, 'astern');
        yield* glide(berth, { x: 0.6, z: near }, 2.4);
        tied = tie(arte);
        yield* together(stage.tilt(load, 1.5, arte, ABOVE.held, 'across'), ...outside.map((man, i) => stage.walk(man, [v3(...POSTS.stern[i])], PACE.aboard)));
        yield* stage.tilt(load, 1.3, arte, ABOVE.edge, 'across');
        stage.grab(inside, load);
        yield* during(0.9);
        stage.release(outside, load);
        yield* stage.tilt(load, 1.5, skiff, [0, LYING.y + 0.62, LYING.z], 'level');
        yield* stage.tilt(load, 1.3, skiff, [0, LYING.y, LYING.z], 'lying');
        stage.release(inside, load);
        motors.arte.to(IN_CUBA);
        lashings[0].setEnabled(true);
        yield* together(...outside.map((man, i) => (function* go() {
          yield* during(i * 0.8);
          yield* stage.hop(man, skiff, v3(i ? -0.3 : 0.3, 0.345, -1.5), 0);
        })()));
        tied = null;
        yield* glide(berth, { x: 2.4, z: near - BACKED }, 1.8);
      },
    };
  }

  return {
    plan,
    back,
    /** k: de 0 a 1, a afastar-se com o motor. */
    row(k) { Object.assign(berth, { x: 2.4 + 3 * k, z: STERN - ACROSS - BACKED - 9 * k * k, turn: -PI / 2 - 1.5 * smooth(Math.min(1, k * 1.6)), free: true }); },
    settle,
    SEATS,
    get weight() { return weigh(); },
    /** O motor por cima do encaixe, à espera do toque do jogador; senão, null. */
    get waiting() { return waiting; },
    mount() { waiting = null; },
    /** As cenas acabaram, ou passaram-se à frente: o material já está nos barcos, e estes são só os modelos de o levar. */
    clear() {
      stage.clear();
      stage.loads.length = 0;
      for (const node of dispose) node.dispose();
      dispose = [];
      lashings = [];
      for (const name of Object.keys(things)) delete things[name];
      berth = ride = tied = waiting = parked = null;
      rope.show(false);
    },
    /** A cuba volta a ser levada pela cena de sempre. */
    let() { berth = null; },
    get beside() { return berth; },
  };
}
