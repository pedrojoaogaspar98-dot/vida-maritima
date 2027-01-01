// As duas cubas. Paradas, uma espera na areia e a outra presa à arte, na boia, com o material das duas. No mar
// vão a reboque, uma de cada lado, cada uma com o seu cabo, em folga. De dia vão
// sem luz: ao arrear a rede soltam o cabo, esperam fora do cerco e voltam ao reboque no fim da alagem. De noite, no destino,
// larga-se uma de cada vez, onde o jogador quiser, e cada uma fica fixa no seu lugar, com a luz acesa. A que fica dentro
// do cerco apaga e sai sozinha pela abertura, antes de a volta fechar; se não der tempo, sai depois por cima das boias. Com a rede arrumada, volta à ginga para o lugar dela. Só mudam de lugar
// se o mestre as levar outra vez a reboque.
import { HOLD_Y, boatMaterials } from './arte.js';
import { createCuba } from './cuba.js';
import { DERIVA_DA_CUBA } from './current.js';
import { createSwarm } from './catch.js';
import { play } from './effects.js';
import { FULL_BOXES } from './fish.js';
import { DUMP, createPile } from './pile.js';
import { createRope, hang } from './ropes.js';
import { createUnloaders } from './salabardo.js';
import { seabedAt } from './shoal.js';
import { CUBA, settleTo, weighCuba } from './weight.js';

