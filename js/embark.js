// O embarque de cada dia: os homens empurram a cuba só até ela flutuar, saltam para dentro e o chateiro leva-os à ginga, primeiro o lancheiro ao
// dourado e depois os outros à arte. Só se constrói no primeiro embarque.
import { createWorker } from './crew.js';
import { play } from './effects.js';
import { fuseParts } from './puppets.js';

const FLOATS = -0.42;  // m do fundo onde a cuba já flutua com todos: daí para fora já se ginga
const OFF = 7;        // m que se veem à ginga, a sair da beira
const WAY = 15;       // m que se veem, à ginga, até encostar
const LOAD = 0.375;   // t de gente a bordo da cuba
const OUTFITS = ['orange', 'bibBlue', 'blue', 'bibOrange', 'orange'];
const HATS = ['#e9e3d2', '#d9a322', '#2f8f4a', '#b3261e', '#22242a'];
// Nas medidas da cuba: x e z de cada homem a empurrar e, depois, a bordo. O primeiro é o lancheiro.
const PUSHING = [[-0.98, -0.75], [0.98, -0.75], [-1.02, 0.1], [1.02, 0.1], [0.98, 0.95]];
// O lancheiro ao meio do banco e os outros nas bordas, dois de cada lado, para ela ir direita.
const ABOARD = [['bench', 0], [-0.59, -0.12], [0.59, -0.12], [-0.59, -0.64], [0.59, -0.64]];

const SCENES = {
  push: { seconds: 4.5, words: 'Os homens empurram a cuba para a água.' },
  off: { seconds: 4, words: 'Já flutua: saltam para dentro e o chateiro ginga.' },
  dourado: { seconds: 6.5, side: 2.05, words: 'O chateiro leva o lancheiro ao dourado.' },
  board: { seconds: 2.5, side: 2.05, words: 'O lancheiro já está no dourado.' },
  arte: { seconds: 7.5, side: 2.45, words: 'O chateiro leva os homens até à arte.' },
};

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const smooth = (t) => t * t * (3 - 2 * t);
const $ = (id) => document.getElementById(id);
/** Um ponto visto de um barco. */
const seenFrom = ({ position, heading }, side, ahead) => {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return { x: position.x + side * cos + ahead * sin, z: position.z - side * sin + ahead * cos };
};

