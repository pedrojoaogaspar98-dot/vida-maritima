// O embarque de cada dia: os rabuteiros e os homens empurram a cuba só até ela flutuar; os homens saltam para dentro, os rabuteiros voltam para a areia e o chateiro
// leva-os à ginga, primeiro o lancheiro ao dourado e depois os outros à arte. Só se constrói no primeiro embarque.
// Quando o material da semana está em terra, é aqui que se vê ir para os barcos, peça a peça (ver loading.js). No fim da semana, o motor da arte volta na cuba.
import { boatMaterials } from './arte.js';
import { createWorker } from './crew.js';
import { createDockers, placeOf } from './dockers.js';
import { play } from './effects.js';
import { createLoading } from './loading.js';
import { LOBA, MONTADO } from './motor.js';
import { fuseParts } from './puppets.js';
import { createRope, hang } from './ropes.js';
import { SHOREMEN } from './shoremen.js';

const FLOATS = -0.42;  // m do fundo onde a cuba já flutua com todos: daí para fora já se ginga
const OFF = 7;        // m que se veem à ginga, a sair da beira
const WAY = 15;       // m que se veem, à ginga, até encostar
const LOAD = 0.375;   // t de gente a bordo da cuba
const TAP_RANGE = 90; // px à volta do motor
const QUICK = 4;      // vezes mais depressa, depois de um toque
const OUTFITS = ['boatman', 'bibBlue', 'blue', 'bibOrange', 'orange', 'blue']; // o primeiro é o lancheiro
const HATS = [null, '#d9a322', '#2f8f4a', '#e9e3d2', '#22242a', '#b3261e'];
const EVERYDAY = [0, 1, 2, 3, 4]; // os que se veem embarcar todos os dias
// Nas medidas da cuba: x e z de cada homem a empurrar e, depois, a bordo. O primeiro é o lancheiro.
const PUSHING = [[-1.2, -0.9], [1.2, -0.9], [-1.26, 0.1], [1.26, 0.1], [1.22, 1.1], [-1.22, 1.1]];
// Os rabuteiros: três à popa e três dos lados, por ordem de quem vai de que lado.
const SHOVING = [[-0.6, -2.95], [0, -2.95], [0.6, -2.95], [-1.24, -1.85], [1.24, -1.85], [-1.24, 2]];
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
  // O regresso do motor, no fim da semana.
  lift: { seconds: 6, words: 'Dois homens tiram o motor da popa.' },
  leave: { seconds: 4, words: 'O chateiro leva o motor para terra.', same: true },
  land: { seconds: 4, words: 'A cuba chega à areia.' },
};
const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const smooth = (t) => t * t * (3 - 2 * t);
const $ = (id) => document.getElementById(id);
/** Um ponto visto de um barco. */
const seenFrom = ({ position, heading }, side, ahead) => {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return { x: position.x + side * cos + ahead * sin, z: position.z - side * sin + ahead * cos };
};