export const CUBAS = 2;
const HITCH = { arte: [0.9, 1.25, -4.15], dourado: [0.81, 1.26, -3.92] }; // onde o cabo prende, em cada canto da popa: ao lado, em cima e à frente
const APART = 1.25;                  // m do meio do barco à fila, para bombordo
const GAP = 2.6;                     // m da popa à proa da primeira
const LINK = 2.2;                    // e da popa dessa à proa da segunda
const SLACK = 1.16;                  // vezes a distância: o cabo vai em folga
const SWAY = [1.1, 0.5];             // nas curvas cada uma vem atrasada da que a puxa: por segundo, e rad no máximo
const CLEAR = 3.3;                   // m: por onde passam ao lado do barco e da fila, a caminho do lugar
const PACE = 1.9;                    // m/s à ginga
const TURN = 0.7;                    // rad/s
const REEL = 2.6;                    // m/s, a chegarem-se quando voltam a ser rebocadas
const JUMP = 8;                      // m numa só imagem: a arte mudou de sítio, não navegou
const SETTLING = 3;                  // s até acender, depois de largada
const AGROUND = 9;                   // m de fundo: daqui para a praia os homens já não a deixam ir
const LOST = 70;                     // m da arte: o reboque já não a vai buscar, volta por si
const FAR = 1e6;                     // onde ficam os sólidos quando não contam
const BLINK = 0.45;                  // s acesa e s apagada, a chamar a arte
const WAY_OUT = [[-7, 35], [17, 15], [14, -8]]; // saída do cerco e volta à arte, pela proa
const MARGIN = 8;                    // s de folga, a sair do cerco à frente da arte
const ASIDE = [[24, -6], [24, -14]]; // onde esperam, a estibordo de onde a arte larga a rede
const NEARBY = [[14, -8], [14, -15]]; // e com o cerco fechado, ao pé da arte
const AROUND = 9;                    // m: por onde contorna a arte, a caminho do lugar
const FISH = 320;                    // peixes à vista em cada cuba
/** O interior da cuba (ver pile.js): cheia, o peixe cobre-a de uma ponta à outra, também por cima dos dois pisos. */
const SPACE = { middle: 0.1, aft: 4.1, fore: 3.35, start: 0.5, top: 1.02, heavy: 48, full: FULL_BOXES, dump: DUMP };
const SCOOPING = { x: -0.18, y: -0.54, z: 0.3, size: 0.9, floor: 0.65 }; // onde trabalham os do salabardo, com a borda à altura da mão
const BESIDE = 2.7;                  // m entre as duas cubas, na beira
const BEACHED = 0.62 * CUBA.high;    // m da origem à quilha: pousada na areia
const AFLOAT = CUBA.float * CUBA.high; // m da água à origem, vazia
const ROPE = 0.028;                  // m de raio, o cabo do reboque

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const mix = (a, b, k) => a + (b - a) * k;
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** kit: quantas vão hoje ao mar e com que luz (ver kit.js); com uma só, a de terra leva os homens e volta à areia. arte e dourado: quem as pode rebocar. É o dourado, se for com ela; senão, a arte. ashore: { spots, groundAt }, onde esperam em terra. owned(): quantas cubas tem a rapa; null, sem trabalho ainda. worn(): parte da ginga que os cascos ainda dão (ver hulls.js). */
export function createTow(scene, arte, dourado, ocean, ashore, kit = { cubas: CUBAS, lights: 'leds' }, worn = () => 1, owned = () => CUBAS) {
  const mats = boatMaterials(scene);
  // Numa rapa sem dourado recebem elas o peixe: 'carry' (a ir ou encostada à arte, por onde o dourado iria) e 'sell' (na beira, à venda).
  // state: 'shore' (na areia), 'berth' (presa à arte, na boia, sem ninguém), 'ferry' (a levar os homens, embark.js), 'tow' (a reboque), 'post' (fixa, com a luz), 'leave' (a sair do cerco), 'back' (a voltar
  // para o lugar) ou 'aside' (à espera, fora do cerco). place: o lugar onde o mestre a pôs.
  const cubas = Array.from({ length: CUBAS }, (_, i) => ({
    ...createCuba(scene, i), rope: createRope(scene, mats.rope, ROPE), index: i, state: '', place: null, x: 0, z: 0, heading: 0, leg: 0, stroke: i, time: 0, load: 0,
    trail: 0, sunk: { at: 0, v: 0 }, tied: false, sets: 0, leds: true, deep: false, fish: 0, room: 0, was: '', pile: null, men: null, // a reboque: rumo atrasado e se já lá chegou; os geradores que leva, e que luz: na borda ou do fundo
  }));
  /** As que vão ao mar: com uma só, é a que está presa à arte. */
  const going = () => cubas.slice(CUBAS - kit.cubas);
  /** As desta rapa. Sem nenhuma, a primeira é uma da praia, que só leva os homens à arte. */
  const ours = () => (owned() === null ? [] : owned() === 1 ? [cubas[1]] : owned() === 0 ? [cubas[0]] : cubas);
  /** A que espera na areia pelos homens. */
  const landing = () => (owned() === 1 ? cubas[1] : cubas[0]);
  const tug = () => (dourado.escorting && !dourado.small ? dourado : arte);
  let far = false;       // tão longe que a da areia não se vê
  let carrier = null;    // a que está a receber o peixe
  let scooping = { k: 0, from: null };
  const colliders = cubas.map(() => ({ minX: FAR, maxX: FAR, minZ: FAR, maxZ: FAR }));
  const last = { x: Infinity, z: 0 };
  const at = { x: 0, z: 0 }; // e onde estava o barco que as leva
  let puller = null;
  let boat = arte;    // de quem vai o reboque preso
  let train = [];     // as que vão a reboque, em fila: a primeira presa à popa do barco, a bombordo; a outra, presa a ela
  let time = 0;
  let step = 0;       // s desta imagem
  let dark = false;   // já escureceu: só então se acendem

  const seenFrom = ({ position, heading }, side, ahead) => {
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    return { x: position.x + side * cos + ahead * sin, z: position.z - side * sin + ahead * cos };
  };
  const ofArte = (side, ahead) => seenFrom(arte, side, ahead);
  const cleat = () => (boat === arte ? HITCH.arte : HITCH.dourado);
  /** O mesmo, no tamanho com que a arte se vê: de cima parece maior, e as cubas não podem ficar debaixo dela. */
  const corner = () => cleat().map((n) => n * boat.grow);
  /** Vezes que as cubas crescem na vista de cima: tanto como a arte e o dourado, para se verem do tamanho certo ao lado deles. Só aparência. */
  const grown = () => arte.grow;
  /** A que vai à frente dela na fila; nenhuma: está presa ao barco. */
  const leaderOf = (cuba) => train[train.indexOf(cuba) - 1] ?? null;
  /** m da popa de quem a puxa até ao meio dela. */
  const reachOf = (cuba, gap) => gap * mix(1, grown(), 0.4) + cuba.half * grown();
  /** O sítio dela a reboque: atrás do canto de bombordo da popa ou, se for a segunda, atrás da primeira. */
  const berthOf = (cuba) => {
    const first = leaderOf(cuba);
    if (first) return seenFrom({ position: seenFrom({ position: first, heading: first.heading }, 0, -first.half * grown()), heading: cuba.trail }, 0, -reachOf(cuba, LINK));
    const [side, , ahead] = corner();
    return seenFrom({ position: seenFrom(boat, -side, ahead), heading: cuba.trail }, side - APART * boat.grow, -reachOf(cuba, GAP));
  };
  /** Onde está, vista do barco que a leva: { side, ahead }. */
  const fromBoat = ({ x, z }) => {
    const [dx, dz, sin, cos] = [x - boat.position.x, z - boat.position.z, Math.sin(boat.heading), Math.cos(boat.heading)];
    return { side: dx * cos - dz * sin, ahead: dx * sin + dz * cos };
  };

  /** Os homens dela, conforme o que ela anda a fazer. */
  const posture = (cuba) => cuba.pose(cuba.state === 'tow' || cuba.state === 'post' || cuba.state === 'ferry' ? cuba.state : 'row');

  function enter(cuba, state) {
    cuba.state = state;
    cuba.time = cuba.leg = 0;
    cuba.out = false; // já fora do cerco, pela abertura
    posture(cuba);
    if (state !== 'tow' && state !== 'berth') train = train.filter((other) => other !== cuba);
    if (state === 'shore' || state === 'berth' || state === 'tow' || state === 'post') cuba.scull(null);
    cuba.man(state !== 'shore' && state !== 'berth');
    if (state !== 'tow' && state !== 'berth') cuba.rope.show(false);
  }

  /** Já no lugar delas, em fila. */
  function line() {
    for (const cuba of train) {
      cuba.trail = boat.heading;
      Object.assign(cuba, berthOf(cuba), { heading: boat.heading, tied: true });
      float(cuba);
    }
  }

  function beach(cuba) {
    const { x, z, heading } = ashore.spots[cuba === landing() ? 0 : cuba.index];
    enter(cuba, 'shore');
    Object.assign(cuba, { x, z, heading });
    const ahead = { x: Math.sin(heading), z: Math.cos(heading) };
    const at = (k) => ashore.groundAt(x + ahead.x * k, z + ahead.z * k);
    cuba.root.position.set(x, (at(1.7) + at(-1.7)) / 2 + BEACHED, z);
    cuba.root.scaling.setAll(1);
    cuba.root.rotation.set(Math.atan2(at(-1.7) - at(1.7), 3.4), heading, 0.07);
  }

  /** Volta para o reboque, para o fim da fila. */
  function join(cuba) {
    if (!train.length) boat = tug();
    enter(cuba, 'tow');
    train.push(cuba);
    Object.assign(cuba, { tied: false, trail: boat.heading });
    cuba.rope.show(true);
  }

  /** O dourado foi-se embora: a arte fica com as que ele levava. */
  function handOver() {
    boat = arte;
    for (const cuba of train) Object.assign(cuba, { tied: false, trail: arte.heading });
  }

  /** Por onde passa até ao lugar dela: nunca por cima do barco nem da outra. */
  function wayTo(cuba) {
    const { side, ahead } = fromBoat(cuba);
    const berth = berthOf(cuba);
    const back = fromBoat(berth).ahead;
    if (ahead < back + 1.5) return berth; // já lá atrás: vai direita a ele
    const way = side < 0 ? -1 : 1;
    const clear = CLEAR * mix(1, grown(), 0.8);
    return Math.abs(side) < clear ? seenFrom(boat, way * (clear + 1.2), ahead) : seenFrom(boat, way * (clear + 0.4), back);
  }

  /** A reboque. moved: m que o barco andou nesta imagem. */
  function follow(cuba, moved, dt) {
    const { heading } = leaderOf(cuba) ?? boat;
    const late = wrap(cuba.trail - heading) * Math.exp(-SWAY[0] * dt);
    cuba.trail = heading + Math.max(-SWAY[1], Math.min(SWAY[1], late));
    const to = cuba.tied ? berthOf(cuba) : wayTo(cuba);
    const [dx, dz] = [to.x - cuba.x, to.z - cuba.z];
    const far = Math.hypot(dx, dz);
    const step = REEL * dt + moved;
    if (cuba.tied || far <= step) {
      const berth = berthOf(cuba);
      cuba.tied ||= Math.hypot(berth.x - cuba.x, berth.z - cuba.z) <= step;
      Object.assign(cuba, to);
    } else {
      cuba.x += (dx / far) * step;
      cuba.z += (dz / far) * step;
    }
    const aim = cuba.tied || far < 0.5 ? cuba.trail : Math.atan2(dx, dz);
    cuba.heading += wrap(aim - cuba.heading) * (1 - Math.exp(-3 * dt));
  }

  /** Na boia, o material das duas fica na que está presa à arte; a de terra vai vazia, para levar os homens. */
  function share(cuba, night) {
    const parked = cuba.state === 'shore' || cuba.state === 'berth' || cuba.state === 'ferry';
    const sure = cuba.index === CUBAS - 1; // esta vai sempre ao mar: é ela que leva a luz do fundo
    const leds = kit.lights !== 'deep';
    const sets = !night ? 0 : owned() === 1 ? Number(cuba === cubas[1] && cuba.state !== 'shore' && cuba.state !== 'ferry') : !leds ? Number(sure) : parked ? kit.cubas * cuba.index : 1;
    cuba.deep = night && sure && kit.lights !== 'leds';
    if (sets === cuba.sets && leds === cuba.leds) return;
    Object.assign(cuba, { sets, leds });
    cuba.rig(sets, leds);
    posture(cuba);
  }

  /** À ginga até este sítio. Devolve true quando lá está. */
  function row(cuba, to, dt) {
    const [dx, dz] = [to.x - cuba.x, to.z - cuba.z];
    const far = Math.hypot(dx, dz);
    if (far < 1.2) {
      cuba.stroke += dt * 0.9; // só para não descair
      cuba.scull(cuba.stroke);
      return true;
    }
    const turn = wrap(Math.atan2(dx, dz) - cuba.heading);
    cuba.heading += Math.max(-TURN * dt, Math.min(TURN * dt, turn));
    const speed = paceOf(cuba) * Math.max(0.15, Math.cos(turn)) * Math.min(1, far / 3);
    cuba.x += Math.sin(cuba.heading) * speed * dt;
    cuba.z += Math.cos(cuba.heading) * speed * dt;
    cuba.stroke += dt * 4.4;
    cuba.scull(cuba.stroke);
    return far < 3;
  }

  /** Já tem de se pôr a caminho para passar pela abertura antes da arte? */
  function mustGo(cuba, gate) {
    const [door] = gate.way(cuba.index);
    const [dx, dz] = [door.x - cuba.x, door.z - cuba.z];
    const turning = Math.abs(wrap(Math.atan2(dx, dz) - cuba.heading)) / TURN;
    return gate.seconds(cuba.index) < (Math.hypot(dx, dz) + AROUND) / paceOf(cuba) + turning + MARGIN;
  }

  /** Pela abertura e um pouco para fora, à espera de que a volta feche. */
  function slipOut(cuba, gate, dt) {
    if (row(cuba, gate.way(cuba.index)[cuba.leg], dt) && cuba.leg === 0) {
      cuba.leg = 1;
      cuba.out = true;
    }
  }

  function leave(cuba, dt) {
    if (cuba.out) return void row(cuba, ofArte(...NEARBY[cuba.index]), dt);
    const [side, ahead] = WAY_OUT[cuba.leg];
    if (row(cuba, ofArte(side, ahead), dt)) cuba.leg = Math.min(WAY_OUT.length - 1, cuba.leg + 1);
  }

  /** À ginga para o lugar dela, sem passar por cima da arte. */
  function goBack(cuba, dt) {
    const { place } = cuba;
    const [dx, dz] = [place.x - cuba.x, place.z - cuba.z];
    const far = Math.max(0.01, Math.hypot(dx, dz));
    const [ax, az] = [arte.position.x - cuba.x, arte.position.z - cuba.z];
    const along = (ax * dx + az * dz) / far;
    const side = (ax * dz - az * dx) / far; // m da arte ao caminho; positivo: fica à direita dele
    const blocked = along > 0 && along < far + AROUND / 2 && Math.abs(side) < AROUND - 1;
    if (blocked && far - along < AROUND) { // a arte está em cima do lugar: espera ao lado
      if (along < AROUND + 2) return;
      row(cuba, place, dt);
    } else if (blocked) {
      const way = side > 0 ? -1 : 1;
      const [px, pz] = [arte.position.x + (way * AROUND * dz) / far, arte.position.z - (way * AROUND * dx) / far];
      row(cuba, { x: px + (dx / far) * 4, z: pz + (dz / far) * 4 }, dt);
    } else if (far < 1.3) enter(cuba, 'post'); else row(cuba, place, dt);
  }

  /** Larga o cabo e fica fora do cerco, à ginga. */
  function wait(cuba) {
    enter(cuba, 'aside');
    cuba.spot = ofArte(...ASIDE[cuba.index]);
  }

  /** Enquanto a rede sai, o sítio da espera vai com a corrente, como tudo o que está na água. */
  function standBy(cuba, lance, dt) {
    if (lance === 'open') {
      cuba.spot.x += ocean.current.x * dt;
      cuba.spot.z += ocean.current.z * dt;
    } else cuba.spot = ofArte(...NEARBY[cuba.index]);
    row(cuba, cuba.spot, dt);
  }

  /** Sólidas enquanto estão fixas, para a arte não as atravessar. */
  function block(cuba) {
    const [sin, cos] = [Math.abs(Math.sin(cuba.heading)), Math.abs(Math.cos(cuba.heading))];
    const [x, z] = cuba.state === 'post' && cuba.time > SETTLING ? [cuba.x, cuba.z] : [FAR, FAR];
    Object.assign(colliders[cuba.index], { minX: x - 1.6 * sin - 0.8, maxX: x + 1.6 * sin + 0.8, minZ: z - 1.6 * cos - 0.8, maxZ: z + 1.6 * cos + 0.8 });
  }

  const shareOf = ({ fish, room }) => (room ? fish / room : 0);
  /** m/s à ginga, com o que leva. */
  const paceOf = (cuba) => PACE * worn() * weighCuba(cuba.sets, 0, shareOf(cuba)).pace;

  function float(cuba) {
    const [sin, cos] = [Math.sin(cuba.heading), Math.cos(cuba.heading)];
    const sink = settleTo(cuba.sunk, weighCuba(cuba.sets, cuba.load, shareOf(cuba)).sink, step);
    const size = grown();
    const at = (side, ahead) => {
      const [x, z] = [cuba.x + (side * cos + ahead * sin) * size, cuba.z + (ahead * cos - side * sin) * size];
      const water = ocean.heightAt(x, z);
      return cuba.state === 'ferry' ? Math.max(water, ashore.groundAt(x, z) + BEACHED - AFLOAT + sink) : water; // na areia, pousada
    };
    const [bow, stern, right, left] = [at(0, 1.9), at(0, -1.9), at(0.9, 0), at(-0.9, 0)];
    cuba.root.position.set(cuba.x, (bow + stern + right + left) / 4 + (AFLOAT - sink) * size, cuba.z);
    cuba.root.scaling.setAll(size);
    cuba.root.rotation.set(Math.atan2(stern - bow, 3.8 * size), cuba.heading, Math.atan2(right - left, 1.8 * size) * 0.8 + 0.03 * Math.sin(time * 1.3 + cuba.index));
  }

  // ---------- O PEIXE, NUMA RAPA SEM DOURADO ----------
  /** Enche-se primeiro a maior, que vai sempre ao mar. */
  const order = () => [...going()].reverse();
  const nothing = { topAt: () => 0, bump: 0, aft: 0, spread() {} };
  function furnish(cuba) {
    const hold = new BABYLON.TransformNode('cuba-hold', scene);
    hold.parent = cuba.root;
    hold.scaling.set(CUBA.wide, CUBA.high, CUBA.long);
    cuba.pile = createPile(createSwarm(scene, 'cuba-fish', FISH), FISH, hold, SPACE);
    const spot = new BABYLON.TransformNode('cuba-salabardo', scene);
    spot.parent = cuba.root;
    spot.position.set(SCOOPING.x, SCOOPING.y, SCOOPING.z);
    spot.scaling.setAll(SCOOPING.size);
    cuba.men = createUnloaders(scene, spot, 1 / SCOOPING.size, nothing, SCOOPING.floor);
    cuba.men.show(false);
    cuba.spotNode = spot;
  }
  /** Reparte as caixas pelas cubas. */
  function stowFish(total) {
    let left = total;
    for (const cuba of order()) {
      cuba.fish = Math.min(left, cuba.room);
      left -= cuba.fish;
      if (cuba.fish && !cuba.pile) furnish(cuba);
    }
    for (const cuba of cubas) {
      if (!going().includes(cuba)) cuba.fish = 0;
      cuba.pile?.setLoad(shareOf(cuba) * FULL_BOXES);
      cuba.fill(shareOf(cuba)); // o gerador passa para o piso da popa
    }
  }
  /** Onde o dourado estaria: encostada à arte ou, de proa, na beira. aside: m para o lado. */
  function ride(cuba, dt, aside = 0) {
    const { position, rotation } = dourado.root;
    cuba.root.position.set(position.x + aside * Math.cos(dourado.heading), position.y, position.z - aside * Math.sin(dourado.heading));
    cuba.root.rotation.copyFrom(rotation);
    cuba.root.scaling.setAll(grown());
    cuba.root.position.y += AFLOAT * (grown() - 1);
    Object.assign(cuba, { x: cuba.root.position.x, z: cuba.root.position.z, heading: rotation.y });
    if (cuba.state !== 'carry') return;
    const working = dourado.beside;
    if (!cuba.men && working) furnish(cuba);
    cuba.man(!working);
    cuba.men?.show(working);
    if (working) {
      const cova = scooping.k > 0 ? BABYLON.Vector3.TransformCoordinates(scooping.from, BABYLON.Matrix.Invert(cuba.spotNode.computeWorldMatrix(true))) : null;
      cuba.men.update(dt, scooping.k, cova, true);
    } else {
      cuba.stroke += dt * 4.4;
      cuba.scull(cuba.stroke);
    }
  }
  /** O cabo da proa até ao poste da beira, que a segura contra as ondas. */
  function lash(cuba) {
    const bow = BABYLON.Vector3.TransformCoordinates(cuba.bow, cuba.root.computeWorldMatrix(true));
    const surface = (x, z) => Math.max(ocean.heightAt(x, z), ashore.groundAt(x, z));
    cuba.rope.draw(hang(bow, dourado.held, BABYLON.Vector3.Distance(bow, dourado.held) * 1.012, surface));
    cuba.rope.show(true);
  }
  /** Começa a venda: toda a que tem peixe vai para a beira, mesmo a que só agora o recebeu da proa da arte. */
  function toBeach() {
    for (const cuba of cubas) if (cuba.fish > 0 && cuba.state !== 'sell') {
      enter(cuba, 'sell');
      cuba.root.setEnabled(true);
    }
  }
  /** Na beira, à venda: uma ao lado da outra. */
  function atSale(dt) {
    cubas.filter(({ state }) => state === 'sell').reverse().forEach((cuba, i) => {
      ride(cuba, dt, i * BESIDE);
      if (dourado.moored || dourado.beaching) lash(cuba);
      else cuba.rope.show(false);
    });
    for (const cuba of cubas) ocean.load(cuba.index, cuba.fish > 0 || cuba.state === 'sell' ? cuba.root : null);
    for (const { pile } of cubas) pile?.update(dt);
  }
  const carriers = {
    size: CUBA,
    /** m entre a primeira e a última das que trazem peixe para vender. */
    get apart() { return Math.max(0, cubas.filter(({ state }) => state === 'sell').length - 1) * BESIDE; },
    /** Chama a que vai receber o peixe e diz onde ela está. */
    pick() {
      const list = order();
      carrier = list.find(({ fish, room }) => fish < room) ?? list[0];
      carrier.was = ['post', 'leave', 'back'].includes(carrier.state) ? 'post' : '';
      enter(carrier, 'carry');
      return { x: carrier.x, z: carrier.z };
    },
    /** Já recebeu: volta para o lugar da luz, ou espera pelo reboque. */
    done() {
      if (!carrier) return;
      const cuba = carrier;
      carrier = null;
      cuba.men?.show(false);
      if (cuba.was === 'post') enter(cuba, 'back');
      else wait(cuba);
    },
    get full() { return Boolean(carrier) && carrier.fish >= carrier.room; },
    get room() { return carrier ? carrier.room - carrier.fish : 0; },
    /** Parte cheia da que está a receber. */
    get share() { return carrier?.room ? carrier.fish / carrier.room : 0; },
    /** m de peixe na que está a vender, nas medidas do casco. */
    get heap() { return Math.max(0, (cubas.find(({ state, fish }) => state === 'sell' && fish > 0)?.pile?.topAt(0, 0.2) ?? HOLD_Y) - HOLD_Y); },
    load: stowFish,
    scoop(k, from) { scooping = { k, from }; },
  };

  for (const cuba of cubas) {
    cuba.rig(0);
    beach(cuba);
  }
  return {
    colliders,
    /** Para o dourado, quando não o há: ver small em dourado.js. */
    carriers,
    /** Outra rapa: volta tudo a terra. rooms: caixas que leva cada cuba, a maior primeiro. */
    refit(rooms) {
      carrier = null;
      train = [];
      for (const cuba of cubas) {
        cuba.room = rooms[CUBAS - 1 - cuba.index] ?? 0;
        beach(cuba);
      }
    },
    /** Quantos chateiros há, para as duas chatas. São 2, um em cada, ou 4, dois em cada. */
    crew(men) {
      for (const cuba of cubas) {
        cuba.staff(cuba.index ? Math.ceil(men / 2) : Math.floor(men / 2));
        posture(cuba);
      }
    },
    /** A que está presa à arte, na boia: { root } ou undefined. */
    get berthed() { return cubas.find(({ state }) => state === 'berth'); },
    /** Caixas nas cubas que vão a reboque da arte. */
    get towed() { return boat === arte ? train.reduce((sum, { fish }) => sum + fish, 0) : 0; },
    /** Quantas vão hoje ao mar. */
    get count() { return kit.cubas; },
    /** Durante a venda o resto espera, mas o peixe sai das cubas. */
    sell(dt) {
      toBeach();
      atSale(dt);
    },
    /** Quantas levam luz hoje. */
    get lamps() { return going().filter(({ sets }) => sets).length; },
    /** As que estão fixas no mar: { x, z }. */
    get posts() { return cubas.filter(({ state }) => state === 'post'); },
    /** Os lugares das que estão fixas ou a caminho de lá: { cuba, x, z }. */
    get places() { return cubas.filter(({ state }) => state === 'post' || state === 'back').map((cuba) => ({ cuba, x: cuba.place.x, z: cuba.place.z })); },
    /** A que vai a voltar para o seu lugar, se houver: { blocked } com a arte em cima dele. */
    get returning() {
      const cuba = cubas.find(({ state }) => state === 'back');
      return cuba ? { blocked: Math.hypot(cuba.place.x - arte.position.x, cuba.place.z - arte.position.z) < AROUND } : null;
    },
    shining: (cuba) => dark && cuba.sets > 0 && cuba.state === 'post' && cuba.time > SETTLING,
    /** A última do reboque, que é a primeira a largar-se. */
    get next() { return train.at(-1) ?? null; },
    /** Larga a última do reboque, que fica fixa onde está. */
    drop() {
      const cuba = train.at(-1);
      play('plunge', 0.7, cuba, 30);
      cuba.place = { x: cuba.x, z: cuba.z };
      enter(cuba, 'post');
    },
    /** A que está em terra vai levar os homens: devolve-a, para quem a conduz. */
    ferry() {
      enter(landing(), 'ferry');
      return landing();
    },
    /** Já com todos embarcados, a de terra junta-se à fila; se não vai ao mar, volta à areia. */
    gather() {
      boat = arte;
      train = [];
      if (kit.cubas < CUBAS && owned() !== 1) beach(cubas[0]);
      train = going();
      for (const cuba of train) {
        enter(cuba, 'berth');
        cuba.rope.show(true);
      }
      line();
    },
    /** De um dia para o outro: uma volta para a areia. */
    part() { beach(landing()); },
    /** Vai-se embora do pesqueiro: as que estão no mar voltam todas ao reboque. */
    regroup() {
      for (const cuba of going()) if (!train.includes(cuba)) join(cuba);
      line();
    },
    /** A que ficou na areia não se vê do pesqueiro. */
    conceal(on) { far = on; },
    /** O mestre quer mudá-la de lugar: volta para o reboque. */
    take(cuba) { join(cuba); },

    /**
     * moored: a arte está na boia. lance: '' (sem rede na água), 'open' (rede a sair), 'closed' (cerco fechado) ou
     * 'laden' (a arte leva o saco cheio).
     * enclosed: as cubas à volta das quais a rede saiu; gate: por onde podem sair, com ele aberto. light: a cuba que tem o peixe; blinking: a chamar a arte.
     * waterAt(x, z): a corrente, em m/s. night: levam gerador e luzes. isDark: já escureceu. eye: a câmara.
     */
    update(dt, { moored, lance, enclosed, gate, light, blinking, night, isDark, eye, waterAt }) {
      dark = isDark;
      if (boat === dourado && tug() !== dourado) handOver();
      time += dt;
      step = dt;
      const moved = puller === boat ? Math.hypot(boat.position.x - at.x, boat.position.z - at.z) : 0;
      puller = boat;
      Object.assign(at, { x: boat.position.x, z: boat.position.z });
      const jumped = Math.hypot(arte.position.x - last.x, arte.position.z - last.z) > JUMP;
      Object.assign(last, { x: arte.position.x, z: arte.position.z });
      if (moored) {
        const [first, second] = cubas; // uma em terra, a outra bem presa à popa da arte
        for (const cuba of cubas) if (dourado.small && dourado.moored && cuba.fish > 0 && cuba.state !== 'sell') enter(cuba, 'sell');
        const toSell = (cuba) => cuba.state === 'sell' && cuba.fish > 0;
        if (!toSell(first) && !['shore', 'ferry', 'berth'].includes(first.state)) beach(first);
        if (toSell(second) || owned() === 0) { /* na beira, ou esta rapa não a tem */ } else if (owned() === 1 ? !['shore', 'ferry', 'berth'].includes(second.state) : second.state !== 'berth') {
          boat = arte;
          train = [second];
          enter(second, 'berth');
          second.rope.show(true);
          line();
        } else if (jumped) line();
      } else if (going().some(({ state }) => state === 'shore' || state === 'berth' || state === 'sell')) {
        // A arte saiu da boia: já as leva a reboque.
        for (const cuba of going()) {
          enter(cuba, 'tow');
          cuba.rope.show(true);
        }
        boat = tug();
        train = going();
        line();
      } else if (jumped) line();
      if (lance === 'open') for (const cuba of [...train]) wait(cuba);
      if (lance === 'closed') for (const cuba of enclosed) if (cuba.state === 'post' || cuba.state === 'back') enter(cuba, 'leave');
      if (!lance || lance === 'laden') for (const cuba of cubas) if (cuba.state === 'leave') enter(cuba, 'back');
      if (!lance) {
        for (const cuba of cubas.filter(({ state }) => state === 'aside')) {
          const lost = Math.hypot(cuba.x - boat.position.x, cuba.z - boat.position.z) > LOST;
          join(cuba);
          if (lost) line();
        }
      }
      for (const cuba of cubas) {
        share(cuba, night);
        cuba.time += dt;
        if (lance === 'open' && enclosed.includes(cuba)) { // dentro do cerco, vai com a corrente, como o peixe
          cuba.x += ocean.current.x * dt;
          cuba.z += ocean.current.z * dt;
          if (gate && cuba.state !== 'leave' && mustGo(cuba, gate)) enter(cuba, 'leave');
          if (gate && cuba.state === 'leave') slipOut(cuba, gate, dt);
        } else if (cuba.state === 'post') { // assenta no lugar certo, que a corrente leva
          const water = waterAt(cuba.place.x, cuba.place.z);
          if (seabedAt(cuba.place.x, cuba.place.z) > AGROUND) {
            cuba.place.x += water.x * DERIVA_DA_CUBA * dt;
            cuba.place.z += water.z * DERIVA_DA_CUBA * dt;
          }
          const ease = 1 - Math.exp(-dt);
          cuba.x += (cuba.place.x - cuba.x) * ease;
          cuba.z += (cuba.place.z - cuba.z) * ease;
        } else if (cuba.state === 'leave') leave(cuba, dt);
        else if (cuba.state === 'back') goBack(cuba, dt);
        else if (cuba.state === 'aside') standBy(cuba, lance, dt);
      }
      for (const cuba of train) follow(cuba, moved, dt);
      atSale(dt);
      for (const cuba of cubas) {
        const shown = ours().includes(cuba) && !(far && cuba.state === 'shore');
        if (cuba.root.isEnabled(false) !== shown) cuba.root.setEnabled(shown);
        if (cuba.state === 'carry') ride(cuba, dt);
        else if (cuba.state !== 'shore' && cuba.state !== 'sell') float(cuba);
        ocean.load(cuba.index, shown && (cuba.fish > 0 || cuba.state === 'carry') ? cuba.root : null);
        block(cuba);
        const calling = blinking && cuba === light;
        const lit = dark && cuba.sets > 0 && cuba.state === 'post' && cuba.time > SETTLING && (!calling || time % (2 * BLINK) < BLINK);
        cuba.lamps.update(lit && cuba.leds, eye);
        cuba.sink(!cuba.deep ? '' : cuba.state === 'post' && cuba.time > SETTLING ? 'sunk' : 'stowed', lit);
        ocean.setLamp(cuba.index, cuba.x, cuba.z, lit && cuba.leds ? 1 : 0, lit && cuba.deep ? 1 : 0);
      }
      arte.tail = boat === arte && train.length ? reachOf(train[0], GAP) + train[0].half * grown() + (train.length - 1) * (reachOf(train[0], LINK) + train[0].half * grown()) : 0;
      arte.convoy = dourado.small || !dourado.escorting ? 0 : boat === dourado ? 1 + train.length : 1;
      const [side, up, ahead] = cleat();
      for (const cuba of train) {
        const bow = BABYLON.Vector3.TransformCoordinates(cuba.bow, cuba.root.computeWorldMatrix(true));
        const first = leaderOf(cuba);
        const hitch = BABYLON.Vector3.TransformCoordinates(first ? first.stern : v3(-side, up, ahead), (first ?? boat).root.computeWorldMatrix(true));
        cuba.rope.draw(hang(hitch, bow, BABYLON.Vector3.Distance(hitch, bow) * SLACK, ocean.heightAt), ROPE * grown());
      }
    },
  };
}
