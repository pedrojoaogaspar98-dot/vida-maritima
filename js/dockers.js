// Quem carrega: homens que andam, pegam em material a dois ou sozinhos, passam-no por cima da borda e o pousam no lugar.
// O que cada um faz escreve-se como uma lista de passos, numa função que pára em cada imagem (yield) e recebe os segundos que passaram.
// Ver loading.js, que diz o que se leva e para onde.
import { GOODS, turnsOf } from './cargo.js';
import { MONTADO } from './motor.js';

// m/s: com peso, de mãos vazias, e com uma coisa leve.
export const PACE = { heavy: 1.05, free: 1.9, light: 1.5, aboard: 1.1 };
const LIFT = 0.6;       // s a pegar do chão
const RAISE = 1.1;      // s a erguer até à borda
const SHARED = 0.6;     // s em que os quatro o seguram, por cima da borda
const OVER = 1.1;       // s da borda até por cima do lugar
const SETTLE = 1;       // s a pousar
const STEP = 0.56;      // m de uma passada
const SHORT = 1.5;      // com peso os passos são mais curtos, tantas vezes
const HOP = 0.8;        // s de um salto de um barco para outro
const QUEUE = 1.9;      // m: a menos disto do material que vai à frente, abranda-se
const DODGE = { near: 1.7, side: 0.75 }; // m: quem vai de mãos vazias desvia-se de quem traz peso
const { PI } = Math;

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const Lerp = (a, b, k) => BABYLON.Vector3.Lerp(a, b, k);
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
export const smooth = (t) => t * t * (3 - 2 * t);
export const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Um barco, ou a terra (root: null), como sítio onde se anda e se pousam coisas. heading(): para onde está virado. */
export const placeOf = (root, heading, groundAt) => ({
  root,
  heading,
  world: root ? (p) => BABYLON.Vector3.TransformCoordinates(p, root.computeWorldMatrix(true)) : (p) => v3(p.x, p.y ?? groundAt(p.x, p.z), p.z),
  local: root ? (p) => BABYLON.Vector3.TransformCoordinates(p, BABYLON.Matrix.Invert(root.computeWorldMatrix(true))) : (p) => p,
});

/** Espera estes segundos; fn recebe de 0 a 1. */
export function* during(seconds, fn) {
  let time = 0;
  while (time < seconds) {
    time += yield;
    fn?.(Math.min(1, time / seconds));
  }
}
/** Faz várias coisas ao mesmo tempo e espera por todas. */
export function* together(...list) {
  const left = new Set(list.map((script) => (script.next(), script)));
  while (left.size) {
    const dt = yield;
    for (const script of left) if (script.next(dt).done) left.delete(script);
  }
}
export function* until(done) { while (!done()) yield; }

/**
 * workers: os homens (createWorker), já fundidos numa malha; sync(): leva-os para o ecrã.
 * land: a terra (placeOf).
 */