/** motors: o da arte e o do dourado. spot: onde a cuba está na areia; douradoSpot: onde ele encalha. anchored(): onde fica fundeado. onCut: mudou a cena. */
export function createEmbark({ scene, boat, motors, dourado, tow, spot, douradoSpot, anchored, groundAt, onCut }) {
  const [panel, title, list, hint, skip] = ['loba', 'loba-title', 'loba-list', 'loba-hint', 'btn-skip'].map($);
  let crowd = null;
  let men = [];
  let shore = [];     // os rabuteiros
  let line = null;    // o cabo que aguentam no regresso
  let cuba = null;    // a que os leva
  let current = null; // cena de agora
  let now = null;     // ela toda: { name, seconds, words } ou uma cena de loading.js
  let script = null;  // os passos dela, se os tem
  let riders = EVERYDAY; // quem vai na cuba
  let seats = null;   // onde se sentam com o material; null: o costume
  let stage = null;   // quem carrega (dockers.js)
  let loading = null;
  let quick = false;
  let scenes = [];
  let then = null;
  let time = 0;
  let wet = false;    // a cuba já tocou na água
  let home = false;   // no fim o material fica em terra
  let reach = 0;      // m que a empurram: até o fundo dar para flutuar
  while (groundAt(...Object.values(along(reach))) > FLOATS) reach += 0.1;

  /** A cuba a tantos metros da areia, a direito para o mar. */
  function along(run) { return { x: spot.x + Math.sin(spot.heading) * run, z: spot.z + Math.cos(spot.heading) * run }; }

  /** A cuba na areia, já com o casco lá: o material conta os passos a partir dele. */
  function pull() {
    Object.assign(cuba, along(0), { heading: spot.heading });
    cuba.root.position.set(cuba.x, groundAt(cuba.x, cuba.z), cuba.z);
    cuba.root.rotation.set(0, cuba.heading, 0);
    cuba.root.computeWorldMatrix(true);
  }

  function furnish() {
    const frame = new BABYLON.TransformNode('embark-frame', scene); // na origem: as medidas são as do mundo
    men = OUTFITS.map((outfit, i) => createWorker(scene, frame, outfit, { walks: true, wear: { simple: true, ...(HATS[i] && { hat: HATS[i] }) } }));
    shore = SHOREMEN.map(({ outfit, wear }) => createWorker(scene, frame, outfit, { walks: true, wear }));
    crowd = fuseParts(scene, 'embark-crew', [...men, ...shore].flatMap((man) => man.meshes), null);
    line = createRope(scene, boatMaterials(scene).rope, 0.03);
    stage = createDockers([...men, ...shore], placeOf(null, () => 0, groundAt));
    const crew = stage.men.slice(0, men.length);
    loading = createLoading({ scene, boat, dourado, tow, motors, groundAt, douradoSpot, stage, crew, shore: stage.men.slice(men.length) });
  }

  function place(man, feet, turn, hands, lean) {
    man.holder.scaling.setAll(1);
    man.face(turn);
    man.stand(feet.x, feet.y, feet.z);
    man.reach(...hands, lean);
  }
  const parts = () => [...men, ...shore].reduce((sum, man) => sum + man.meshes.length, 0);
  function proceed() {
    if (scenes.length) return enter(scenes.shift());
    finish();
    return onCut();
  }
  const hide = (man) => man.holder.scaling.setAll(0);

  /** A empurrar, com as mãos na borda e os pés na areia ou na água. */
  function drawPush(run) {
    const matrix = cuba.root.computeWorldMatrix(true);
    men.forEach((man, i) => {
      if (!riders.includes(i)) return hide(man);
      const [x, z] = PUSHING[i];
      const at = seenFrom({ position: cuba, heading: cuba.heading }, x, z);
      man.sit(false);
      man.walk(run > 0.05 && run < reach - 0.3 ? run + i * 0.17 : null);
      const hands = [0.12, 0.5].map((on) => BABYLON.Vector3.TransformCoordinates(v3(Math.sign(x) * cuba.seats.edge, 0.72, z + on), matrix));
      return place(man, { ...at, y: groundAt(at.x, at.z) }, cuba.heading - Math.sign(x) * 0.35, x < 0 ? hands.reverse() : hands, 0.3);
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

  /** Sentados na cuba, virados para dentro. */
  function drawAboard(aboard = riders) {
    const matrix = cuba.root.computeWorldMatrix(true);
    men.forEach((man, i) => {
      if (!aboard.includes(i)) return hide(man);
      const { bench, benchZ, rail, edge } = cuba.seats;
      const [x, z] = (seats ?? ABOARD)[i];
      const [at, turn] = x === 'bench' ? [v3(z, bench, benchZ), Math.PI] : [v3(x * edge, rail, z), x < 0 ? Math.PI / 2 : -Math.PI / 2];
      const seat = BABYLON.Vector3.TransformCoordinates(at, matrix);
      man.holder.scaling.setAll(1);
      man.rest(seat.x, seat.y, seat.z, cuba.heading + turn);
    });
  }

  /** O barco a que a cuba encosta nesta cena. */
  const host = () => (current === 'dourado' || current === 'board' ? dourado : boat);
  /** Encosta a estibordo, vinda da popa. */
  function rowIn(k, dt) {
    const [{ side }, ahead] = [SCENES[current], -0.9];
    const left = WAY * (1 - smooth(k) * 0.5 - k * 0.5);
    const { heading } = host();
    Object.assign(cuba, seenFrom(host(), side + left * 0.12, ahead - left), { heading: heading - 0.12 * Math.min(1, left / 5) });
    cuba.stroke += dt * (k < 1 ? 4.4 : 0.9);
    cuba.scull(cuba.stroke);
  }

  function enter(next) {
    now = typeof next === 'string' ? { name: next, ...SCENES[next] } : next;
    current = now.name ?? 'stage';
    time = 0;
    script = null;
    hint.textContent = now.words;
    riders = now.riders ?? riders;
    if (current === 'push') cuba.scull(null);
    if (current !== 'push' && current !== 'off' && current !== 'land' && !now.play) shore.forEach(hide);
    if (current === 'land') riders = riders.filter((i) => i !== 0);
    line.show(false);
    if (!now.play && current !== 'leave') loading.let();
    if (now.play) {
      if (now.ashore) loading.let();
      now.before?.();
      if (now.ashore) pull();
      script = now.play();
      script.next();
    }
    if (current === 'board') dourado.board();
    else if (now.play ? now.cut : !now.same) onCut();
  }

  // Um toque no motor por cima da popa monta-o; em qualquer outro sítio, o trabalho anda mais depressa, ou volta ao normal.
  $('game').addEventListener('pointerup', (e) => {
    if (!current) return;
    const motor = loading?.waiting;
    if (motor) {
      const { clientWidth, clientHeight } = e.target;
      const camera = scene.activeCamera;
      const p = BABYLON.Vector3.Project(motor.centre, BABYLON.Matrix.IdentityReadOnly, camera.getTransformationMatrix(), camera.viewport.toGlobal(clientWidth, clientHeight));
      if (Math.hypot(p.x - e.clientX, p.y - e.clientY) < TAP_RANGE) return loading.mount();
    }
    quick = !quick;
  });

  /** O que é dos barcos fica a bordo, ou em terra até ao próximo embarque. */
  function outfit(on) {
    boat.stock(on);
    dourado.stock(on);
  }

  function finish() {
    current = now = script = seats = null;
    riders = EVERYDAY;
    crowd?.mesh.setEnabled(false);
    line?.show(false);
    loading?.clear();
    tow.loading = null;
    tow.crewed();
    panel.hidden = skip.hidden = true;
    list.hidden = false;
    if (cuba) cuba.load = 0;
    for (const one of Object.values(motors)) one.reach(home && owns(one) ? LOBA : MONTADO);
    outfit(!home);
    if (dourado.led) dourado.anchor(anchored());
    if (home) tow.part(); // a cuba fica na areia; a arte e o dourado, sem ninguém
    else {
      dourado.board();
      boat.people(true);
      tow.gather();
    }
    then();
  }
  const owns = (motor) => motor !== motors.dourado || !dourado.small;

  /** Abre a cena, com a cuba de terra. */
  function open(next, name, words) {
    if (!crowd) furnish();
    then = next;
    cuba = tow.ferries ? tow.ferry() : null;
    if (cuba) cuba.load = 0;
    quick = false;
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
    /** Ao abrir o jogo, ou de manhã: o material ainda não saiu da lobá. */
    bare() {
      for (const one of Object.values(motors)) one.begin(owns(one) ? LOBA : MONTADO);
      outfit(false);
    },
    /** goods: o que veio hoje da lobá (ver store.js); null se não veio nada. next: o que vem a seguir, com todos a bordo. */
    start(goods, next) {
      wet = home = false;
      if (!goods && !tow.ferries) { // esta rapa não tem cuba nenhuma: não se mostra a dos outros
        then = next;
        return finish();
      }
      const hasTruck = !dourado.small;
      if (!goods) {
        open(next, 'Embarque', hasTruck && dourado.anchored ? ['push', 'off', 'dourado', 'board', 'arte'] : ['push', 'off', 'arte']);
        return enter(scenes.shift());
      }
      open(next, 'Embarque', []);
      const lit = tow.lit;
      tow.loading = goods.out;
      tow.crewed(1);
      const ferry = cuba && { cuba };
      if (cuba) pull();
      const plan = loading.plan({ ferry, goods, hasTruck, lit });
      // As cenas de empurrar e de sair são as de sempre, com quem vai em cada viagem.
      const list2 = plan.scenes.map((one) => {
        if (one.play) return one;
        if (one.push) return { name: 'push', ...SCENES.push, riders: one.push, same: true };
        if (one.off) return { name: 'off', ...SCENES.off, riders: one.off, same: true };
        return { name: 'land', ...SCENES.land, riders: [1, 2] };
      });
      seats = goods.all ? Object.fromEntries(Object.entries(loading.SEATS)) : null;
      if (!goods.all) list2.push('push', 'off', ...(hasTruck && dourado.anchored ? ['dourado', 'board'] : []), 'arte', ...plan.after);
      scenes = list2;
      return enter(scenes.shift());
    },
    /** Fim da semana: o motor sai da arte e vem para terra. next: o que vem a seguir. */
    fetch(next) {
      if (motors.arte.state !== MONTADO) {
        outfit(false);
        return next();
      }
      home = true;
      if (!tow.ferries) {
        then = next;
        return finish();
      }
      open(next, 'Regresso', []);
      tow.crewed(1);
      riders = [1, 2, 3, 4];
      seats = loading.SEATS;
      scenes = [loading.back({ cuba }), 'leave', 'land'];
      return enter(scenes.shift());
    },
    /** Muda de praia: a arte leva tudo com ela e chega com a semana por abrir. */
    settle() { for (const one of Object.values(motors)) if (owns(one)) one.reach(LOBA); },
    /** Onde o mar tem de estar mais bem desenhado. */
    get focus() { return cuba && (!dourado.led || loading.beside) ? cuba.root.position : dourado.root.position; },
    view() {
      if (now.view) return now.view();
      if (current === 'land') return { eye: [spot.x + 2, 3.8, spot.z + 11.5], aim: [spot.x + (cuba.x - spot.x) * 0.3, 0.6, spot.z + (cuba.z - spot.z) * 0.3] }; // para se ver quem aguenta o cabo
      if (current === 'push' || current === 'off') return { eye: [cuba.x + 5.5 + (cuba.x - spot.x) * 0.25, 3.7, cuba.z + 7.5], aim: [cuba.x - 3, 0.5, cuba.z] };
      const at = (side, up, ahead) => { const { x, z } = seenFrom(host(), side, ahead); return [x, up, z]; };
      if (current === 'leave') return { eye: at(4.6, 3.9, -10.6), aim: at(0.9, 1, -3.4) };
      return { eye: at(8.6, 4.2, 6.6), aim: at(1.3, 0.8, -3.2) };
    },
    update(real) {
      if (!current) return;
      const dt = real * (quick ? QUICK : 1);
      if (script) {
        const done = script.next(dt).done;
        stage.update(dt);
        loading.settle(dt);
        if (cuba) cuba.load = loading.weight + LOAD * 0.5;
        stage.draw();
        crowd.sync(0, parts());
        if (done) proceed();
        return;
      }
      time += dt;
      const k = Math.min(1, time / now.seconds);
      const heavy = loading.weight;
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
        drawAboard();
        drawShove(reach, Math.max(1e-3, time));
      } else if (current === 'land') {
        cuba.load = LOAD + heavy;
        Object.assign(cuba, along(reach + OFF * (1 - k) * (1.4 - 0.4 * k)), { heading: spot.heading + Math.PI });
        cuba.stroke += dt * 4.4;
        cuba.scull(cuba.stroke);
        drawAboard();
        drawHaul();
      } else if (current === 'leave') {
        cuba.load = LOAD + heavy;
        loading.row(k);
        loading.settle(dt);
        drawAboard();
      } else {
        cuba.load = LOAD + heavy;
        rowIn(current === 'board' ? 1 : k, dt);
        drawAboard(current === 'dourado' ? riders : riders.filter((i) => i !== 0));
      }
      stage.draw(false); // o que vai na cuba
      crowd.sync(0, parts());
      if (k >= 1) proceed();
    },
  };
}
