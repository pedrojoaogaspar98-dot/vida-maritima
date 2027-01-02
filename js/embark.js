// O embarque de cada dia: os rabuteiros e os homens empurram a cuba só até ela flutuar; os homens saltam para dentro, os rabuteiros voltam para a areia e o chateiro
// leva-os à ginga, primeiro o lancheiro ao dourado e depois os outros à arte. Só se constrói no primeiro embarque.
// Quando o motor da arte está na lobá, vai com eles: deitado no meio da cuba, passado a braços para a arte e montado com um toque. No fim da semana, ao contrário.
import { MOTOR_MOUNT, boatMaterials } from './arte.js';
import { createWorker } from './crew.js';
import { play } from './effects.js';
import { A_CARREGAR, CUBA, LOBA, MONTADO } from './motor.js';
import { fuseParts } from './puppets.js';
import { createRope, hang } from './ropes.js';
import { SHOREMEN } from './shoremen.js';

const FLOATS = -0.42;  // m do fundo onde a cuba já flutua com todos: daí para fora já se ginga
const OFF = 7;        // m que se veem à ginga, a sair da beira
const WAY = 15;       // m que se veem, à ginga, até encostar
const LOAD = 0.375;   // t de gente a bordo da cuba
const MOTOR = 0.08;   // t do motor
const TAP_RANGE = 90; // px à volta do motor
const OUTFITS = ['orange', 'bibBlue', 'blue', 'bibOrange', 'orange'];
const HATS = ['#e9e3d2', '#d9a322', '#2f8f4a', '#b3261e', '#22242a'];
// Nas medidas da cuba: x e z de cada homem a empurrar e, depois, a bordo. O primeiro é o lancheiro.
const PUSHING = [[-1.2, -0.9], [1.2, -0.9], [-1.26, 0.1], [1.26, 0.1], [1.22, 1.1]];
// Os rabuteiros: três à popa e três dos lados, por ordem de quem vai de que lado.
const SHOVING = [[-0.6, -2.95], [0, -2.95], [0.6, -2.95], [-1.24, -1.85], [1.24, -1.85], [-1.24, 1.1]];
const STERN = -2.42;            // m: a popa da cuba, onde põem as mãos
const BACK = { after: 0.7, pace: 1.5 }; // s a ver a cuba ir e m/s a voltar para a areia
const HAULERS = [[1.5, -0.3], [2.15, 0.3], [2.8, -0.3]]; // no regresso, os que aguentam o cabo da proa: m para terra, desde a cuba em seco, e para o lado
// O lancheiro ao meio do banco e os outros nas bordas, dois de cada lado, para ela ir direita.
const ABOARD = [['bench', 0], [-1, -0.1], [1, -0.1], [-1, -0.75], [1, -0.75]]; // -1 e 1: as bordas

const SCENES = {
  push: { seconds: 4.5, words: 'Os rabuteiros ajudam a empurrar a cuba.' },
  off: { seconds: 4, words: 'Já flutua: saltam para dentro e o chateiro ginga.' },
  dourado: { seconds: 6.5, side: 2.32, words: 'O chateiro leva o lancheiro ao dourado.' },
  board: { seconds: 2.5, side: 2.32, words: 'O lancheiro já está no dourado.' },
  arte: { seconds: 7.5, side: 2.72, words: 'O chateiro leva os homens até à arte.' },
  // Só quando o motor vai ou vem. Estas veem-se da popa.
  carry: { seconds: 6.5, words: 'Dois homens passam o motor para a arte.' },
  mount: { seconds: Infinity, words: 'Toca no motor para o montar na popa.', same: true },
  lower: { seconds: 1.6, words: 'O motor encaixa na popa.', same: true },
  lift: { seconds: 1.6, words: 'Dois homens tiram o motor da popa.' },
  unload: { seconds: 6.5, words: 'Passam o motor para a cuba.', same: true },
  leave: { seconds: 4, words: 'O chateiro leva o motor para terra.', same: true },
  land: { seconds: 4, words: 'A cuba chega à areia com o motor.' },
};
const ALONGSIDE = { side: 2.72, ahead: -3.6 }; // onde a cuba encosta à arte com o motor: ao pé da popa
// Deitado de lado ao meio da cuba, com a tampa para a popa e a coluna por baixo do banco.
const ABOARD_WITH_MOTOR = [['bench', 0], [-1, -0.05], [1, -0.05], [-0.95, 1.15], [0.95, 1.15]];
const LYING = [0, 0.4, 0];
const CARRIERS = [1, 2];        // os dois que o seguram e o passam
const GRIPS = [0.5, -0.88];     // m ao longo do motor, da tampa à coluna: onde pega cada um
const ON_DECK = { half: 0.52, z: -4.18, y: 0.89 }; // onde ficam, na popa da arte, um de cada lado do motor
const HOVER = 0.55;             // m acima do encaixe, antes de descer

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const smooth = (t) => t * t * (3 - 2 * t);
const $ = (id) => document.getElementById(id);
/** Um ponto visto de um barco. */
const seenFrom = ({ position, heading }, side, ahead) => {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return { x: position.x + side * cos + ahead * sin, z: position.z - side * sin + ahead * cos };
};