export function createDockers(workers, land) {
  const men = workers.map((worker) => ({ worker, shown: false, on: land, at: v3(0, 0, 0), turn: 0, walked: null, seat: false, load: null, hop: 0, look: null, hands: null, lean: 0.04, aside: 0, free: false }));
  const loads = [];
  let tasks = [];

  // ---------- onde está cada coisa ----------
  const footOf = (man) => {
    if (man.on === land && man.aside) {
      const turn = man.turn;
      return land.world({ x: man.at.x + man.aside * Math.cos(turn), z: man.at.z - man.aside * Math.sin(turn) });
    }
    const p = man.on.world(man.at);
    p.y += man.hop;
    return p;
  };
  /** Material no lugar at de um sítio on, virado para turn (visto dele). */
  const fix = (load, on, at, turn = load.turn) => Object.assign(load, { on, at, turn, from: null, k: 1 });
  /** A base dele, no mundo. Entre dois sítios vai de um para o outro, também se os barcos se mexerem. */
  const baseOf = (load) => {
    const to = load.on.world(load.at);
    if (!load.from) return to;
    const from = load.from.on.world(load.from.at);
    const p = Lerp(from, to, load.k);
    p.y += load.arch * 4 * load.k * (1 - load.k);
    return p;
  };
  const yawOf = (load) => {
    const to = load.on.heading() + load.turn;
    if (!load.from) return to;
    const from = load.from.on.heading() + load.from.turn;
    return from + wrap(to - from) * load.k;
  };
  /** Leva-o daqui até outro sítio, com os homens a acompanhar. */
  function* shift(load, seconds, on, at, turn = load.turn, arch = 0) {
    load.from = { on: load.on, at: load.at, turn: load.turn };
    Object.assign(load, { on, at, turn, arch, k: 0 });
    yield* during(seconds, (k) => { load.k = smooth(k); });
    load.from = null;
    load.k = 1;
  }

  // ---------- andar ----------
  /** Caminho por pontos, com os cantos redondos. */
  function pathOf(on, points) {
    const line = points.map((p) => (p.y === undefined || p.y === null ? { x: p.x, z: p.z } : p));
    const lengths = [0];
    for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + flat(line[i - 1], line[i]));
    const length = lengths.at(-1);
    return {
      length,
      at(s) {
        let i = 1;
        while (i < line.length - 1 && lengths[i] < s) i++;
        const k = clamp((s - lengths[i - 1]) / Math.max(1e-6, lengths[i] - lengths[i - 1]), 0, 1);
        const [a, b] = [line[i - 1], line[i]];
        const p = { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
        if (a.y !== undefined) p.y = a.y + (b.y - a.y) * smooth(clamp(k * 1.6 - 0.3, 0, 1)); // um degrau sobe-se a meio
        return p;
      },
    };
  }
  const point = (on, p) => (on === land ? { x: p.x, z: p.z } : v3(p.x, p.y, p.z));

  /** Anda por estes pontos. hold: s a que pára antes do fim, enquanto free() não disser que pode. */
  function* walk(man, points, pace = PACE.free) {
    const path = pathOf(man.on, [man.at, ...points]);
    let s = 0;
    let walked = man.walked ?? 0;
    man.look = null;
    man.free = true;
    while (s < path.length) {
      const dt = yield;
      const step = Math.min(pace * dt, path.length - s);
      s += step;
      walked += step;
      const p = path.at(s);
      const ahead = path.at(Math.min(path.length, s + 0.25));
      if (flat(p, ahead) > 0.02) man.turn += wrap(Math.atan2(ahead.x - p.x, ahead.z - p.z) - man.turn) * (1 - Math.exp(-9 * dt));
      man.at = point(man.on, p);
      man.walked = walked;
    }
    man.walked = null;
    man.free = false;
  }

  /** Para que lado se desvia quem vai de mãos vazias: para a direita dele, de quem traz peso em sentido contrário. */
  function dodge(man, dt) {
    let want = 0;
    if (man.free && man.on === land) {
      const [sin, cos] = [Math.sin(man.turn), Math.cos(man.turn)];
      for (const load of loads) {
        if (!load.moving || load.by.includes(man)) continue;
        const [dx, dz] = [load.at.x - man.at.x, load.at.z - man.at.z];
        const [side, ahead] = [dx * cos - dz * sin, dx * sin + dz * cos];
        if (Math.abs(ahead) < DODGE.near && Math.abs(side) < 1.2) want = side > 0.3 ? -DODGE.side : DODGE.side;
      }
    }
    man.aside += (want - man.aside) * (1 - Math.exp(-5 * dt));
    if (!man.free && Math.abs(man.aside) < 0.02) man.aside = 0;
  }
  /** Vai alguém com peso logo à frente, para o mesmo lado? */
  const blocked = (load, x, z, yaw) => loads.some((other) => {
    if (other === load || !other.moving || Math.cos(other.yaw - yaw) < 0.3) return false;
    const [dx, dz] = [other.at.x - x, other.at.z - z];
    const far = Math.hypot(dx, dz);
    return far < QUEUE && dx * Math.sin(yaw) + dz * Math.cos(yaw) > far * 0.5;
  });

  /** Salta para outro sítio. */
  function* hop(man, on, at, turn = man.turn, seconds = HOP) {
    const [from, heading] = [man.on.local(footOf(man)), man.on.heading() + man.turn];
    const start = { on: man.on, at: from };
    man.walked = null;
    man.seat = false;
    const height = 0.35;
    yield* during(seconds, (k) => {
      const [a, b] = [start.on.world(start.at), on.world(at)];
      const p = Lerp(a, b, smooth(k));
      p.y = a.y + (b.y - a.y) * smooth(clamp(k * 1.5, 0, 1));
      man.on = on;
      man.at = on.local(p);
      man.hop = height * 4 * k * (1 - k);
      man.turn = wrap(heading + wrap(on.heading() + turn - heading) * k - on.heading());
    });
    Object.assign(man, { on, at, turn, hop: 0 });
  }

  // ---------- pegar e levar ----------
  /** Onde põe as mãos: no lado do material que lhe fica mais perto. */
  function gripsOf(man, load, feet) {
    const base = baseOf(load);
    const good = GOODS[load.kind];
    const size = load.size;
    if (load.grips) return load.grips(man, feet);
    const yaw = yawOf(load);
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const world = (x, z) => v3(base.x + x * cos + z * sin, base.y + good.grip * size, base.z - x * sin + z * cos);
    const [dx, dz] = [feet.x - base.x, feet.z - base.z];
    const [x, z] = [dx * cos - dz * sin, dx * sin + dz * cos];
    const [hx, hz] = good.half.map((n) => n * size);
    if (good.men === 1) { // ao colo, com uma mão de cada lado
      const facing = man.on.heading() + man.turn;
      return [-1, 1].map((side) => v3(base.x + side * (hx - 0.02) * Math.cos(facing), base.y + good.grip * size, base.z - side * (hx - 0.02) * Math.sin(facing)));
    }
    const [nx, nz] = [clamp(x, -hx, hx), clamp(z, -hz, hz)];
    const apart = 0.13 * size;
    const sides = Math.abs(x) - hx > Math.abs(z) - hz;
    return sides ? [world(nx, clamp(nz - apart, -hz, hz)), world(nx, clamp(nz + apart, -hz, hz))] : [world(clamp(nx - apart, -hx, hx), nz), world(clamp(nx + apart, -hx, hx), nz)];
  }

  const grab = (team, load) => {
    for (const man of team) Object.assign(man, { load, walked: null, hands: null });
    load.by = [...new Set([...load.by, ...team])];
  };
  const release = (team, load) => {
    for (const man of team) if (man.load === load) Object.assign(man, { load: null, look: null, lean: 0.04 });
    load.by = load.by.filter((man) => !team.includes(man));
  };

  /** Onde vai cada homem, visto do material e do rumo: lado a lado com um bidão no meio; à frente e atrás do que é comprido. */
  const formation = (load) => ({
    drum: [[-0.47, 0], [0.47, 0]],
    motor: [[0.42, 0.78], [0, -1.32]],
    generator: [[0, 0.74], [0, -0.74]],
    crate: [[0, 0.76], [0, -0.76]],
  })[load.kind] ?? [[0, -0.34 - 0.3 * Number(load.kind === 'hose')]];

  /** Levantam-no do chão, os dois ao mesmo tempo, e levam-no por terra até ao último ponto. ahead(): a quantos metros vai quem está à frente. */
  function* carry(team, load, points, free = null) {
    const good = GOODS[load.kind];
    const heavy = good.men > 1;
    const ground = (x, z) => land.world({ x, z }).y;
    const places = formation(load);
    const start = { x: load.at.x, z: load.at.z };
    const path = pathOf(land, [start, ...points]);
    const first = path.at(0.3);
    const gate = path.length - Math.min(path.length, flat(points.at(-2) ?? start, points.at(-1)) + 0.1); // à entrada da passagem espera-se pela vez
    let way = Math.atan2(first.x - start.x, first.z - start.z);
    const spot = (i, x, z, yaw) => {
      const [side, ahead] = places[i];
      return { x: x + side * Math.cos(yaw) + ahead * Math.sin(yaw), z: z - side * Math.sin(yaw) + ahead * Math.cos(yaw) };
    };
    // Cada um vai para o seu lado dele.
    const yaw0 = load.turn;
    const back = Math.abs(wrap(way - yaw0)) > PI / 2 && load.kind !== 'drum' ? PI : 0;
    yield* together(...team.map((man, i) => walk(man, [spot(i, start.x, start.z, yaw0 + back)], PACE.free)));
    grab(team, load);
    const from = load.at.y ?? ground(start.x, start.z);
    let high = from;
    yield* during(LIFT, (k) => { high = from + (ground(start.x, start.z) + good.carry - from) * smooth(k); load.at = v3(start.x, high, start.z); });
    let [s, yaw, walked] = [0, yaw0 + back, 0];
    load.turn = yaw - (load.kind === 'motor' ? 0 : back);
    const offset = load.turn - yaw;
    const pace = heavy ? PACE.heavy : PACE.light;
    load.moving = true;
    while (s < path.length) {
      const dt = yield;
      const wait = free && s >= gate && !free();
      const p = path.at(s);
      const ahead = path.at(Math.min(path.length, s + 0.7));
      if (flat(p, ahead) > 0.05) way = Math.atan2(ahead.x - p.x, ahead.z - p.z);
      yaw += clamp(wrap(way - yaw), -1.5 * dt, 1.5 * dt);
      load.yaw = yaw;
      const held = !wait && blocked(load, load.at.x, load.at.z, yaw);
      const step = wait || held ? 0 : Math.min(pace * dt * Math.max(0.25, Math.cos(wrap(way - yaw))), path.length - s);
      s += step;
      walked += step;
      const bob = wait || held ? 0 : 0.014 * Math.abs(Math.sin((walked * PI * (heavy ? SHORT : 1)) / STEP)); // os dois ao mesmo ritmo
      const q = path.at(s);
      load.turn = yaw + offset;
      const spots = team.map((_, i) => spot(i, q.x, q.z, yaw));
      // Vai à altura do meio deles, para não bater no chão a subir ou a descer.
      const level = spots.reduce((sum, at) => sum + ground(at.x, at.z), 0) / spots.length;
      load.at = v3(q.x, level + good.carry + bob, q.z);
      team.forEach((man, i) => Object.assign(man, { at: spots[i], turn: yaw, walked: wait || held ? null : walked * (heavy ? SHORT : 1), lean: heavy ? 0.3 : 0.06 }));
    }
    for (const man of team) man.walked = null;
    load.moving = false;
  }

  /** O motor de um barco (motor.js) como material: aqui só se diz onde está o meio dele e como vai virado (pose, ver turnsOf). */
  function addMotor(motor, on, at, turn, pose = 'level') {
    const spin = (place, yaw, to) => {
      const q = BABYLON.Quaternion.RotationYawPitchRoll(yaw, 0, 0).multiply(to);
      return place.root ? BABYLON.Quaternion.FromRotationMatrix(place.root.getWorldMatrix().getRotationMatrix()).multiply(q) : q;
    };
    const load = {
      kind: 'motor', node: null, size: motor.size, on, at, turn, from: null, k: 1, arch: 0, by: [], placed: false,
      put(base) {
        if (motor.state === MONTADO) return;
        const to = spin(load.on, load.turn, load.pose);
        load.quat = load.from ? BABYLON.Quaternion.Slerp(spin(load.from.on, load.from.turn, load.was), to, load.k) : to;
        motor.lay(motor.state, null, base, load.quat);
      },
      grips(man, feet) {
        const base = baseOf(load);
        const axis = v3(0, 1, 0).applyRotationQuaternion(load.quat ?? load.pose);
        const up = Math.abs(axis.y) > 0.6;
        const t = up ? 0.5 : clamp((feet.x - base.x) * axis.x + (feet.z - base.z) * axis.z, -1.05, 0.8) * motor.size;
        const p = base.add(axis.scale(t));
        const out = v3(feet.x - p.x, 0, feet.z - p.z);
        out.normalize().scaleInPlace(0.2);
        const along = up ? v3(out.z, 0, -out.x).scale(0.6) : axis.scale(0.16);
        return [p.add(out).subtract(along), p.add(out).add(along)].map((hand) => hand.addInPlaceFromFloats(0, -0.06, 0));
      },
    };
    load.pose = load.was = turnsOf()[pose];
    loads.push(load);
    return load;
  }
  /** Leva o motor daqui até at, a virá-lo pelo caminho. */
  function* tilt(load, seconds, on, at, pose, turn = 0) {
    load.was = load.pose;
    load.pose = turnsOf()[pose];
    yield* shift(load, seconds, on, v3(...at), turn);
    load.was = load.pose;
  }

  /**
   * Passa o material por cima da borda e pousa-o. givers: quem o tem; takers: quem o recebe (os mesmos, se o pousam eles do lado de fora).
   * over: { on, at } por cima da borda; path: pontos seguintes, em on, o último já no lugar; turn: para onde fica virado. after: o que fazem os que o largaram, logo a seguir.
   */
  function* hand(load, givers, takers, over, { on, path, turn }, after = null) {
    const same = givers === takers;
    yield* shift(load, RAISE, over.on, over.at, over.turn ?? turn);
    if (!same) {
      grab(takers, load);
      yield* during(SHARED);
      release(givers, load);
      after?.();
    }
    const steps = path.length;
    for (let i = 0; i < steps; i++) yield* shift(load, i === steps - 1 && steps > 1 ? SETTLE : OVER / Math.max(1, steps - 1), on, v3(...path[i]), turn);
    yield* during(0.3);
    release(same ? givers : takers, load);
    load.placed = true;
  }

  /** Vão para os postos de onde o recebem ou o dão. */
  function* post(team, on, spots, pace = PACE.aboard) {
    yield* together(...team.map((man, i) => (function* go() {
      const at = v3(...spots[i]);
      man.seat = false;
      if (man.on !== on) yield* hop(man, on, at);
      else if (flat(man.at, at) > 0.05 || Math.abs(man.at.y - at.y) > 0.05) yield* walk(man, [at], pace);
      man.at = at;
    })()));
  }

  // ---------- desenhar ----------
  function drawMan(man) {
    const { worker } = man;
    if (!man.shown) return worker.holder.scaling.setAll(0);
    worker.holder.scaling.setAll(1);
    const feet = footOf(man);
    if (man.seat) {
      const facing = man.on.heading() + man.turn;
      worker.rest(feet.x, feet.y, feet.z, facing);
      if (man.hands) worker.reach(...man.hands(feet, facing), 0.5);
      return undefined;
    }
    const target = man.load ? baseOf(man.load) : man.look ? man.look() : null;
    if (target && man.walked === null && flat(target, feet) > 0.12) {
      const aim = Math.atan2(target.x - feet.x, target.z - feet.z) - man.on.heading();
      man.turn += wrap(aim - man.turn) * 0.25;
    }
    const facing = man.on.heading() + man.turn;
    worker.sit(false);
    worker.face(facing);
    worker.stand(feet.x, feet.y, feet.z);
    worker.walk(man.walked);
    const right = v3(Math.cos(facing), 0, -Math.sin(facing));
    let hands = man.load ? gripsOf(man, man.load, feet) : man.hands?.(feet, facing);
    if (!hands) {
      const swing = man.walked === null ? 0 : 0.2 * Math.sin((man.walked / STEP) * PI);
      hands = [-1, 1].map((side) => v3(feet.x + side * 0.27 * right.x + (0.08 - side * swing) * Math.sin(facing), feet.y + 0.86, feet.z + side * 0.27 * right.z + (0.08 - side * swing) * Math.cos(facing)));
    } else hands.sort((a, b) => (a.x - b.x) * right.x + (a.z - b.z) * right.z);
    return worker.reach(...hands, man.lean);
  }

  return {
    men,
    loads,
    land,
    fix,
    baseOf,
    yawOf,
    shift,
    walk,
    hop,
    carry,
    hand,
    post,
    grab,
    release,
    footOf,
    addMotor,
    tilt,
    /** Material novo: node é o modelo e put(base, rumo) põe-no; size: tamanho face ao normal. */
    add(kind, on, at, turn, { node = null, size = 1, put = null, grips = null } = {}) {
      const load = { kind, node, size, on, at, turn, from: null, k: 1, arch: 0, by: [], placed: false, grips, put };
      node?.scaling.setAll(size);
      loads.push(load);
      return load;
    },
    /** Põe um homem num sítio, parado. */
    set(man, on, at, turn = 0, seat = false) {
      Object.assign(man, { shown: true, on, at: on === land ? { x: at[0], z: at[1] } : v3(...at), turn, seat, walked: null, load: null, hop: 0, look: null, hands: null, lean: 0.04, aside: 0, free: false });
    },
    hide(man) { Object.assign(man, { shown: false, load: null }); },
    /** Começa uma lista de passos, ao mesmo tempo que as outras. */
    run(script) {
      script.next();
      tasks.push(script);
      return script;
    },
    get busy() { return tasks.length > 0; },
    clear() { tasks = []; },
    update(dt) {
      let left = dt;
      while (left > 1e-4) {
        const step = Math.min(0.06, left);
        left -= step;
        for (const man of men) dodge(man, step);
        for (const script of [...tasks]) if (script.next(step).done) tasks = tasks.filter((other) => other !== script);
      }
    },
    /** people: também os homens; senão, só o material. */
    draw(people = true) {
      for (const load of loads) {
        const base = baseOf(load);
        const yaw = yawOf(load);
        if (load.put) load.put(base, yaw, load);
        else {
          load.node.position.copyFrom(base);
          const tilt = load.by.length || load.on === land ? null : load.on.root;
          if (tilt) { // pousado, balança com o barco
            load.node.rotationQuaternion = BABYLON.Quaternion.FromRotationMatrix(tilt.getWorldMatrix().getRotationMatrix()).multiply(BABYLON.Quaternion.RotationYawPitchRoll(load.turn, 0, 0));
          } else {
            load.node.rotationQuaternion = null;
            load.node.rotation.set(0, yaw, 0);
          }
        }
      }
      if (people) men.forEach(drawMan);
    },
  };
}
