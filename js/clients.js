// Quem compra na praia: as senhoras e os senhores em meia-lua, com as banheiras pousadas na areia, os homens dos carros, com a lona, e o gerente.
// Cheia a banheira, vêm duas senhoras: uma ajuda a outra a pô-la à cabeça, e ela leva-a.
import { createWorker } from './crew.js';
import { createSwarm } from './catch.js';
import { SHEET, createBasins, createSheets, plain } from './crates.js';
import { frontOf } from './market.js';
import { fuseParts } from './puppets.js';
import { buildTruck } from './truck.js';

const { PI } = Math;
export const CENTRE = [10.6, -5];            // meio da meia-lua, em areia seca, a partir da popa do dourado: m para terra e m para norte
export const MANAGER = [9.3, -5];
const ROWS = [3.2, 4.4];                     // m do meio a cada fila
const REACH = { each: 0.17, most: 1.25 };    // rad que cada um ocupa, para cada lado do meio
const MOST = 14;                             // na meia-lua, no máximo
const BEFORE = 0.85;                         // m de cada um à sua banheira, pousada à frente
const FISH = { basin: 26, sheet: 150 };      // peixes à vista em cada monte
const TURNS = 3;                             // quantos se mexem em cada imagem, à vez
const TRUCKS = [[12.7, 3.1], [13.4, 7.2]];   // carros, com a traseira para o mar, a norte do cabo
const TAIL = 3.4;                            // m do meio do carro até à porta de trás
const SHEET_OUT = 1.65;                      // m da porta de trás ao meio da lona
const HEAD_Y = 1.72;                         // m a que vai a banheira à cabeça
/** s de cada parte: chegarem as duas à banheira, erguê-la até à cabeça, e a que ajudou voltar ao lugar. */
const LIFT = { come: 0.9, raise: 1.4, back: 0.9, beside: 0.56 };
const AWAY = { pace: 1.35, metres: 11 };     // m/s e m a que a senhora se vai embora com o peixe

const LADIES = [
  { jacket: '#c8327a', cloth: '#1f7a5a', print: '#f0c23c', look: 0 },
  { jacket: '#f0ece0', cloth: '#b3361c', print: '#f3d9a0', look: 2 },
  { jacket: '#e9a21f', cloth: '#24477f', print: '#e8641f', look: 0 },
  { jacket: '#3f7fc0', cloth: '#7b3f8c', print: '#e9d36a', look: 2 },
  { jacket: '#2f8f4a', cloth: '#c23a22', print: '#f0ece0', look: 0 },
  { jacket: '#e05a4a', cloth: '#1b4f63', print: '#d9cfb4', look: 2 },
];
const MEN = [
  { jacket: '#d9cfb4', trousers: '#30343c', hat: '#22242a' },
  { jacket: '#2f7fb8', trousers: '#5a4a38', hat: '#c23a22' },
  { jacket: '#8f9676', trousers: '#262b38', hat: '#e9e3d2' },
];
const DRIVERS = [{ jacket: '#f0ece0', trousers: '#262b38', hat: '#1d2b45' }, { jacket: '#c9b27a', trousers: '#30343c', hat: '#7a2f22' }];
const TINTS = ['#d6322c', '#2f7fc8', '#e8b423', '#2f9a57', '#c9d0d4', '#8a4fb0', '#e8762c'];
const SHEET_TINTS = ['#2a62a8', '#d9792a'];

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, k) => a + (b - a) * k;
const pick = (seed) => {
  const r = Math.sin(seed * 78.2 + 1.7) * 43758.5453;
  return r - Math.floor(r);
};