/** spot: onde a cuba está na areia. onCut: mudou a cena. */
export function createEmbark({ scene, boat, motor, dourado, tow, spot, groundAt, onCut }) {
  const [panel, title, list, hint, skip] = ['loba', 'loba-title', 'loba-list', 'loba-hint', 'btn-skip'].map($);
  let crowd = null;
  let men = [];
  let shore = [];     // os rabuteiros
  let line = null;    // o cabo que aguentam no regresso
  let cuba = null;    // a que os leva
  let current = null; // cena de agora
  let scenes = [];
  let then = null;
  let time = 0;
  let wet = false;    // a cuba já tocou na água
  let ends = MONTADO; // onde fica o motor no fim
  let reach = 0;      // m que a empurram: até o fundo dar para flutuar
  while (groundAt(...Object.values(along(reach))) > FLOATS) reach += 0.1;

  /** A cuba a tantos metros da areia, a direito para o mar. */
  function along(run) { return { x: spot.x + Math.sin(spot.heading) * run, z: spot.z + Math.cos(spot.heading) * run }; }

  function furnish() {
    const frame = new BABYLON.TransformNode('embark-frame', scene); // na origem: as medidas são as do mundo
    men = OUTFITS.map((outfit, i) => createWorker(scene, frame, outfit, { walks: true, wear: { simple: true, hat: HATS[i] } }));
    shore = SHOREMEN.map(({ outfit, wear }) => createWorker(scene, frame, outfit, { walks: true, wear }));
    crowd = fuseParts(scene, 'embark-crew', [...men, ...shore].flatMap((man) => man.meshes), null);
    line = createRope(scene, boatMaterials(scene).rope, 0.03);
  }

  function place(man, feet, turn, hands, lean) {
    man.holder.scaling.setAll(1);
    man.face(turn);
    man.stand(feet.x, feet.y, feet.z);
    man.reach(...hands, lean);
  }
  const hide = (man) => man.holder.scaling.setAll(0);

  /** A empurrar, com as mãos na borda e os pés na areia ou na água. */
  function drawPush(run) {
    const matrix = cuba.root.computeWorldMatrix(true);
    men.forEach((man, i) => {
      const [x, z] = PUSHING[i];
      const at = seenFrom({ position: cuba, heading: cuba.heading }, x, z);
      man.sit(false);
      man.walk(run > 0.05 && run < reach - 0.3 ? run + i * 0.17 : null);
      const hands = [0.12, 0.5].map((on) => BABYLON.Vector3.TransformCoordinates(v3(Math.sign(x) * cuba.seats.edge, 0.72, z + on), matrix));
      place(man, { ...at, y: groundAt(at.x, at.z) }, cuba.heading - Math.sign(x) * 0.35, x < 0 ? hands.reverse() : hands, 0.3);
    });
  }

  /** Os rabuteiros a empurrar; gone: s desde que ela flutua, com eles a ficar e depois a voltar para a areia. */
  function drawShove(run, gone = 0) {
    const hull = { position: along(run), heading: spot.heading };
    const matrix = cuba.root.computeWorldMatrix(true);
    const walked = Math.max(0, gone - BACK.after) * BACK.pace;
    shore.forEach((man, i) => {
      const [x, z] = SHOVING[i];
      const from = seenFrom(hull, x, z);
      const spread = Math.min(1, walked / 3) * x * 0.8; // abrem um pouco, para não irem uns em cima dos outros
      const at = { x: from.x - Math.sin(spot.heading) * walked + Math.cos(spot.heading) * spread, z: from.z - Math.cos(spot.heading) * walked - Math.sin(spot.heading) * spread };
      const feet = { ...at, y: groundAt(at.x, at.z) };
      man.sit(false);
      if (gone > 0) {
        man.walk(walked > 0 ? walked + i * 0.13 : null);
        const turn = spot.heading + (walked > 0 ? Math.PI : 0);
        const swing = walked > 0 ? 0.2 * Math.sin((walked / 0.56) * Math.PI) : 0;
        const hand = (side, ahead) => { const p = seenFrom({ position: at, heading: turn }, side, ahead); return v3(p.x, feet.y + 0.88, p.z); };
        return place(man, feet, turn, [hand(-0.27, 0.1 + swing), hand(0.27, 0.1 - swing)], 0.06);
      }
      man.walk(run > 0.05 && run < reach - 0.3 ? run + i * 0.21 : null);
      const astern = z < STERN;
      const hands = astern ? [v3(x - 0.17, 0.74, STERN), v3(x + 0.17, 0.74, STERN)] : [0.12, 0.5].map((on) => v3(Math.sign(x) * cuba.seats.edge, 0.72, z + on));
      if (!astern && x < 0) hands.reverse();
      return place(man, feet, cuba.heading - (astern ? 0 : Math.sign(x) * 0.35), hands.map((hand) => BABYLON.Vector3.TransformCoordinates(hand, matrix)), astern ? 0.5 : 0.3);
    });
  }

  /** No regresso: três aguentam o cabo da proa e puxam a cuba para a areia. */
  function drawHaul() {
    const bow = BABYLON.Vector3.TransformCoordinates(cuba.bow, cuba.root.computeWorldMatrix(true));
    const inland = spot.heading + Math.PI;
    const heave = 0.07 * Math.sin(time * 5);
    const point = (far, side) => {
      const { x, z } = seenFrom({ position: spot, heading: inland }, side, far);
      return v3(x, groundAt(x, z), z);
    };
    const held = (far) => point(far, 0).add(v3(0, 0.92, 0));
    shore.forEach((man, i) => {
      if (!HAULERS[i]) return hide(man);
      const [far, side] = HAULERS[i];
      man.sit(false);
      man.walk(null);
      return place(man, point(far + heave, side), inland + Math.PI, [held(far - 0.5 + heave), held(far - 0.2 + heave)], 0.06 - heave);
    });
    const first = held(HAULERS[0][0] - 0.5);
    const end = HAULERS.at(-1)[0];
    const after = [0.7, 1.4, 2.1].map((m) => first.add(held(HAULERS[0][0] - 0.5 + m).subtract(first)));
    line.draw([...hang(bow, first, BABYLON.Vector3.Distance(bow, first) * 1.01, (x, z) => Math.max(0, groundAt(x, z))), ...after, ...[[0.15, 0.8], [0.32, 0.5], [0.45, 0.2], [0.65, 0.05], [1, 0.05], [1.5, 0.05]].map(([m, up], i) => point(end + m, 0.06 * i).add(v3(0, up, 0)))]);
    line.show(true);
  }

  /** Sentados na cuba, virados para dentro. from: o primeiro que ainda lá vai. */
  function drawAboard(from) {
    const matrix = cuba.root.computeWorldMatrix(true);
    men.forEach((man, i) => {
      if (i < from) return hide(man);
      const { bench, benchZ, rail, edge } = cuba.seats;
      if (motor.state === A_CARREGAR && CARRIERS.includes(i)) return; // andam com o motor
      const heavy = motor.state === CUBA || motor.state === A_CARREGAR;
      const [x, z] = (heavy ? ABOARD_WITH_MOTOR : ABOARD)[i];
      const [at, turn] = x === 'bench' ? [v3(z, bench, benchZ), Math.PI] : [v3(x * edge, rail, z), x < 0 ? Math.PI / 2 : -Math.PI / 2];
      const seat = BABYLON.Vector3.TransformCoordinates(at, matrix);
      man.holder.scaling.setAll(1);
      man.rest(seat.x, seat.y, seat.z, cuba.heading + turn);
      if (motor.state !== CUBA || !CARRIERS.includes(i)) return;
      // Seguram-no, um de cada lado.
      const hands = [-0.24, 0.04].map((on) => BABYLON.Vector3.TransformCoordinates(v3(Math.sign(x) * 0.12, 0.52, z + on), matrix));
      man.reach(...(x < 0 ? hands.reverse() : hands), 0.7);
    });
  }

  const axes = (x, y, z) => BABYLON.Quaternion.RotationQuaternionFromAxis(v3(...x), v3(...y), v3(...z));
  let turns = null; // como o motor vai virado: deitado na cuba, atravessado, por cima da popa e em pé
  const facing = () => (turns ??= {
    cuba: axes([0, 1, 0], [0, 0, -1], [-1, 0, 0]), across: axes([0, 0, 1], [-1, 0, 0], [0, -1, 0]),
    astern: axes([1, 0, 0], [0, 0, 1], [0, -1, 0]), upright: BABYLON.Quaternion.Identity(),
  });
  const stowed = () => motor.lay(CUBA, cuba.root, v3(...LYING), facing().cuba);

  /**
   * O motor nos braços de dois homens. over: de 0, na cuba, a 1, por cima do encaixe da popa; down: de 0 a 1, a descer para ele.
   * Contas nas medidas da arte.
   */
  function drawCarry(over, down, dt) {
    const { cuba: flat, across, astern, upright } = facing();
    const world = boat.root.computeWorldMatrix(true);
    const inArte = (p) => BABYLON.Vector3.TransformCoordinates(p, BABYLON.Matrix.Invert(world));
    const from = inArte(BABYLON.Vector3.TransformCoordinates(v3(...LYING), cuba.root.computeWorldMatrix(true)));
    const floor = inArte(BABYLON.Vector3.TransformCoordinates(v3(0, 0.05, 0), cuba.root.getWorldMatrix())).y;
    const [mx, my, mz] = MOTOR_MOUNT;
    const stops = [
      [0, from, flat], [0.2, from.add(v3(0, 0.62, 0)), flat], [0.58, v3(1.2, 1.78, -3.7), across],
      [0.8, v3(0, 1.85, -3.75), astern], [1, v3(mx, my + HOVER, mz - 0.4), upright],
    ];
    const next = Math.max(1, stops.findIndex(([at]) => at >= over));
    const [[a, p, q], [b, p2, q2]] = [stops[next - 1], stops[next]];
    const k = smooth((over - a) / (b - a));
    const at = BABYLON.Vector3.Lerp(p, p2, k);
    at.y -= HOVER * smooth(down);
    const turn = BABYLON.Quaternion.Slerp(q, q2, k);
    const spin = BABYLON.Quaternion.FromRotationMatrix(world.getRotationMatrix());
    motor.lay(A_CARREGAR, null, BABYLON.Vector3.TransformCoordinates(at, world), spin.multiply(turn));

    // Os homens: cada um na sua ponta, enquanto ele vai deitado; um de cada lado, com ele em pé por cima da popa.
    const along = v3(0, 1, 0).applyRotationQuaternion(turn);
    const beside = smooth(Math.max(0, Math.min(1, (over - 0.58) / 0.22)));
    CARRIERS.forEach((who, i) => {
      const man = men[who];
      const side = i ? 1 : -1;
      const hold = at.add(along.scale(GRIPS[i]));
      const feet = v3(hold.x + (side * ON_DECK.half - hold.x) * beside, 0, hold.z + (ON_DECK.z - hold.z) * beside);
      const [deck, rail] = [smooth(clamp01((1.75 - feet.x) / 0.45)), Math.max(0, 1 - Math.abs(feet.x - 1.3) / 0.4)];
      feet.y = floor + (ON_DECK.y - floor) * deck + 0.3 * rail; // passa por cima da borda
      const body = at.add(along.scale(beside * 0.55));
      const look = v3(body.x - feet.x, 0, body.z - feet.z).normalize();
      const right = v3(look.z, 0, -look.x); // à direita dele
      const grip = BABYLON.Vector3.Lerp(hold, v3(body.x + side * 0.24, body.y - 0.1, body.z), beside);
      const hands = [-1, 1].map((n) => BABYLON.Vector3.TransformCoordinates(grip.add(right.scale(n * 0.17)), world));
      const last = steps[i];
      if (last && dt) steps[i].walked += Math.hypot(feet.x - last.x, feet.z - last.z);
      steps[i] = { x: feet.x, z: feet.z, walked: last?.walked ?? 0 };
      const moving = last && Math.hypot(feet.x - last.x, feet.z - last.z) > 0.15 * dt;
      man.sit(false);
      man.walk(moving ? steps[i].walked : null);
      place(man, BABYLON.Vector3.TransformCoordinates(feet, world), boat.heading + Math.atan2(look.x, look.z), hands, 0.1);
    });
  }
  const steps = [null, null]; // onde cada um pôs os pés e quanto já andou

  /** O barco a que a cuba encosta nesta cena. */
  const host = () => (current === 'dourado' || current === 'board' ? dourado : boat);
  const astern = () => /^(carry|mount|lower|lift|unload|leave)$/.test(current) || (current === 'arte' && motor.state === CUBA);
  const berth = () => (astern() ? ALONGSIDE : SCENES[current]);

  /** Encosta a estibordo, vinda da popa. */
  function rowIn(k, dt) {
    const { side, ahead = -0.9 } = berth();
    const left = WAY * (1 - smooth(k) * 0.5 - k * 0.5);
    const { heading } = host();
    Object.assign(cuba, seenFrom(host(), side + left * 0.12, ahead - left), { heading: heading - 0.12 * Math.min(1, left / 5) });
    cuba.stroke += dt * (k < 1 ? 4.4 : 0.9);
    cuba.scull(cuba.stroke);
  }

  function enter(name) {
    current = name;
    time = 0;
    hint.textContent = SCENES[name].words;
    if (name === 'push') cuba.scull(null);
    if (name !== 'push' && name !== 'off' && name !== 'land') shore.forEach(hide);
    if (name === 'carry' || name === 'lift') {
      motor.to(A_CARREGAR);
      steps.fill(null);
      drawCarry(name === 'lift' ? 1 : 0, name === 'lift' ? 1 : 0, 0);
    }
    motor.shine(name === 'mount'); // só aqui se lhe pode tocar
    if (name === 'board') dourado.board();
    else if (!SCENES[name].same) onCut();
  }

  /** O que muda ao acabar uma cena. */
  function leave(name) {
    if (name === 'lower') motor.to(MONTADO);
    else if (name === 'land') motor.to(LOBA);
    else if (name === 'unload') {
      motor.to(CUBA);
      stowed();
    }
  }

  // Montar o motor: um toque nele, quando está por cima da popa.
  $('game').addEventListener('pointerup', (e) => {
    if (current !== 'mount') return;
    const { clientWidth, clientHeight } = e.target;
    const camera = scene.activeCamera;
    const p = BABYLON.Vector3.Project(motor.centre, BABYLON.Matrix.IdentityReadOnly, camera.getTransformationMatrix(), camera.viewport.toGlobal(clientWidth, clientHeight));
    if (Math.hypot(p.x - e.clientX, p.y - e.clientY) < TAP_RANGE) enter(scenes.shift());
  });

  function finish() {
    current = null;
    crowd?.mesh.setEnabled(false);
    line?.show(false);
    panel.hidden = skip.hidden = true;
    list.hidden = false;
    if (cuba) cuba.load = 0;
    motor.reach(ends);
    if (ends === LOBA) tow.part(); // a cuba fica na areia; a arte e o dourado, sem ninguém
    else {
      dourado.board();
      boat.people(true);
      tow.gather();
    }
    then();
  }

  /** Abre a cena, com a cuba de terra. */
  function open(next, name, words) {
    if (!crowd) furnish();
    then = next;
    cuba = tow.ferry();
    cuba.load = 0;
    crowd.mesh.setEnabled(true);
    title.textContent = name;
    list.hidden = true;
    panel.hidden = skip.hidden = false;
    scenes = words;
  }
  skip.addEventListener('click', () => {
    if (!current) return;
    finish();
    onCut();
  });

  return {
    get open() { return Boolean(current); },
    /** next: o que vem a seguir, com todos a bordo. */
    start(next) {
      wet = false;
      ends = MONTADO;
      if (!tow.ferries) { // esta rapa não tem cuba nenhuma: não se mostra a dos outros
        then = next;
        return finish();
      }
      open(next, 'Embarque', dourado.anchored && !dourado.small ? ['push', 'off', 'dourado', 'board', 'arte'] : ['push', 'off', 'arte']);
      // Se o motor está em terra, nunca se vai sem ele.
      if (motor.state === LOBA) {
        motor.to(CUBA);
        stowed();
        scenes.push('carry', 'mount', 'lower');
      }
      return enter(scenes.shift());
    },
    /** Fim da semana: o motor sai da arte e vem para terra. next: o que vem a seguir. */
    fetch(next) {
      if (motor.state !== MONTADO) return next();
      ends = LOBA;
      if (!tow.ferries) {
        then = next;
        return finish();
      }
      open(next, 'Regresso', ['lift', 'unload', 'leave', 'land']);
      Object.assign(cuba, seenFrom(boat, ALONGSIDE.side, ALONGSIDE.ahead), { heading: boat.heading });
      return enter(scenes.shift());
    },
    /** Onde o mar tem de estar mais bem desenhado. */
    get focus() { return cuba.root.position; },
    view() {
      if (current === 'land') return { eye: [spot.x + 2, 3.8, spot.z + 11.5], aim: [spot.x + (cuba.x - spot.x) * 0.3, 0.6, spot.z + (cuba.z - spot.z) * 0.3] }; // para se ver quem aguenta o cabo
      if (current === 'push' || current === 'off') return { eye: [cuba.x + 5.5 + (cuba.x - spot.x) * 0.25, 3.7, cuba.z + 7.5], aim: [cuba.x - 3, 0.5, cuba.z] };
      const at = (side, up, ahead) => { const { x, z } = seenFrom(host(), side, ahead); return [x, up, z]; };
      if (astern() && current !== 'arte') return { eye: at(4.6, 3.9, -10.6), aim: at(0.9, 1, -3.4) };
      return { eye: at(8.6, 4.2, 6.6), aim: at(1.3, 0.8, -3.2) };
    },
    update(dt) {
      if (!current) return;
      time += dt;
      const k = Math.min(1, time / SCENES[current].seconds);
      const heavy = motor.state === CUBA ? MOTOR : 0;
      if (current === 'push') {
        const run = reach * smooth(k);
        cuba.load = heavy;
        Object.assign(cuba, along(run), { heading: spot.heading });
        if (!wet && groundAt(cuba.x, cuba.z) < -0.2) {
          wet = true;
          play('plunge', 0.6, cuba, 30);
        }
        drawPush(run);
        drawShove(run);
      } else if (current === 'off') {
        cuba.load = LOAD + heavy;
        Object.assign(cuba, along(reach + OFF * k * (0.4 + 0.6 * k)), { heading: spot.heading });
        cuba.stroke += dt * 4.4;
        cuba.scull(cuba.stroke);
        drawAboard(0);
        drawShove(reach, Math.max(1e-3, time));
      } else if (current === 'land') {
        cuba.load = LOAD + heavy;
        Object.assign(cuba, along(reach + OFF * (1 - k) * (1.4 - 0.4 * k)), { heading: spot.heading + Math.PI });
        cuba.stroke += dt * 4.4;
        cuba.scull(cuba.stroke);
        drawAboard(1);
        drawHaul();
      } else if (astern() && current !== 'arte') {
        cuba.load = LOAD + heavy;
        const away = current === 'leave' ? 9 * k * k : 0;
        Object.assign(cuba, seenFrom(boat, ALONGSIDE.side + away * 0.5, ALONGSIDE.ahead + away), { heading: boat.heading + 0.45 * smooth(clamp01(away / 4)) });
        cuba.stroke += dt * (away ? 4.4 : 0.9);
        cuba.scull(cuba.stroke);
        drawAboard(1);
        if (current === 'carry') drawCarry(k, 0, dt);
        else if (current === 'mount') drawCarry(1, 0, dt);
        else if (current === 'lower') drawCarry(1, k, dt);
        else if (current === 'lift') drawCarry(1, 1 - k, dt);
        else if (current === 'unload') drawCarry(1 - k, 0, dt);
      } else {
        cuba.load = LOAD + heavy;
        rowIn(current === 'board' ? 1 : k, dt);
        drawAboard(current === 'dourado' ? 0 : 1);
      }
      crowd.sync(0, [...men, ...shore].reduce((sum, man) => sum + man.meshes.length, 0));
      if (k < 1) return;
      leave(current);
      if (scenes.length) enter(scenes.shift());
      else {
        finish();
        onCut();
      }
    },
  };
}
