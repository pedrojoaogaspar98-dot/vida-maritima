// Os homens da casa, durante a venda: os marinheiros que saltam da arte e depois para a areia, o que tira a contagem, os dois que juntam o peixe
// dentro do barco e os quatro rapazes que levam as duas caixas. Estes seis são os rabuteiros: gente de terra, que não vai ao mar.
import { HOLD_Y, MID_RAIL, closestSection, portRail } from './arte.js';
import { CRATE, createCrates, plain } from './crates.js';
import { createWorker } from './crew.js';
import { play } from './effects.js';
import { fuseParts } from './puppets.js';
import { createScoop } from './salabardo.js';

const { PI } = Math;
const HOP = 0.85;          // s de um salto
const EACH = 0.5;          // s entre dois a saltar da arte
const FIRST = 0.5;         // s até ao primeiro
const PACE = 2.4;          // m/s a andar na areia
const CARRY = 5;           // m/s com a caixa: vão quase a correr
const LOAD = 0.65;         // s a encher uma caixa
const TIP = 0.5;           // s a despejá-la
const TRIPS = 3;           // voltas de cada caixa, se as compras não pedirem mais; o contador anda ao ritmo delas
const APART = 0.56;        // m do meio da caixa a cada rapaz
const HOLD = 0.46;         // m do chão a que vai a caixa: pesa, e os dois vão curvados
const BENT = 0.5;          // rad que se curvam com ela cheia
const POLE = 2.9;          // m do cabo do salabardo (ver salabardo.js)
const SHALLOW = -0.62;     // m: daqui para baixo já não têm pé que chegue

// Onde se senta cada um, nas medidas do barco: [z, lado]. stays: fica a bordo, a acompanhar.
const SEATS = [
  { seat: [1.5, 1], spot: [6.6, 9.4] }, { seat: [0.6, 1], spot: [7.8, 10.4] }, { seat: [-0.3, 1], spot: [6.2, 11.0] },
  { seat: [-1.2, 1], spot: [8.9, 9.7] }, { seat: [1.7, -1], stays: true }, { seat: [0.8, -1], stays: true },
  { seat: [-1.5, -1], spot: [5.7, -1.0], counts: true }, { seat: [-2.1, 1], spot: [9.6, 11.2] },
];
const IN_CUBA = [1, 3, 6, 7]; // numa cuba só cabem estes; os outros já vieram à frente
const WEAR = [['orange', '#22242a'], ['blue', '#d9a322'], ['bibOrange', '#e9e3d2'], ['bibBlue', '#b3261e'], ['orange', '#2f8f4a'], ['bibBlue', '#22242a'], ['blue', '#e9e3d2'], ['bibOrange', '#1d2b45']];
const BOYS = [
  { jacket: '#e8e3d6', trousers: '#2b3b5c', hat: '#171210', skin: '#4d3222' }, { jacket: '#c9422f', trousers: '#4a4f55', hat: '#171210', skin: '#5a3a28' },
  { jacket: '#3f8f6a', trousers: '#2a2d33', hat: '#d9a322', skin: '#432a1d' }, { jacket: '#e2b63c', trousers: '#2b3b5c', hat: '#171210', skin: '#573726' },
];
/** Dentro do barco, em medidas dele: o do salabardo, o que junta com os pés e as mãos, o monte e a caixa a encher. */
const ABOARD = { scooper: [-0.35, -1.9], raker: [0.35, 0.5], heap: [-0.1, -0.35], rim: -4.15 };
const ABOARD_CUBA = { scooper: [0.1, 1.7], raker: [-0.1, -1.2], heap: [0, 0.1], rim: 3.5 }; // de proa para a areia

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, k) => a + (b - a) * k;
const blend = (a, b, k) => a.map((n, i) => mix(n, b[i], k));