/** Pano à cintura, até aos pés, com estampado em faixas. */
function wrapCloth(scene, holder, { cloth, print }) {
  const mesh = BABYLON.MeshBuilder.CreateCylinder('cloth', { diameterTop: 0.35, diameterBottom: 0.56, height: 0.8, tessellation: 14, subdivisions: 12, cap: BABYLON.Mesh.NO_CAP, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene);
  mesh.position.y = -0.38;
  mesh.scaling.z = 0.86;
  mesh.bakeCurrentTransformIntoVertices();
  const spots = mesh.getVerticesData('position');
  const [base, mark] = [cloth, print].map((hex) => BABYLON.Color3.FromHexString(hex).asArray());
  const colors = [];
  for (let i = 0; i < spots.length; i += 3) {
    const row = Math.round((spots[i + 1] + 0.78) / 0.0667);
    const around = Math.round(((Math.atan2(spots[i + 2], spots[i]) + PI) / (2 * PI)) * 14);
    colors.push(...(row === 1 || (row % 3 === 0 && (around + row) % 2) ? mark : base), 1);
  }
  mesh.setVerticesData('color', colors);
  mesh.parent = holder;
  mesh.isPickable = false;
  return mesh;
}

/** at(dx, dz): ponto da areia, [x, y, z], a partir da popa do dourado. */
export function createClients(scene, root, at) {
  const person = (outfit, wear, cloth = null) => {
    const body = createWorker(scene, root, outfit, { upright: true, wear: { bib: false, hood: false, shortSleeves: true, ...wear, simple: true } });
    const meshes = cloth ? [...body.meshes, wrapCloth(scene, body.holder, cloth)] : body.meshes;
    return { body, meshes };
  };
  // Em cada três, duas são senhoras.
  const ring = Array.from({ length: MOST }, (_, i) => {
    if (i % 3 === 2) return person('blue', MEN[Math.floor(i / 3) % MEN.length]);
    const lady = LADIES[(i - Math.floor(i / 3)) % LADIES.length];
    return person('orange', { jacket: lady.jacket, trousers: lady.cloth, hat: lady.cloth, look: lady.look }, lady);
  });
  const drivers = DRIVERS.map((wear) => person('blue', wear));
  const boss = person('bibBlue', { shortSleeves: false, jacket: '#f0ece0', trousers: '#2b3145', hat: '#d8b36a', brim: true });
  const all = [...ring, ...drivers, boss];
  const spans = [];
  let count = 0;
  for (const { meshes } of all) spans.push([count, count += meshes.length]);
  const fused = fuseParts(scene, 'yard-clients', all.flatMap(({ meshes }) => meshes), root);

  const basins = createBasins(scene, Array.from({ length: MOST }, (_, i) => TINTS[i % TINTS.length]));
  const sheets = createSheets(scene, SHEET_TINTS);
  const fish = createSwarm(scene, 'yard-fish', FISH.basin * MOST + FISH.sheet * TRUCKS.length);
  const book = BABYLON.MeshBuilder.CreateBox('notebook', { width: 0.3, height: 0.02, depth: 0.22 }, scene);
  book.material = plain(scene, 'notebook', '#f4efe0');
  book.isPickable = false;
  for (const mesh of [basins.mesh, sheets.mesh, fish.mesh, book]) mesh.parent = root;
  const trucks = TRUCKS.map(([dx, dz]) => {
    const truck = buildTruck(scene);
    const [rear, front] = [at(dx - 1.7, dz), at(dx + 1.75, dz)];
    truck.position.set(rear[0] + 1.7, (rear[1] + front[1]) / 2 + 0.01, rear[2]);
    truck.rotation.set(Math.atan2(rear[1] - front[1], 3.45), PI / 2, 0);
    truck.parent = root;
    return truck;
  });

  let people = []; // quem veio: { i, lady, spot, angle, turn, drop (a banheira dela), boxes, job }
  let lonas = [];  // uma por carro que compra: { mid, tilt, dumps }
  let work = null; // s desde o princípio da descarga
  let clock = 0;
  let turnOf = 0;

  /** Ponto à volta de quem está em spot, virado para turn: side para a direita dele, ahead para a frente. */
  const by = ([x, y, z], turn, side, up, ahead) => v3(x + side * Math.cos(turn) + ahead * Math.sin(turn), y + up, z - side * Math.sin(turn) + ahead * Math.cos(turn));

  function place({ body }, [x, y, z], turn) {
    body.face(turn);
    body.stand(x, y, z);
  }

  const flat = (from, to, k) => at(mix(from[0], to[0], k) - at.stern.x, mix(from[2], to[2], k) - at.stern.z); // de um ponto a outro, pela areia
  const headed = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]);

  /** Onde está a banheira, com que inclinação e se vai com alguém. */
  function basinOf(one) {
    const { drop, job } = one;
    const u = job && work !== null ? work - job.start : 0;
    if (u <= LIFT.come) return drop;
    const k = (u - LIFT.come) / LIFT.raise;
    if (k < 1) {
      const [up, over] = [smooth(clamp01(k / 0.5)), smooth(clamp01((k - 0.45) / 0.55))];
      const top = job.beside[1] + HEAD_Y;
      return [mix(drop[0], job.beside[0], over), mix(mix(drop[1], drop[1] + 1.15, up), top, over) + 0.22 * Math.sin(PI * over), mix(drop[2], job.beside[2], over)];
    }
    const { spot } = leaving(one, u - LIFT.come - LIFT.raise);
    return [spot[0], spot[1] + HEAD_Y, spot[2]];
  }
  /** A senhora a ir-se embora, s segundos depois de a ter à cabeça: volta ao seu lugar e segue para terra. */
  function leaving({ spot, angle, job }, s) {
    const first = Math.hypot(spot[0] - job.beside[0], spot[2] - job.beside[2]);
    const gone = s * AWAY.pace;
    if (gone < first) return { spot: flat(job.beside, spot, gone / first), turn: headed(job.beside, spot), out: false };
    const far = gone - first;
    return { spot: at(spot[0] - at.stern.x + far * Math.cos(angle), spot[2] - at.stern.z + far * Math.sin(angle)), turn: PI / 2 - angle, out: far > AWAY.metres };
  }
  /** Mãos na borda da banheira, de um lado e do outro de quem a segura. */
  const rim = (basin, turn, side) => v3(basin[0] + side * 0.27 * Math.cos(turn) - 0.16 * Math.sin(turn), basin[1] + 0.2, basin[2] - side * 0.27 * Math.sin(turn) - 0.16 * Math.cos(turn));

  /** Quem está a pegar numa banheira: a dona, ou a que a ajuda. Devolve falso se não está. */
  function lifting(one) {
    if (work === null) return false;
    const { i, spot, job } = one;
    const { body } = ring[i];
    const own = job && work >= job.start;
    const task = own ? one : people.find((other) => other.job?.helper === one && work >= other.job.start && work < other.job.start + LIFT.come + LIFT.raise + LIFT.back);
    if (!task) return false;
    const u = work - task.job.start;
    const beside = own ? job.beside : task.job.across;
    const basin = basinOf(task);
    const held = u - LIFT.come;
    const loose = (at0, turn) => [by(at0, turn, -0.27, 0.86, 0.08), by(at0, turn, 0.27, 0.86, 0.08)];
    if (held < 0) {
      const k = smooth(u / LIFT.come);
      const now = flat(spot, beside, k);
      const turn = k < 0.8 ? headed(spot, beside) : headed(beside, basin);
      place(ring[i], now, turn);
      body.reach(...loose(now, turn), 0.05);
    } else if (held < LIFT.raise) {
      const turn = headed(beside, task.drop);
      place(ring[i], beside, turn);
      body.reach(rim(basin, turn, -1), rim(basin, turn, 1), 0.75 * (1 - smooth(clamp01(held / (LIFT.raise * 0.5)))));
    } else if (own) {
      const { spot: now, turn, out } = leaving(one, held - LIFT.raise);
      if (out) body.holder.scaling.setAll(0);
      now[1] += 0.02 * Math.abs(Math.sin(work * 6));
      place(ring[i], now, turn);
      body.reach(by(now, turn, -0.3, HEAD_Y + 0.12, 0.04), by(now, turn, 0.27, 0.88, 0.1 + 0.12 * Math.sin(work * 6)), 0);
    } else {
      const k = smooth((held - LIFT.raise) / LIFT.back);
      const now = flat(beside, spot, k);
      const turn = k < 0.85 ? headed(beside, spot) : one.turn;
      place(ring[i], now, turn);
      body.reach(...loose(now, turn), 0.03);
    }
    one.moved = true;
    fused.sync(...spans[i]);
    return true;
  }

  /** mood: { heat, sour }: de 0 a 1, quanto disputam e quanto reclamam. */
  function pose(one, { heat, sour }) {
    if (lifting(one)) return;
    const { i, spot, turn } = one;
    const { body } = ring[i];
    if (one.moved) {
      one.moved = false;
      place(ring[i], spot, turn);
    }
    const t = clock * (1 + 0.3 * pick(i)) + i * 2.1;
    const keen = clamp01((Math.sin(t * 1.7) - 1 + 1.6 * heat) * 3); // de mão no ar
    const cross = clamp01((Math.sin(t * 1.3 + 1) - 1 + 1.6 * sour) * 3) * (1 - keen); // de mão à frente, a reclamar
    body.face(turn + 0.05 * Math.sin(t * 0.8) + 0.25 * cross * Math.sin(t * 2.3));
    const right = keen > 0 ? by(spot, turn, 0.24, mix(0.98, 1.85 + 0.06 * Math.sin(t * 9), keen), 0.3)
      : by(spot, turn, 0.27 + 0.12 * Math.sin(t * 5) * cross, mix(0.86, 1.25, cross), mix(0.08, 0.52, cross));
    // Umas de mão na anca, outras de braços caídos.
    const left = i % 3 === 1 ? by(spot, turn, -0.21, 1.0, 0.06) : by(spot, turn, -0.27, 0.86, 0.08);
    body.reach(left, right, 0.04 + 0.1 * keen);
    fused.sync(...spans[i]);
  }

  function driver(n, laid) {
    const { body } = drivers[n];
    const [dx, dz] = TRUCKS[n];
    const spot = at(dx - TAIL - 0.5, dz + 1.55);
    const turn = -PI * 0.72;
    place(drivers[n], spot, turn + 0.08 * Math.sin(clock * 0.7 + n));
    body.reach(by(spot, turn, -0.27, 0.86, 0.1), laid > 0 ? by(spot, turn, 0.3, 1.2 + 0.05 * Math.sin(clock * 4), 0.42) : by(spot, turn, 0.2, 1.05, 0.34), 0.03);
    fused.sync(...spans[MOST + n]);
  }

  /** speaking: de 0 a 1, com a mão a explicar o preço. */
  function manage(speaking) {
    const spot = at(...MANAGER);
    const turn = PI / 2;
    place(boss, spot, turn);
    const wave = Math.sin(clock * 6);
    boss.body.reach(by(spot, turn, -0.13, 1.1, 0.34), speaking > 0 ? by(spot, turn, 0.24 + 0.08 * wave, mix(1.1, 1.32, speaking) + 0.05 * Math.cos(clock * 5), 0.46) : by(spot, turn, 0.13, 1.1, 0.34), 0.08);
    fused.sync(...spans[MOST + DRIVERS.length]);
    book.position.copyFrom(by(spot, turn, -0.1, 1.13, 0.4));
    book.rotation.set(-0.35, turn, 0);
  }

  /** laid: parte da lona já estendida. */
  function drawGoods(laid) {
    basins.draw(Array.from({ length: MOST }, (_, i) => {
      const one = people[i];
      const gone = !one || (one.job && work !== null && ring[i].body.holder.scaling.x === 0);
      if (gone) return { at: [0, -50, 0] }; // cada uma com a sua cor
      const [x, y, z] = basinOf(one);
      return { at: [x, y + 0.01, z], turn: one.turn };
    }));
    const open = smooth(clamp01(laid));
    sheets.draw(lonas.map(({ mid, tilt }) => ({ at: [mid[0] + SHEET.depth * 0.5 * (1 - open), mid[1] + 0.03, mid[2]], turn: PI / 2, tilt, size: [1, mix(5, 1, open), mix(0.12, 1, open)] })));
  }

  /** O peixe nas banheiras e nas lonas, conforme o que já lá despejaram. */
  function drawFish() {
    let n = 0;
    const share = (dumps) => (work === null || !dumps?.length ? 0 : dumps.filter((time) => work >= time).length / dumps.length);
    for (const one of people) {
      if (ring[one.i].body.holder.scaling.x === 0) continue;
      const shown = Math.round(FISH.basin * share(one.dumps));
      const [x, y, z] = shown ? basinOf(one) : one.drop;
      for (let k = 0; k < shown; k++) {
        const [angle, far] = [k * 2.4, Math.sqrt((k + 0.5) / FISH.basin)];
        fish.put(n++, x + Math.cos(angle) * far * 0.14, y + 0.1 + 0.12 * (1 - far) * (shown / FISH.basin), z + Math.sin(angle) * far * 0.14, k * 1.9, 0.2 * Math.sin(k * 3), k * 0.7);
      }
    }
    for (const { mid, tilt, dumps } of lonas) {
      const part = share(dumps);
      const shown = Math.round(FISH.sheet * part);
      for (let k = 0; k < shown; k++) {
        const [angle, far] = [k * 2.4, Math.sqrt((k + 0.5) / FISH.sheet)];
        const [dx, dz] = [Math.cos(angle) * far * 1.15 - 0.1, Math.sin(angle) * far * 1.3];
        fish.put(n++, mid[0] + dx, mid[1] - dx * Math.tan(tilt) + 0.08 + 0.26 * part * (1 - far), mid[2] + dz, k * 1.9, 0.2 * Math.sin(k * 3), k * 0.7);
      }
    }
    fish.show(n);
    fish.flush();
  }

  return {
    /** many: quantos vieram; deals: [{ car, boxes }], quem vai levar peixe; carts: carros à espera. */
    gather(many, deals, carts) {
      const buyers = deals.filter(({ car }) => !car);
      const cars = deals.length - buyers.length;
      const here = Math.min(MOST, many - cars);
      const front = frontOf(here);
      const wide = Math.min(REACH.most, REACH.each * here);
      work = null;
      people = Array.from({ length: here }, (_, i) => {
        const row = Number(i >= front);
        const [nth, size] = row ? [i - front, here - front] : [i, front];
        const angle = size > 1 ? mix(-wide, wide, (nth + (row ? 0.5 : 0)) / (size - (row ? 0 : 1))) : 0;
        const out = (r) => at(CENTRE[0] + r * Math.cos(angle), CENTRE[1] + r * Math.sin(angle));
        return { i, lady: i % 3 !== 2, front: !row, spot: out(ROWS[row]), drop: out(ROWS[row] - BEFORE), angle, turn: -PI / 2 - angle, boxes: 0, dumps: [], job: null, moved: false };
      });
      // Compram senhoras da frente, espalhadas pela meia-lua.
      const near = people.filter(({ lady, front: first }) => lady && first);
      buyers.forEach(({ boxes }, n) => { near[Math.floor(((n + 0.5) * near.length) / buyers.length)].boxes = boxes; });
      lonas = Array.from({ length: cars }, (_, n) => {
        const [dx, dz] = [TRUCKS[n][0] - TAIL - SHEET_OUT, TRUCKS[n][1]];
        const [low, high] = [at(dx - SHEET.depth / 2, dz), at(dx + SHEET.depth / 2, dz)];
        const mid = at(dx, dz);
        mid[1] = Math.max(mid[1], (low[1] + high[1]) / 2);
        return { mid, tilt: -Math.atan2(high[1] - low[1], SHEET.depth), dumps: [] };
      });
      ring.forEach(({ body }, i) => {
        body.holder.scaling.setAll(i < here ? 1 : 0);
        if (i < here) place(ring[i], people[i].spot, people[i].turn);
        else fused.sync(...spans[i]);
      });
      drivers.forEach(({ body }, n) => body.holder.scaling.setAll(n < Math.max(cars, carts) ? 1 : 0));
      trucks.forEach((truck, n) => truck.setEnabled(n < Math.max(cars, carts)));
      for (const one of people) pose(one, { heat: 0, sour: 0 });
      drawFish();
    },
    /** Onde se despeja cada compra, por ordem: { car, at }; as dos carros, na lona. */
    drops(deals) {
      const buyers = people.filter(({ boxes }) => boxes);
      let [lady, car] = [0, 0];
      return deals.map((deal) => {
        if (!deal.car) return { car: false, at: buyers[lady++].drop };
        const { mid } = lonas[car++];
        return { car: true, at: at(mid[0] - 0.6 - at.stern.x, mid[2] - at.stern.z) };
      });
    },
    /** dumps: s de cada despejo, por compra. Marca quem ajuda quem; devolve s a que a última banheira já vai à cabeça. */
    schedule(deals, dumps) {
      const buyers = people.filter(({ boxes }) => boxes);
      let [lady, car] = [0, 0];
      deals.forEach((deal, i) => { (deal.car ? lonas[car++] : buyers[lady++]).dumps = dumps[i]; });
      const free = new Map(people.map((one) => [one, 0]));
      let last = 0;
      for (const one of [...buyers].sort((a, b) => a.dumps.at(-1) - b.dumps.at(-1))) {
        const ready = Math.max(one.dumps.at(-1) + 0.5, free.get(one)); // já com os rapazes a afastarem-se
        const wait = (other) => Math.max(ready, free.get(other));
        const cost = (other) => wait(other) * 10 + (other.boxes ? 4 : 0) + Math.abs(other.angle - one.angle);
        const helper = people.filter((other) => other !== one && other.lady && !other.job).sort((a, b) => cost(a) - cost(b))[0];
        const start = wait(helper);
        const side = helper.angle >= one.angle ? 1 : -1;
        const beside = (way) => at(one.drop[0] - at.stern.x - way * LIFT.beside * Math.sin(one.angle), one.drop[2] - at.stern.z + way * LIFT.beside * Math.cos(one.angle));
        one.job = { start, helper, beside: beside(-side), across: beside(side) };
        free.set(helper, start + LIFT.come + LIFT.raise + LIFT.back);
        last = Math.max(last, start + LIFT.come + LIFT.raise);
      }
      return last;
    },
    /** A descarga, com t segundos. */
    work(t) { work = t; },
    /** mood: ver pose, e laid: parte da lona já estendida. speaking: ver manage. */
    update(dt, mood, speaking) {
      clock += dt;
      for (let n = 0; n < Math.min(TURNS, people.length); n++) pose(people[turnOf++ % people.length], mood);
      if (work !== null) for (const one of people) lifting(one); // quem pega em peso mexe-se em todas as imagens
      DRIVERS.forEach((_, n) => driver(n, mood.laid));
      manage(speaking);
      drawGoods(mood.laid);
      if (work !== null) drawFish();
    },
  };
}