/** spot: onde a cuba está na areia. onCut: mudou a cena. */
export function createEmbark({ scene, boat, dourado, tow, spot, groundAt, onCut }) {
  const [panel, title, list, hint, skip] = ['loba', 'loba-title', 'loba-list', 'loba-hint', 'btn-skip'].map($);
  let crowd = null;
  let men = [];
  let cuba = null;    // a que os leva
  let current = null; // cena de agora
  let scenes = [];
  let then = null;
  let time = 0;
  let wet = false;    // a cuba já tocou na água
  let reach = 0;      // m que a empurram: até o fundo dar para flutuar
  while (groundAt(...Object.values(along(reach))) > FLOATS) reach += 0.1;

  /** A cuba a tantos metros da areia, a direito para o mar. */
  function along(run) { return { x: spot.x + Math.sin(spot.heading) * run, z: spot.z + Math.cos(spot.heading) * run }; }

  function furnish() {
    const frame = new BABYLON.TransformNode('embark-frame', scene); // na origem: as medidas são as do mundo
    men = OUTFITS.map((outfit, i) => createWorker(scene, frame, outfit, { walks: true, wear: { simple: true, hat: HATS[i] } }));
    crowd = fuseParts(scene, 'embark-crew', men.flatMap((man) => man.meshes), null);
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
      const hands = [0.12, 0.5].map((on) => BABYLON.Vector3.TransformCoordinates(v3(Math.sign(x) * 0.6, 0.66, z + on), matrix));
      place(man, { ...at, y: groundAt(at.x, at.z) }, cuba.heading - Math.sign(x) * 0.35, x < 0 ? hands.reverse() : hands, 0.3);
    });
  }

  /** Sentados na cuba, virados para dentro. from: o primeiro que ainda lá vai. */
  function drawAboard(from) {
    const matrix = cuba.root.computeWorldMatrix(true);
    men.forEach((man, i) => {
      if (i < from) return hide(man);
      const { bench, benchZ, rail } = cuba.seats;
      const [x, z] = ABOARD[i];
      const [at, turn] = x === 'bench' ? [v3(z, bench, benchZ), Math.PI] : [v3(x, rail, z), x < 0 ? Math.PI / 2 : -Math.PI / 2];
      const seat = BABYLON.Vector3.TransformCoordinates(at, matrix);
      man.holder.scaling.setAll(1);
      man.rest(seat.x, seat.y, seat.z, cuba.heading + turn);
    });
  }

  /** O barco a que a cuba encosta nesta cena. */
  const host = () => (current === 'arte' ? boat : dourado);

  /** Encosta a estibordo, vinda da popa. */
  function rowIn(k, dt) {
    const { side } = SCENES[current];
    const left = WAY * (1 - smooth(k) * 0.5 - k * 0.5);
    const { heading } = host();
    Object.assign(cuba, seenFrom(host(), side + left * 0.12, -0.9 - left), { heading: heading - 0.12 * Math.min(1, left / 5) });
    cuba.stroke += dt * (k < 1 ? 4.4 : 0.9);
    cuba.scull(cuba.stroke);
  }

  function enter(name) {
    current = name;
    time = 0;
    hint.textContent = SCENES[name].words;
    if (name === 'push') cuba.scull(null);
    if (name === 'board') dourado.board();
    else onCut();
  }

  function finish() {
    current = null;
    crowd.mesh.setEnabled(false);
    panel.hidden = skip.hidden = true;
    list.hidden = false;
    cuba.load = 0;
    dourado.board();
    boat.people(true);
    tow.gather();
    then();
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
      if (!crowd) furnish();
      then = next;
      cuba = tow.ferry();
      cuba.load = 0;
      wet = false;
      crowd.mesh.setEnabled(true);
      title.textContent = 'Embarque';
      list.hidden = true;
      panel.hidden = skip.hidden = false;
      scenes = dourado.anchored ? ['push', 'off', 'dourado', 'board', 'arte'] : ['push', 'off', 'arte'];
      enter(scenes.shift());
    },
    /** Onde o mar tem de estar mais bem desenhado. */
    get focus() { return cuba.root.position; },
    view() {
      if (current === 'push' || current === 'off') return { eye: [cuba.x + 5.5 + (cuba.x - spot.x) * 0.25, 3.7, cuba.z + 7.5], aim: [cuba.x - 3, 0.5, cuba.z] };
      const at = (side, up, ahead) => { const { x, z } = seenFrom(host(), side, ahead); return [x, up, z]; };
      return { eye: at(8.6, 4.2, 6.6), aim: at(1.3, 0.8, -3.2) };
    },
    update(dt) {
      if (!current) return;
      time += dt;
      const k = Math.min(1, time / SCENES[current].seconds);
      if (current === 'push') {
        const run = reach * smooth(k);
        Object.assign(cuba, along(run), { heading: spot.heading });
        if (!wet && groundAt(cuba.x, cuba.z) < -0.2) {
          wet = true;
          play('plunge', 0.6, cuba, 30);
        }
        drawPush(run);
      } else if (current === 'off') {
        cuba.load = LOAD;
        Object.assign(cuba, along(reach + OFF * k * (0.4 + 0.6 * k)), { heading: spot.heading });
        cuba.stroke += dt * 4.4;
        cuba.scull(cuba.stroke);
        drawAboard(0);
      } else {
        cuba.load = LOAD;
        rowIn(current === 'board' ? 1 : k, dt);
        drawAboard(current === 'dourado' ? 0 : 1);
      }
      crowd.sync(0, men.length * men[0].meshes.length);
      if (k < 1) return;
      if (scenes.length) enter(scenes.shift());
      else {
        finish();
        onCut();
      }
    },
  };
}