/** at(dx, dz): ponto da areia, [x, y, z], a partir da popa do dourado. */
export function createHands(scene, root, at) {
  const sailors = SEATS.map((_, i) => createWorker(scene, root, WEAR[i][0], { walks: true, upright: true, wear: { simple: true, hat: WEAR[i][1] } }));
  const inside = ['bibOrange', 'bibBlue'].map((outfit, i) => createWorker(scene, root, outfit, { wear: { simple: true, hat: ['#d9a322', '#e9e3d2'][i] } }));
  const boys = BOYS.map((wear) => createWorker(scene, root, 'blue', { walks: true, upright: true, wear: { ...wear, bib: false, hood: false, shortSleeves: true, simple: true } }));
  const everyone = [...sailors, ...inside, ...boys];
  const fused = fuseParts(scene, 'yard-hands', everyone.flatMap((man) => man.meshes), root);
  const spans = [];
  let count = 0;
  for (const { meshes } of everyone) spans.push([count, count += meshes.length]);

  const full = createCrates(scene, 4);
  const empty = createCrates(scene, 4, false);
  const scoop = createScoop(scene, root, plain(scene, 'pole', '#a67c4a'));
  const notes = BABYLON.MeshBuilder.CreateBox('tally', { width: 0.2, height: 0.02, depth: 0.28 }, scene);
  notes.material = plain(scene, 'tally', '#f4efe0');
  for (const mesh of [full.mesh, empty.mesh, notes]) mesh.parent = root;
  notes.isPickable = false;

  let boat = null;    // { root, small }: o barco que traz o peixe
  let arte = null;    // a arte, se está na boia; senão null
  let berthed = null; // a cuba que está presa à arte
  let riders = [];    // índices dos que saltam para o barco
  let extras = [];    // e dos que vão na outra cuba
  let queues = [[], []]; // as voltas de cada caixa: [{ drop, seconds, from }]
  let clock = 0;
  let sound = 0;

  const show = (man, on) => man.holder.scaling.setAll(on ? 1 : 0);
  const sync = (man) => fused.sync(...spans[everyone.indexOf(man)]);
  const onBoat = (x, y, z, node = boat.root) => {
    const p = BABYLON.Vector3.TransformCoordinates(v3(x, y, z), node.computeWorldMatrix(true));
    return [p.x, p.y, p.z];
  };
  const seatOf = ([z, side], node) => {
    const { beam, rail } = closestSection(z);
    return onBoat(side * (beam - 0.02), rail + 0.1, z, node);
  };
  const by = ([x, y, z], turn, side, up, ahead) => v3(x + side * Math.cos(turn) + ahead * Math.sin(turn), y + up, z - side * Math.sin(turn) + ahead * Math.cos(turn));
  /** Mãos caídas. */
  const loose = (spot, turn) => [by(spot, turn, -0.28, 0.85, 0.08), by(spot, turn, 0.28, 0.85, 0.08)];

  function stand(man, spot, turn, metres = null) {
    man.sit(false);
    man.walk(metres);
    man.face(turn);
    man.stand(...spot);
    if (metres === null) man.reach(...loose(spot, turn), 0.03);
    else {
      const swing = 0.22 * Math.sin((metres / 0.56) * PI);
      man.reach(by(spot, turn, -0.26, 0.92, 0.12 + swing), by(spot, turn, 0.26, 0.92, 0.12 - swing), 0.12);
    }
  }
  function sit(man, seat, turn) {
    man.sit(true);
    man.face(turn);
    man.stand(...seat);
    man.reach(by(seat, turn, -0.14, 0.18, 0.38), by(seat, turn, 0.14, 0.18, 0.38), 0.15);
  }
  function leap(man, from, to, k, turn) {
    const spot = blend(from, to, smooth(k));
    spot[1] += 0.55 * Math.sin(PI * k);
    man.sit(false);
    man.walk(0.3);
    man.face(turn);
    man.stand(...spot);
    man.reach(by(spot, turn, -0.42, 1.25, 0.25), by(spot, turn, 0.42, 1.25, 0.25), 0.2);
  }
  const inward = (side, node) => node.rotation.y + (side > 0 ? -PI / 2 : PI / 2);

  /** Na boia: saltam da arte, um a um. t: s desde que se parou. Devolve quantos já saíram dela. */
  function cross(t) {
    let gone = 0;
    [...riders, ...extras].forEach((i, n) => {
      const man = sailors[i];
      const k = (t - FIRST - n * EACH) / HOP;
      show(man, k > 0);
      if (k > 0) {
        gone += 1;
        const own = extras.includes(i);
        const node = own ? berthed.root : boat.root;
        const [z, side] = own ? [n % 2 ? 0.9 : -0.7, n % 2 ? 1 : -1] : SEATS[i].seat;
        const to = seatOf([z, side], node);
        if (k < 1) {
          const rail = portRail(own ? -3 : 0.3 - (n % 4) * 0.7);
          const start = onBoat(rail.x, rail.y, rail.z, arte);
          leap(man, start, to, k, Math.atan2(to[0] - start[0], to[2] - start[2]));
          if (own) play('plunge', 0.12, { x: to[0], y: to[1], z: to[2] }, 20);
        } else sit(man, to, inward(side, node));
      }
      sync(man);
    });
    return gone;
  }

  /** Na beira. t: s desde que o barco pousou; antes disso, negativo. */
  function spread(t) {
    SEATS.forEach(({ seat, spot, stays, counts }, i) => {
      const man = sailors[i];
      const riding = riders.includes(i);
      const here = arte || counts || stays;
      show(man, Boolean(here) && (riding || !stays));
      if (!here || (stays && !riding)) return void sync(man);
      if (stays) sit(man, seatOf(seat), inward(seat[1], boat.root));
      else {
        const goal = at(...spot);
        const facing = counts ? -PI / 2 : Math.atan2(10 - spot[0], -5 - spot[1]); // virados para a venda; o da contagem, para o barco
        const k = (t - 0.15 - riders.indexOf(i) * 0.3) / HOP;
        const wet = at(boat.small ? 1.7 - (i % 3) * 0.3 : 0.2 - (i % 3) * 0.5, seat[1] * (boat.small ? 1.5 : 1.9));
        const shore = [wet[0], Math.max(SHALLOW, wet[1]), wet[2]];
        const far = Math.hypot(goal[0] - shore[0], goal[2] - shore[2]);
        const walked = (k - 1) * HOP * PACE;
        if (!riding || walked >= far) {
          stand(man, goal, facing);
          if (counts) man.reach(by(goal, facing, -0.1, 1.12, 0.36), by(goal, facing, 0.14, 1.14 + 0.02 * Math.sin(clock * 9), 0.36), 0.1);
        } else if (k <= 0) sit(man, seatOf(seat), inward(seat[1], boat.root));
        else if (k < 1) {
          leap(man, seatOf(seat), shore, k, Math.atan2(shore[0] - boat.root.position.x, shore[2] - boat.root.position.z));
          if (k > 0.85) play('plunge', 0.25, { x: shore[0], y: 0, z: shore[2] }, 20);
        } else {
          const s = walked / far;
          const [x, , z] = blend(shore, goal, s);
          const [gx, gy, gz] = at(x - at.stern.x, z - at.stern.z);
          stand(man, [gx, Math.max(SHALLOW, gy), gz], Math.atan2(goal[0] - shore[0], goal[2] - shore[2]), walked);
        }
        if (counts) {
          notes.setEnabled(!riding || walked >= far);
          notes.position.copyFrom(by(goal, facing, 0, 1.15, 0.42));
          notes.rotation.set(-0.4, facing, 0);
        }
      }
      sync(man);
    });
  }

  /** Dentro do barco. rate: voltas do salabardo por segundo, 0 parado. left: parte do peixe que ainda lá está. */
  function fish(rate, left, lip) {
    const spots = boat.small ? ABOARD_CUBA : ABOARD;
    const heaped = boat.heap?.() ?? 0.55 * left;
    const [scooper, raker] = inside;
    const foot = ([x, z], up) => onBoat(x, HOLD_Y + up, z);
    const land = boat.root.rotation.y + (boat.small ? 0 : PI); // o dourado tem a popa virada para a areia; a cuba, a proa
    // O do salabardo tira do monte e despeja na caixa.
    const own = foot(spots.scooper, Math.max(0.35 * heaped, heaped - 0.35));
    const beat = rate ? (clock * rate) % 1 : 0;
    const k = beat < 0.6 ? smooth(beat / 0.6) : smooth((1 - beat) / 0.4);
    const pile = onBoat(spots.heap[0], HOLD_Y + heaped + 0.25, spots.heap[1]);
    const hoop = v3(...blend(pile, [lip[0] - 0.05, lip[1] + 0.62, lip[2]], rate ? k : 0));
    hoop.y += 0.35 * Math.sin(PI * k);
    scoop.node.position.copyFrom(hoop);
    scoop.node.rotation.set(0, 0, rate && beat > 0.52 && beat < 0.72 ? 1.4 * Math.sin(PI * ((beat - 0.52) / 0.2)) : 0);
    scoop.fish.show(rate && beat > 0.06 && beat < 0.6 && left > 0.01 ? 14 : 0);
    const grip = v3(own[0], own[1] + 1.15, own[2]);
    const along = grip.subtract(hoop).normalize();
    scoop.pole.aim(hoop.add(along.scale(0.32)), along);
    const facing = Math.atan2(hoop.x - own[0], hoop.z - own[2]);
    scooper.face(rate ? facing : land);
    scooper.stand(...own);
    const near = Math.min(POLE - 0.2, BABYLON.Vector3.Distance(grip, hoop));
    const hands = [-0.12, 0.3].map((slide) => hoop.add(along.scale(Math.max(0.4, near - slide))));
    scooper.reach(...hands, 0.12);
    // O outro junta o peixe com os pés e as mãos.
    const shift = rate ? 0.16 * Math.sin(clock * 2.2) : 0;
    const base = foot([spots.raker[0] + shift, spots.raker[1]], Math.max(0.5 * heaped, heaped - 0.35));
    const turn = land + 0.35 * Math.sin(clock * 1.1);
    raker.face(turn);
    raker.stand(...base);
    if (rate) {
      const push = Math.sin(clock * 5);
      raker.reach(by(base, turn, -0.2, 0.42 + 0.06 * push, 0.5 + 0.12 * push), by(base, turn, 0.2, 0.42 - 0.06 * push, 0.5 - 0.12 * push), 0.75);
    } else raker.reach(...loose(base, turn), 0.05);
    sync(scooper);
    sync(raker);
    if (rate && beat < 0.55) sound = 0;
    else if (rate && !sound) {
      sound = 1;
      play('dump', 0.45, { x: lip[0], y: lip[1], z: lip[2] }, 14);
    }
  }

  /** Onde se enche: ao canto da popa do dourado ou na proa da cuba; side: -1 a sul, para a meia-lua, 1 a norte, para os carros. */
  const lipAt = (side) => {
    const spots = boat.small ? ABOARD_CUBA : ABOARD;
    const rail = boat.small ? MID_RAIL : closestSection(spots.rim).rail; // a cuba tem a borda toda à mesma altura
    return onBoat(side * (boat.small ? 0.35 : 0.78), rail - (boat.small ? 0.1 : 0.12), spots.rim);
  };

  /** Uma caixa e os seus dois rapazes. way: para onde vão; metres: andados, ou null, parados. load: de 0, vazia, a 1, cheia; tip: a despejar. */
  function carry(pair, [x, y, z], way, metres, load, tip = 0) {
    [0, 1].forEach((n) => {
      const man = boys[pair * 2 + n];
      const side = n ? 1 : -1;
      const [px, pz] = [x + side * APART * Math.cos(way), z - side * APART * Math.sin(way)];
      const ground = at(px - at.stern.x, pz - at.stern.z)[1];
      const spot = [px, Math.max(SHALLOW + 0.2, ground), pz];
      man.walk(metres);
      man.face(way);
      man.stand(...spot);
      const handle = v3(x + side * (CRATE.width / 2) * Math.cos(way), y + 0.2 + 0.1 * tip, z - side * (CRATE.width / 2) * Math.sin(way));
      const other = by(spot, way, side * (0.3 + 0.14 * load), 0.86 + 0.1 * load, metres === null ? 0.1 : 0.15 + 0.15 * Math.sin((metres / 0.56) * PI));
      man.reach(...(side < 0 ? [other, handle] : [handle, other]), 0.12 + (BENT - 0.12) * Math.max(load, tip));
      sync(man);
    });
  }

  const WAIT = [[7.3, -1.4], [7.5, -2.4]]; // onde esperam, em areia seca
  const wait = (pair) => at(...WAIT[pair]);
  /** Os dois rapazes ao lado da caixa vazia. */
  function idle(pair) {
    [0, 1].forEach((n) => {
      const man = boys[pair * 2 + n];
      stand(man, at(WAIT[pair][0] + (n ? 0.62 : -0.62), WAIT[pair][1]), PI * 0.75);
      sync(man);
    });
    return { crate: wait(pair), full: false };
  }
  const sands = ([x, , z]) => at(x - at.stern.x, z - at.stern.z);

  /** Uma volta. t: s dentro dela. Devolve { crate, full, loading, dumped }. */
  function trip(pair, { drop, side, go }, t) {
    const lip = lipAt(side);
    const start = [lip[0] + 0.75, 0, lip[2]];
    const way = Math.atan2(drop.at[0] - start[0], drop.at[2] - start[2]);
    const stop = 0.62; // m antes do sítio
    const goal = [drop.at[0] - Math.sin(way) * stop, 0, drop.at[2] - Math.cos(way) * stop];
    const far = Math.hypot(goal[0] - start[0], goal[2] - start[2]);
    const height = (p) => sands(p)[1] + HOLD;
    if (t < LOAD) { // a encher, pousada na borda
      const rise = smooth(clamp01((LOAD - t) / 0.2)) * smooth(clamp01(t / 0.15));
      const crate = [mix(start[0], lip[0] + 0.12, rise), mix(height(start), lip[1], rise), start[2]];
      carry(pair, [crate[0] + 0.1, crate[1], crate[2]], -PI / 2, null, 0.3);
      return { crate, turn: 0, full: t > LOAD * 0.6, loading: true, dumped: false };
    }
    const s = t - LOAD;
    if (s < go) {
      const p = blend(start, goal, s / go);
      p[1] = height(p) + 0.03 * Math.abs(Math.sin(s * 9));
      carry(pair, p, way, (s / go) * far, 1);
      return { crate: p, turn: way, full: true, loading: false, dumped: false };
    }
    if (s < go + TIP) {
      const k = (s - go) / TIP;
      const over = Math.sin(PI * k);
      const p = [goal[0] + 0.25 * over * Math.sin(way), height(goal) - 0.2 * over, goal[2] + 0.25 * over * Math.cos(way)];
      carry(pair, p, way, null, 1 - k, over);
      return { crate: p, turn: way, tilt: 1.5 * over, full: k < 0.4, loading: false, dumped: k >= 0.4 };
    }
    const back = clamp01((s - go - TIP) / go);
    const p = blend(goal, start, back);
    p[1] = height(p);
    carry(pair, p, way + PI, back * far, 0);
    return { crate: p, turn: way, full: false, loading: false, dumped: true };
  }

  function drawCrates(list) {
    for (const [set, on] of [[full, true], [empty, false]]) {
      set.draw(list.filter((one) => one.full === on).map(({ crate, turn = 0, tilt = 0 }) => ({ at: crate, turn, tilt })));
    }
  }

  return {
    /** carrier: { root, small }; from: a arte (root), se está na boia; other: a cuba presa a ela, sem peixe. */
    begin(carrier, from, other) {
      [boat, arte, berthed] = [carrier, from, other];
      riders = !arte ? [] : boat.small ? IN_CUBA : berthed ? [0, 2, 3, 4, 5, 6] : SEATS.map((_, i) => i);
      extras = arte && berthed ? [1, 7].filter((i) => !riders.includes(i)) : [];
      for (const man of everyone) {
        show(man, false);
        sync(man);
      }
      notes.setEnabled(false);
      for (const mesh of [...scoop.meshes, scoop.fish.mesh, scoop.pole.mesh]) mesh.setEnabled(false);
      drawCrates([]);
    },
    cross,
    /** s que os homens levam a passar da arte. */
    get crossing() { return FIRST + (riders.length + extras.length - 1) * EACH + HOP; },
    /**
     * Reparte as compras pelas duas caixas: havendo peixeiras e carros, uma serve só as peixeiras e a outra vai só à lona; senão, as duas ao mesmo.
     * drops: ver clients.js. Devolve { first, last, dumps }: s do primeiro e do último despejo, e os de cada compra.
     */
    plan(deals, drops) {
      const all = deals.map((deal, i) => ({ ...deal, i, drop: drops[i], turns: 1 }));
      const [ladies, cars] = [all.filter(({ car }) => !car), all.filter(({ car }) => car)];
      const both = ladies.length > 0 && cars.length > 0;
      /** As voltas desta lista: pelo menos uma por compra, e as que sobram para quem leva mais. */
      const turnsOf = (list, most) => {
        for (let left = most - list.length; left > 0; left--) {
          const next = list.filter(({ boxes, turns }) => turns < boxes).sort((a, b) => b.boxes / b.turns - a.boxes / a.turns)[0];
          if (next) next.turns += 1;
        }
        return list.flatMap((one) => Array(one.turns).fill(one));
      };
      const mixed = both ? null : turnsOf(all, TRIPS * 2 - 2);
      const served = both ? turnsOf(ladies, TRIPS) : null;
      const work = both ? [served, turnsOf(cars, served.length + 1)] : // a da lona, que fica mais perto, dá mais uma volta
        [0, 1].map((pair) => mixed.filter((_, n) => n % 2 === pair));
      const dumps = deals.map(() => []);
      queues = work.map((list, pair) => {
        let begins = both || pair === 0 ? 0 : 1.6; // a segunda espera pela vez
        return list.map(({ i, drop }) => {
          const side = drop.car ? 1 : -1;
          const lip = lipAt(side);
          const go = Math.max(0.7, Math.hypot(drop.at[0] - lip[0] - 0.75, drop.at[2] - lip[2]) / CARRY);
          const one = { drop, side, go, begins, seconds: LOAD + 2 * go + TIP };
          dumps[i].push(begins + LOAD + go + TIP * 0.4);
          begins += one.seconds;
          return one;
        });
      });
      const times = dumps.flat();
      return { first: Math.min(...times), last: Math.max(...times), dumps };
    },
    /** t: s desde que o barco pousou. sample: de 0 a 1, a caixa de mostra a caminho do meio da meia-lua. */
    ashore(t, sample = null, centre = null) {
      spread(t);
      for (const man of [...inside, ...boys]) show(man, true);
      for (const mesh of [...scoop.meshes, scoop.pole.mesh]) mesh.setEnabled(true);
      const lip = lipAt(-1);
      fish(sample !== null && sample < 0.25 ? 0.9 : 0, 1, lip);
      const crates = [];
      if (sample === null) crates.push(idle(0));
      else {
        // Só a ida: pousam-na e ficam atrás dela, ao lado do gerente.
        const goal = { at: centre, car: false };
        const go = 2.2;
        const s = Math.min(LOAD + go, sample * (LOAD + go) * 1.25);
        const one = trip(0, { drop: goal, side: -1, go }, s);
        const set = smooth(clamp01((sample - 0.8) / 0.2));
        if (set > 0) one.crate = blend(one.crate, centre, set);
        if (set === 1) one.turn = 0;
        crates.push(set === 1 ? { ...one, crate: centre, full: true } : one);
        if (set > 0) [0, 1].forEach((n) => {
          const man = boys[n];
          stand(man, at(8.4 - n * 0.6, -3.5 + n * 0.5), 2.1);
          sync(man);
        });
      }
      crates.push(idle(1));
      drawCrates(crates);
    },
    /** A descarga. t: s desde que começou; left: parte do peixe ainda a bordo. */
    unload(t, left) {
      spread(1e3);
      let lip = lipAt(-1);
      let loading = false;
      const crates = [];
      queues.forEach((list, pair) => {
        const one = list.findLast(({ begins }) => t >= begins);
        const over = !one || (one === list.at(-1) && t >= one.begins + one.seconds);
        if (over) return void crates.push(idle(pair));
        const now = trip(pair, one, t - one.begins);
        crates.push(now);
        if (now.loading) [lip, loading] = [lipAt(one.side), true];
      });
      fish(left > 0 ? (loading ? 1.3 : 0.7) : 0, left, lip);
      drawCrates(crates);
    },
    update(dt) { clock += dt; },
  };
}
