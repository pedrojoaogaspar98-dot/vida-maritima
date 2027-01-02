// As duas cubas. Paradas, a que tem âncora fica fundeada no raso, mais perto da terra do que os outros barcos, e a que não tem fica encostada ao dourado (sem ele, à arte), com o material das duas. No mar vão a reboque, em fila, cada uma com o seu peso e a sua inércia: só o cabo as puxa (ver towing.js).
// Quem as reboca: o dourado, se a rapa o tem, e então a arte nunca leva cabo nenhum; senão, a arte. Vão sempre atrás de quem as puxa. O dourado leva-as também durante o lanço e, cheio, à beira; a arte não pode dar a volta
// com elas: ao arrear a rede soltam o cabo, esperam fora do cerco e voltam ao reboque no fim da alagem. De noite, no destino,
// larga-se uma de cada vez, onde o jogador quiser, e cada uma fica fixa no seu lugar, com a luz acesa. A que fica dentro
// do cerco apaga e sai sozinha pela abertura, antes de a volta fechar; se não der tempo, sai depois por cima das boias. Com a rede arrumada, volta à ginga para o lugar dela. Só mudam de lugar
// se o mestre as levar outra vez a reboque.
import { HOLD_Y, boatMaterials, closestSection } from './arte.js';
import { ROPE, createCuba } from './cuba.js';
import { DERIVA_DA_CUBA } from './current.js';
import { createSwarm } from './catch.js';
import { createCubaWater } from './cubawater.js';
import { play } from './effects.js';
import { FULL_BOXES } from './fish.js';
import { DUMP, createPile } from './pile.js';
import { STERN_HITCH, lineAboard } from './lashing.js';
import { createRope, createSlackRope, hang } from './ropes.js';
import { createUnloaders } from './salabardo.js';
import { seabedAt } from './shoal.js';
import { rock, towStep } from './towing.js';
import { CUBA, settleTo, weighCuba } from './weight.js';

export const CUBAS = 2;
const BIG = { wide: 1, long: 1, rail: 1.3 };   // casco da arte e do dourado, nas medidas deles; rail: m até à borda
const SMALL = { wide: CUBA.wide, long: CUBA.long, rail: 0.68 };
const SIZE = { arte: 1, dourado: 0.9 }; // as medidas do dourado são as da arte, mais pequenas
const APART = 1.25;                  // m do meio do barco à fila, para bombordo
const GAP = 3.1;                     // m de cabo da popa à proa da primeira
const LINK = 2.65;                   // e da popa dessa à proa da segunda
const SLACK = 1.16;                  // vezes a distância: o cabo vai em folga, na boia e a chegar-se
const BELLY = [1.03, 1.014];         // vezes o cabo que já puxa, e vezes a distância: esticado, fica sempre com uma barriga
const HUM = 0.011;                   // m que o cabo esticado vibra, por cada m/s
const KNOCK = 3;                     // m/s: mais depressa do que isto, larga-se mais à frente até parar
const ROCK = { roll: 2.3, pitch: 2.9, still: 0.16, going: 0.55 }; // o balanço dela: rad/s, e quanto amortece parada e a andar
const BOW_UP = 0.065;                // rad que a proa levanta, a andar
const LAZY_ROLL = 0.05;              // rad do vaivém dela, parada
const SWAY = [1.1, 0.5];             // nas curvas cada uma vem atrasada da que a puxa: por segundo, e rad no máximo
const CLEAR = 3.3;                   // m: por onde passam ao lado do barco e da fila, a caminho do lugar
const PACE = 1.9;                    // m/s à ginga
const TURN = 0.7;                    // rad/s
const REEL = 2.6;                    // m/s, a chegarem-se quando voltam a ser rebocadas
const JUMP = 8;                      // m numa só imagem: a arte mudou de sítio, não navegou
const SETTLING = 3;                  // s até acender, depois de largada
const AGROUND = 9;                   // m de fundo: daqui para a praia os homens já não a deixam ir
const LOST = 70;                     // m da arte: o reboque já não a vai buscar, volta por si
const BLINK = 0.45;                  // s acesa e s apagada, a chamar a arte
const WAY_OUT = [[-7, 35], [17, 15], [14, -8]]; // saída do cerco e volta à arte, pela proa
const MARGIN = 8;                    // s de folga, a sair do cerco à frente da arte
const ASIDE = [[24, -6], [24, -14]]; // onde esperam, a estibordo de onde a arte larga a rede
const NEARBY = [[7, -17], [7, -25]]; // e com o cerco fechado, à popa da arte
const THROW = 13;                    // m a que os homens já apanham o cabo, a chegar-se ao reboque
const AROUND = 9;                    // m: por onde contorna a arte, a caminho do lugar
const FISH = 320;                    // peixes à vista em cada cuba
/** O interior da cuba (ver pile.js): cheia, o peixe cobre-a de uma ponta à outra, também por cima dos dois pisos. */
const SPACE = { middle: 0.1, aft: 4.1, fore: 3.35, start: 0.5, top: 1.02, heavy: 48, full: FULL_BOXES, dump: DUMP };
const SCOOPING = { x: -0.18, y: -0.54, z: 0.3, size: 0.9, floor: 0.65 }; // onde trabalham os do salabardo, com a borda à altura da mão
const BESIDE = 2.7;                  // m entre as duas cubas, na beira
const ROAD = { x: 27, z: -250, swing: 3.9, scope: 5 }; // onde larga a âncora, com uns 2 m de água; m da âncora ao meio dela, e de cabo para a frente
const HUG = { ahead: -2.2, gap: 1.07, nudge: 0.1 }; // encostada a outro barco, a bombordo: m para a popa, do casco dele ao meio dela, e quanto vai e vem
const BEACHED = 0.62 * CUBA.high;    // m da origem à quilha: pousada na areia
const AFLOAT = CUBA.float * CUBA.high; // m da água à origem, vazia

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const mix = (a, b, k) => a + (b - a) * k;
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** kit: quantas vão hoje ao mar e com que luz (ver kit.js); com uma só, a de terra leva os homens e volta à areia. arte e dourado: quem as pode rebocar. É o dourado, se a rapa o tem; senão, a arte. ashore: { spots, groundAt }, onde esperam em terra. owned(): quantas cubas tem a rapa; null, sem trabalho ainda. worn(): parte da ginga que os cascos ainda dão (ver hulls.js). */
export function createTow(scene, arte, dourado, ocean, ashore, kit = { cubas: CUBAS, lights: 'leds' }, worn = () => 1, owned = () => CUBAS) {
  const mats = boatMaterials(scene);
  // Numa rapa sem dourado recebem elas o peixe: 'carry' (a ir ou encostada à arte, por onde o dourado iria) e 'sell' (na beira, à venda).
  // state: 'shore' (fundeada no raso, sem ninguém), 'berth' (presa ao dourado ou à arte, sem ninguém: beside, encostada, ou em fila), 'ferry' (a levar os homens, embark.js), 'tow' (a reboque), 'post' (fixa, com a luz), 'leave' (a sair do cerco), 'back' (a voltar
  // para o lugar) ou 'aside' (à espera, fora do cerco) ou 'away' (na beira, com o dourado, longe da vista). place: o lugar onde o mestre a pôs.
  const cubas = Array.from({ length: CUBAS }, (_, i) => ({
    ...createCuba(scene, i), rope: createRope(scene, mats.rope, ROPE), index: i, state: '', place: null, x: 0, z: 0, heading: 0, leg: 0, stroke: i, time: 0, load: 0,
    trail: 0, vx: 0, vz: 0, spin: 0, shove: { x: 0, z: 0, off: { x: 0, z: 0 } }, hitch: null, tug: null, slack: createSlackRope(), roll: { at: 0, v: 0 }, pitch: { at: 0, v: 0 }, seen: null, sunk: { at: 0, v: 0 }, tied: false, sets: 0, leds: true, deep: false, fish: 0, room: 0, was: '', pile: null, men: null, // a reboque: rumo atrasado e se já lá chegou; os geradores que leva, e que luz: na borda ou do fundo
  }));
  /** As que vão ao mar: com uma só, é a que está presa à arte. */
  const going = () => cubas.slice(CUBAS - kit.cubas);
  /** As desta rapa: as outras nunca se veem. */
  const ours = () => (owned() === null ? [] : owned() === 1 ? [cubas[1]] : owned() === 0 ? [] : cubas);
  /** A que espera na areia pelos homens. */
  const landing = () => (owned() === 1 ? cubas[1] : cubas[0]);
  const has = () => !dourado.small;
  const tug = () => (has() ? dourado : arte);
  /** O dourado foi à beira: não há quem as reboque. */
  const alone = () => has() && dourado.resting;
  let far = false;       // tão longe que a da areia não se vê
  let carrier = null;    // a que está a receber o peixe
  let scooping = { k: 0, from: null };
  const wash = createCubaWater(scene, ocean);
  // O cabo delas a bordo da arte: de um molho no piso da popa, por cima da borda.
  const line0 = lineAboard(scene, arte.root, mats, [v3(...STERN_HITCH.arte), v3(-0.9, 1.315, -4.46), v3(-0.9, 1.28, -4.32), v3(-0.9, 0.96, -4.27), v3(-0.92, 0.92, -4.24)], ROPE, 0.15);
  line0.setEnabled(false);
  const aboard = { towed: false, hitched: (on) => line0.setEnabled(on) };
  const carried = { towed: false, hitched: (on) => dourado.hitched(on) };
  const last = { x: Infinity, z: 0 };
  const at = { x: 0, z: 0 }; // e onde estava o barco que as leva
  let puller = null;
  const way = { x: 0, z: 0 }; // m/s a que ele anda
  const host = { x: 0, z: 0 }; // e a que anda a arte
  let swell = 1;              // vezes que se via maior, na imagem anterior
  let boat = arte;    // de quem vai o reboque preso
  let train = [];     // as que vão a reboque, em fila: a primeira presa à popa do barco, a bombordo; a outra, presa a ela
  let time = 0;
  let step = 0;       // s desta imagem
  let loading = null; // no embarque, o que já lá estava da semana: { gens, crates, deep } (ver store.js)
  let people = 2;     // chateiros
  let dark = false;   // já escureceu: só então se acendem

  /** Onde a que não tem âncora se encosta: ao dourado, fundeado, ou, se não o há ou anda fora, à arte. */
  const quay = () => (has() && dourado.anchored ? dourado : arte);

  const seenFrom = ({ position, heading }, side, ahead) => {
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    return { x: position.x + side * cos + ahead * sin, z: position.z - side * sin + ahead * cos };
  };
  const ofArte = (side, ahead) => seenFrom(arte, side, ahead);
  /** Por onde o cabo sai da popa, a bombordo, nas medidas do barco. */
  const cleat = () => (boat === arte ? STERN_HITCH.arte : STERN_HITCH.dourado);
  /** O mesmo, no tamanho com que a arte se vê: de cima parece maior, e as cubas não podem ficar debaixo dela. */
  /** O casco de um barco, para o cabo se desviar dele. */
  const hullOf = (root, { wide, long, rail }) => {
    const matrix = root.computeWorldMatrix(true);
    return { matrix, inverse: BABYLON.Matrix.Invert(matrix), beamAt: (z) => closestSection(z / long).beam * wide, stern: -4.63 * long, bow: 4.52 * long, rail };
  };
  const corner = () => cleat().map((n) => n * boat.grow * (boat === arte ? SIZE.arte : SIZE.dourado));
  /** Vezes que as cubas crescem na vista de cima: tanto como a arte e o dourado, para se verem do tamanho certo ao lado deles. Só aparência. */
  const grown = () => arte.grow;
  /** A que vai à frente dela na fila; nenhuma: está presa ao barco. */
  const leaderOf = (cuba) => train[train.indexOf(cuba) - 1] ?? null;
  /** m de cabo, com os barcos do tamanho com que se veem. */
  const ropeOf = (gap) => gap * mix(1, grown(), 0.5);
  /** m da popa de quem a puxa até ao meio dela. */
  const reachOf = (cuba, gap) => ropeOf(gap) + cuba.half * grown();
  /** O sítio dela a reboque: atrás do canto de bombordo da popa ou, se for a segunda, atrás da primeira. */
  const berthOf = (cuba) => {
    if (cuba.beside) return seenFrom(boat, -closestSection(0).beam * (boat === arte ? SIZE.arte : SIZE.dourado) - HUG.gap - HUG.nudge * (1 + Math.sin(time * 0.9)), HUG.ahead + 0.15 * Math.sin(time * 0.5));
    const first = leaderOf(cuba);
    if (first) return seenFrom({ position: seenFrom({ position: first, heading: first.heading }, 0, -first.half * grown()), heading: cuba.trail }, 0, -reachOf(cuba, LINK));
    const [side, , ahead] = corner();
    return seenFrom({ position: seenFrom(boat, side, ahead), heading: cuba.trail }, -side - APART * boat.grow, -reachOf(cuba, GAP));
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
    cuba.beside = false;
    cuba.time = cuba.leg = 0;
    cuba.out = false; // já fora do cerco, pela abertura
    posture(cuba);
    if (state !== 'tow' && state !== 'berth') train = train.filter((other) => other !== cuba);
    if (state === 'shore' || state === 'berth' || state === 'tow' || state === 'post') cuba.scull(null);
    cuba.man(state !== 'shore' && state !== 'berth');
    if (state !== 'tow' && state !== 'berth') cuba.rope.show(false);
    cuba.slack.drop();
    cuba.roped = false;
  }

  /** Presa outra vez, à mesma pressa de quem a puxa. */
  function catchUp(cuba) {
    Object.assign(cuba, { tied: true, vx: way.x, vz: way.z, spin: 0, hitch: null, tug: null });
    if (cuba.state === 'tow' && !cuba.roped) dress(cuba, true);
  }

  /** Já no lugar delas, em fila. */
  function line() {
    for (const cuba of train) {
      cuba.trail = boat.heading;
      Object.assign(cuba, berthOf(cuba), { heading: boat.heading, seen: null });
      catchUp(cuba);
      float(cuba);
    }
  }

  /** Fundeada no lugar dela, com a proa à vaga. */
  function beach(cuba) {
    enter(cuba, 'shore');
    cuba.seen = null;
    cuba.rope.show(true);
    swing(cuba);
  }
  function swing(cuba) {
    cuba.heading = -Math.PI / 2 + 0.26 * Math.sin(time * 0.15 + 1) + 0.06 * Math.sin(time * 0.43);
    Object.assign(cuba, seenFrom({ position: ROAD, heading: cuba.heading }, 0, -ROAD.swing));
  }
  /** O cabo da âncora, do bico até ao fundo. */
  function drawAnchor(cuba) {
    const bow = BABYLON.Vector3.TransformCoordinates(cuba.bow, cuba.root.computeWorldMatrix(true));
    const { x, z } = seenFrom({ position: bow, heading: cuba.heading }, 0, ROAD.scope);
    cuba.rope.draw(hang(bow, v3(x, ashore.groundAt(x, z), z), BABYLON.Vector3.Distance(bow, v3(x, ashore.groundAt(x, z), z)) * 1.02, () => -Infinity));
  }

  /** A que não tem âncora encosta-se, com o cabo da proa dela à proa do outro. Antes de o dia acabar, na arte, fica à popa: é por bombordo que lá encosta quem leva os homens e o peixe. */
  function park(cuba, beside = true) {
    boat = quay();
    train = [cuba];
    enter(cuba, 'berth');
    cuba.beside = beside;
    cuba.rope.show(true);
    line();
  }

  /** Com o cabo na mão ou, ainda longe, à ginga. */
  function dress(cuba, roped) {
    cuba.roped = roped;
    cuba.rope.show(roped);
    cuba.scull(roped ? null : cuba.stroke);
    cuba.pose(roped ? 'tow' : 'row');
  }

  /** Volta para o reboque, para o fim da fila. */
  function join(cuba) {
    if (!train.length) boat = tug();
    enter(cuba, 'tow');
    train.push(cuba);
    Object.assign(cuba, { tied: false, trail: boat.heading });
    dress(cuba, false);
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

  /** A reboque, no mar: só o cabo a puxa, e ela vem com o peso dela (ver towing.js). */
  /** Os barcos que ela tem de deixar passar: a arte, quando é o dourado que a leva, e as cubas largadas. */
  const others = (size) => [
    ...(boat === arte ? [] : [{ x: arte.position.x, z: arte.position.z, heading: arte.heading, half: 3.8 * size, beam: 2 * size, vx: host.x, vz: host.z }]),
    ...cubas.filter(({ state }) => state === 'post').map(({ x, z, heading }) => ({ x, z, heading, half: 1.9 * size, beam: 1.4 * size, vx: 0, vz: 0 })),
  ];

  function trailBehind(cuba, dt) {
    const first = leaderOf(cuba);
    const size = grown();
    const hitch = hitchOf(cuba, size);
    const from = cuba.hitch ?? { x: hitch.x - way.x * dt, z: hitch.z - way.z * dt };
    const last = train.at(-1);
    const hull = first ? { x: first.x, z: first.z, heading: first.heading, half: 1.9 * size, beam: 0.95 * size, stern: first.half * size } : { x: boat.position.x, z: boat.position.z, heading: boat.heading, half: 3.5 * size, beam: 1.45 * size, stern: -corner()[2] };
    cuba.tug = towStep(cuba, {
      hitch: { ...hitch, fromX: from.x, fromZ: from.z }, hull, shun: others(size),
      length: ropeOf(first ? LINK : GAP), ahead: cuba.bow.z * size, half: cuba.half * size, beam: 0.9 * size, fish: shareOf(cuba),
      behind: cuba !== last && last.tug ? { ...last.tug, side: cuba.stern.x * size, ahead: cuba.stern.z * size } : null,
      time, seed: 2.1 * cuba.index,
    }, dt);
    cuba.hitch = hitch;
    cuba.trail = cuba.heading;
  }

  /** A ponta de quem a puxa, onde o cabo dela prende, com os barcos deste tamanho. */
  function hitchOf(cuba, size) {
    const first = leaderOf(cuba);
    const [side, , ahead] = corner();
    return first ? seenFrom({ position: first, heading: first.heading }, first.stern.x * size, first.stern.z * size) : seenFrom(boat, side, ahead);
  }

  /** A vista chega-se ou afasta-se e os barcos mudam de tamanho: a fila acompanha, com o cabo tão esticado ou mole como estava. */
  function regrow(dt) {
    const was = swell;
    swell = grown();
    if (was === swell) return;
    const rope = mix(1, swell, 0.5) / mix(1, was, 0.5);
    for (const cuba of train) if (cuba.tied && cuba.state === 'tow' && cuba.hitch) {
      const nose = (size) => ({ x: Math.sin(cuba.heading) * cuba.bow.z * size, z: Math.cos(cuba.heading) * cuba.bow.z * size });
      const [old, now, there] = [nose(was), nose(swell), hitchOf(cuba, swell)];
      const hitch = { x: there.x - way.x * dt, z: there.z - way.z * dt }; // onde estava na imagem anterior: o andar desta conta-se a seguir
      const [dx, dz] = [cuba.x + old.x - cuba.hitch.x, cuba.z + old.z - cuba.hitch.z];
      Object.assign(cuba, { x: hitch.x + dx * rope - now.x, z: hitch.z + dz * rope - now.z, hitch });
    }
  }

  /** m da proa dela a onde o cabo prende. */
  function roomTo(cuba) {
    const { x, z } = hitchOf(cuba, grown());
    return Math.hypot(x - cuba.x - Math.sin(cuba.heading) * cuba.bow.z * grown(), z - cuba.z - Math.cos(cuba.heading) * cuba.bow.z * grown());
  }

  /** A chegar-se ao reboque, ou presa na boia. moved: m que o barco andou nesta imagem. */
  function follow(cuba, moved, dt) {
    const heading = (leaderOf(cuba) ?? boat).heading + (cuba.beside ? 0.025 * Math.sin(time * 0.7) : 0);
    const late = wrap(cuba.trail - heading) * Math.exp(-SWAY[0] * dt);
    cuba.trail = heading + Math.max(-SWAY[1], Math.min(SWAY[1], late));
    const to = cuba.tied ? berthOf(cuba) : wayTo(cuba);
    const [dx, dz] = [to.x - cuba.x, to.z - cuba.z];
    const far = Math.hypot(dx, dz);
    const step = REEL * dt + moved;
    if (cuba.tied || far <= step) {
      const berth = berthOf(cuba);
      Object.assign(cuba, to);
      if (!cuba.tied && Math.hypot(berth.x - cuba.x, berth.z - cuba.z) <= step) catchUp(cuba);
    } else {
      cuba.x += (dx / far) * step;
      cuba.z += (dz / far) * step;
    }
    if (cuba.state === 'tow') {
      const near = cuba.tied || roomTo(cuba) < THROW * mix(1, grown(), 0.5);
      if (near !== cuba.roped) dress(cuba, near);
      if (!near) cuba.scull(cuba.stroke += 4.4 * dt);
    }
    const aim = cuba.tied || far < 0.5 ? cuba.trail : Math.atan2(dx, dz);
    cuba.heading += wrap(aim - cuba.heading) * (1 - Math.exp(-3 * dt));
  }

  /** Na boia, o material das duas fica na que está presa à arte; a de terra vai vazia, para levar os homens. */
  function share(cuba, night) {
    const parked = cuba.state === 'shore' || cuba.state === 'berth' || cuba.state === 'ferry';
    const sure = cuba.index === CUBAS - 1; // esta vai sempre ao mar: é ela que leva a luz do fundo
    const leds = loading ? loading.crates > 0 : kit.lights !== 'deep';
    const sets = loading ? (sure ? loading.gens : 0) : !night ? 0 : owned() === 1 ? Number(cuba === cubas[1]) : !leds ? Number(sure) : parked ? kit.cubas * cuba.index : 1;
    cuba.deep = loading ? sure && loading.deep : night && sure && kit.lights !== 'leds';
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

  const PARKED = (cuba) => cuba.state === 'shore' || (cuba.state === 'berth' && cuba.beside);
  /** O que outro casco lhe deu, a desfazer-se; presa, o cabo trá-la outra vez para o lugar. */
  function yieldTo(cuba, dt) {
    const { shove } = cuba;
    const parked = PARKED(cuba);
    for (const axis of ['x', 'z']) {
      if (parked) {
        shove.off[axis] += shove[axis] * dt;
        shove[axis] -= (0.9 * shove[axis] + 0.5 * shove.off[axis]) * dt;
        cuba[axis] += shove.off[axis];
      } else {
        shove.off[axis] = 0;
        shove[axis] *= Math.exp(-1.2 * dt);
        if (cuba.state !== 'berth') cuba[axis] += shove[axis] * dt;
      }
    }
  }
  /** O casco de uma cuba, para as batidas (ver bump.js). */
  function bodyOf(cuba) {
    const [size, towed] = [grown(), cuba.state === 'tow' && cuba.tied];
    return {
      craft: cuba, kind: 'cuba', mine: true, x: cuba.x, z: cuba.z, heading: cuba.heading, half: cuba.half * size, beam: 0.88 * size, mass: 0.9 + 1.5 * shareOf(cuba),
      fixed: cuba.state === 'berth' && !cuba.beside, leader: towed ? leaderOf(cuba) ?? (boat === arte ? arte : dourado.root) : cuba.beside ? (boat === arte ? arte : dourado.root) : null,
      vx: towed ? cuba.vx : cuba.shove.x + Math.sin(cuba.heading) * (cuba.speed ?? 0), vz: towed ? cuba.vz : cuba.shove.z + Math.cos(cuba.heading) * (cuba.speed ?? 0), spin: towed ? cuba.spin : 0,
      move(dx, dz) {
        cuba.x += dx;
        cuba.z += dz;
        if (PARKED(cuba)) Object.assign(cuba.shove.off, { x: cuba.shove.off.x + dx, z: cuba.shove.off.z + dz });
        if (cuba.state === 'post') Object.assign(cuba.place, { x: cuba.place.x + dx, z: cuba.place.z + dz });
      },
      kick(vx, vz, spin) {
        if (towed) Object.assign(cuba, { vx: cuba.vx + vx, vz: cuba.vz + vz, spin: cuba.spin + spin });
        else {
          Object.assign(cuba.shove, { x: cuba.shove.x + vx, z: cuba.shove.z + vz });
          cuba.heading += 0.3 * spin;
        }
        cuba.roll.v += Math.max(-1.2, Math.min(1.2, 0.4 * (vx * Math.cos(cuba.heading) - vz * Math.sin(cuba.heading))));
      },
    };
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
    const level = (bow + stern + right + left) / 4 + (AFLOAT - sink) * size;
    const { position, rotation, scaling } = cuba.root;
    // O balanço é dela, e não o da arte: as ondas, os puxões do cabo e as curvas vão-na mexendo; a andar assenta, parada balança mais.
    const was = cuba.seen;
    const [vx, vz] = was && step > 0 ? [(cuba.x - was.x) / step, (cuba.z - was.z) / step] : [0, 0];
    const jumped = !was || Math.hypot(cuba.x - was.x, cuba.z - was.z) > 1 + 15 * step;
    const ease = 1 - Math.exp(-4 * step);
    const now = jumped ? { x: cuba.x, z: cuba.z, vx: way.x * Number(cuba.tied), vz: way.z * Number(cuba.tied), heading: cuba.heading } : { x: cuba.x, z: cuba.z, vx: was.vx + (vx - was.vx) * ease, vz: was.vz + (vz - was.vz) * ease, heading: cuba.heading };
    const jerk = jumped || !step ? { side: 0, fore: 0 } : { side: ((now.vx - was.vx) * cos - (now.vz - was.vz) * sin) / step, fore: ((now.vx - was.vx) * sin + (now.vz - was.vz) * cos) / step };
    cuba.seen = now;
    cuba.speed = now.vx * sin + now.vz * cos;
    const pace = Math.min(1, Math.abs(cuba.speed) / 4);
    const calm = mix(ROCK.still, ROCK.going, pace) * (1 + 0.5 * shareOf(cuba));
    const lazy = LAZY_ROLL * (1 - 0.65 * pace) * (Math.sin(time * 1.27 + 2 * cuba.index) + 0.5 * Math.sin(time * 0.71 + cuba.index));
    const lean = Math.max(-0.12, Math.min(0.12, -0.035 * jerk.side)); // um puxão de lado deita-a para lá
    const nod = Math.max(-0.06, Math.min(0.06, 0.016 * jerk.fore)); // e um para a frente levanta-lhe a proa
    const roll = rock(cuba.roll, (Math.atan2(right - left, 1.8 * size) + lazy + lean) * (1 - 0.35 * shareOf(cuba)), ROCK.roll, calm, step);
    const pitch = rock(cuba.pitch, Math.atan2(stern - bow, 3.8 * size) - BOW_UP * pace - nod, ROCK.pitch, calm, step);
    const firm = jumped || cuba.state === 'ferry' || Math.abs(level - position.y) > 1;
    position.set(cuba.x, firm ? level : position.y + (level - 0.03 * size * pace - position.y) * (1 - Math.exp(-5 * step)), cuba.z);
    scaling.setAll(size);
    rotation.set(pitch, cuba.heading, roll);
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
      people = men;
      for (const cuba of cubas) {
        cuba.staff(cuba.index ? Math.ceil(men / 2) : Math.floor(men / 2));
        posture(cuba);
      }
    },
    /** Só com o que já lá estava, enquanto o material vai a caminho; null: com tudo. */
    set loading(now) { loading = now; },
    /** A carregar só vai um chateiro em cada, para dar lugar; no fim, os de sempre. */
    crewed(each = null) {
      if (each === null) return this.crew(people);
      for (const cuba of cubas) { cuba.staff(each); posture(cuba); }
      return undefined;
    },
    /** A que leva os geradores e as luzes ao mar. */
    get lit() { return owned() ? cubas[1] : null; },
    /** Sai do reboque para ir buscar material. */
    lend(cuba) { if (cuba.state !== 'ferry') enter(cuba, 'ferry'); },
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
    /** Os cascos das que se veem e não são levadas por uma cena. */
    get bodies() { return cubas.filter((cuba) => ours().includes(cuba) && ['shore', 'berth', 'tow', 'post', 'leave', 'back', 'aside'].includes(cuba.state) && !(far && cuba.state === 'shore')).map(bodyOf); },
    /** As que estão fixas no mar: { x, z }. */
    get posts() { return cubas.filter(({ state }) => state === 'post'); },
    /** Os lugares das que estão fixas ou a caminho de lá: { cuba, x, z }. */
    get places() { return cubas.filter(({ state }) => state === 'post' || state === 'back').map((cuba) => ({ cuba, x: cuba.place.x, z: cuba.place.z })); },
    shining: (cuba) => dark && cuba.sets > 0 && cuba.state === 'post' && cuba.time > SETTLING,
    /** A última do reboque, que é a primeira a largar-se. */
    get next() { return train.at(-1) ?? null; },
    /** Larga a última do reboque, que fica fixa onde está. */
    drop() {
      const cuba = train.at(-1);
      play('plunge', 0.7, cuba, 30);
      const fast = Math.hypot(way.x, way.z);
      const glide = cuba.tied && fast ? Math.min(1, KNOCK / fast) : 0; // ainda anda um pouco, até parar
      cuba.place = { x: cuba.x + cuba.vx * glide, z: cuba.z + cuba.vz * glide };
      enter(cuba, 'post');
    },
    /** A que está em terra vai levar os homens: devolve-a, para quem a conduz. */
    ferry() {
      enter(landing(), 'ferry');
      return landing();
    },
    /** Já com todos embarcados, a de terra junta-se à fila, atrás de quem as vai levar; se não vai ao mar, fica fundeada. */
    gather() {
      boat = quay();
      train = [];
      if (kit.cubas < CUBAS && owned() !== 1) beach(cubas[0]);
      train = going();
      for (const cuba of train) {
        enter(cuba, 'berth');
        cuba.rope.show(true);
      }
      line();
    },
    /** De um dia para o outro: uma fica fundeada, a outra encostada. */
    part() {
      beach(landing());
      if (owned() === CUBAS) park(cubas[1]);
    },
    /** Vai-se embora do pesqueiro: as que estão no mar voltam todas ao reboque. */
    regroup() {
      for (const cuba of going()) if (!train.includes(cuba)) join(cuba);
      line();
    },
    /** A que ficou na areia não se vê do pesqueiro. */
    conceal(on) { far = on; },
    /** Esta rapa tem cuba para levar os homens? */
    get ferries() { return owned() > 0; },
    /** Há quem a leve agora? */
    get handy() { return !alone(); },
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
      time += dt;
      step = dt;
      const run = puller === boat && dt > 0 ? { x: boat.position.x - at.x, z: boat.position.z - at.z } : { x: 0, z: 0 };
      const moved = Math.hypot(run.x, run.z);
      puller = boat;
      Object.assign(at, { x: boat.position.x, z: boat.position.z });
      const jumped = Math.hypot(arte.position.x - last.x, arte.position.z - last.z) > JUMP;
      if (!jumped && dt > 0) Object.assign(host, { x: (arte.position.x - last.x) / dt, z: (arte.position.z - last.z) / dt });
      Object.assign(last, { x: arte.position.x, z: arte.position.z });
      if (moved > JUMP) { // mudou de sítio: segue à mesma pressa, para onde aponta
        const pace = Math.hypot(way.x, way.z);
        Object.assign(way, { x: Math.sin(boat.heading) * pace, z: Math.cos(boat.heading) * pace });
      } else if (dt > 0) Object.assign(way, { x: run.x / dt, z: run.z / dt });
      regrow(dt);
      if (moored) {
        const [first, second] = cubas; // uma em terra, a outra bem presa à popa da arte
        for (const cuba of cubas) if (dourado.small && dourado.moored && cuba.fish > 0 && cuba.state !== 'sell') enter(cuba, 'sell');
        const toSell = (cuba) => cuba.state === 'sell' && cuba.fish > 0;
        if (!toSell(first) && !['shore', 'ferry', 'berth'].includes(first.state)) beach(first);
        if (toSell(second) || owned() === 0) { /* na beira, ou esta rapa não a tem */ } else if (owned() === 1 ? !['shore', 'ferry', 'berth'].includes(second.state) : !['berth', 'ferry'].includes(second.state)) {
          park(second, dourado.anchored);
        } else if (second.state === 'berth' && boat !== quay()) { // o dourado saiu do lugar dele, ou voltou
          if (first.state === 'berth') beach(first);
          park(second, dourado.anchored);
        } else if (jumped || moved > JUMP) line();
      } else if (alone()) {
        // Foi vender à beira e levou as que iam a reboque; as que estão fixas ficam à espera.
        for (const cuba of going()) if (!['post', 'leave', 'back', 'away'].includes(cuba.state)) enter(cuba, 'away');
      } else if (going().some(({ state }) => ['shore', 'berth', 'sell', 'away'].includes(state))) {
        // A arte saiu da boia, ou o dourado voltou da beira: já vão a reboque.
        boat = tug();
        Object.assign(way, { x: 0, z: 0 });
        train = going().filter(({ state }) => !['post', 'leave', 'back'].includes(state));
        for (const cuba of train) enter(cuba, 'tow');
        line();
      } else if (jumped || (boat === dourado && moved > JUMP)) line();
      if (lance === 'open' && !has()) for (const cuba of [...train]) wait(cuba);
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
      for (const cuba of cubas) if (cuba.state === 'shore') swing(cuba);
      for (const cuba of train) {
        if (cuba.tied && cuba.state === 'tow') {
          if (dt > 0) trailBehind(cuba, dt);
        } else follow(cuba, moved, dt);
      }
      atSale(dt);
      for (const cuba of cubas) yieldTo(cuba, dt);
      for (const cuba of cubas) {
        const shown = ours().includes(cuba) && cuba.state !== 'away' && !(far && cuba.state === 'shore');
        if (cuba.root.isEnabled(false) !== shown) cuba.root.setEnabled(shown);
        if (cuba.state === 'carry') ride(cuba, dt);
        else if (!['sell', 'away'].includes(cuba.state)) float(cuba);
        if (cuba.state === 'shore' && shown) drawAnchor(cuba);
        ocean.load(cuba.index, shown && (cuba.fish > 0 || cuba.state === 'carry') ? cuba.root : null);
        const calling = blinking && cuba === light;
        const lit = dark && cuba.sets > 0 && cuba.state === 'post' && cuba.time > SETTLING && (!calling || time % (2 * BLINK) < BLINK);
        cuba.lamps.update(lit && cuba.leds, eye);
        cuba.sink(!cuba.deep ? '' : cuba.state === 'post' && cuba.time > SETTLING ? 'sunk' : 'stowed', lit);
        ocean.setLamp(cuba.index, cuba.x, cuba.z, lit && cuba.leds ? 1 : 0, lit && cuba.deep ? 1 : 0);
      }
      arte.tail = boat === arte && train.length ? reachOf(train[0], GAP) + train[0].half * grown() + (train.length - 1) * (reachOf(train[0], LINK) + train[0].half * grown()) : 0;
      arte.convoy = !has() || !dourado.escorting ? 0 : 1 + train.length;
      if (has()) dourado.shun = cubas.filter(({ state }) => state === 'post');
      const hitched = (one, on) => { if (one.towed !== on) one.hitched(one.towed = on); };
      const pulled = new Set(train.filter((cuba) => (cuba.state === 'tow' && cuba.roped) || (cuba.state === 'berth' && !cuba.beside)).map(leaderOf));
      for (const cuba of cubas) hitched(cuba, pulled.has(cuba));
      hitched(aboard, pulled.has(null) && boat === arte);
      hitched(carried, pulled.has(null) && boat === dourado);
      for (const cuba of train) {
        if (cuba.state === 'tow' && !cuba.roped) continue;
        const bow = BABYLON.Vector3.TransformCoordinates(cuba.bow, cuba.root.computeWorldMatrix(true));
        const first = leaderOf(cuba);
        const from = first ? first.stern : cuba.beside ? (boat === arte ? ashore.bowKnot() : dourado.bowKnot) : v3(...cleat());
        const hitch = BABYLON.Vector3.TransformCoordinates(from, (first ?? boat).root.computeWorldMatrix(true));
        const far = BABYLON.Vector3.Distance(hitch, bow);
        if (cuba.beside) {
          cuba.rope.draw(cuba.slack.update(dt, hitch, bow, far * 1.1, ocean.heightAt, 0, [hullOf(boat.root, BIG), hullOf(cuba.root, SMALL)]));
          continue;
        }
        if (cuba.tied && cuba.state === 'tow') {
          const long = Math.max(ropeOf(first ? LINK : GAP) * BELLY[0], far * BELLY[1]);
          const taut = Math.max(0, Math.min(1, (far / long - 0.93) / 0.05));
          cuba.rope.draw(cuba.slack.update(dt, hitch, bow, long, ocean.heightAt, HUM * grown() * taut * Math.min(5, Math.abs(cuba.speed)), [hullOf((first ?? boat).root, first ? SMALL : BIG), hullOf(cuba.root, SMALL)]), ROPE * grown());
        } else {
          cuba.slack.drop();
          cuba.rope.draw(hang(hitch, bow, far * SLACK, ocean.heightAt), ROPE * grown());
        }
      }
      wash.update(dt, cubas.map((cuba) => ({
        shown: cuba.root.isEnabled(false) && !['sell', 'ferry', 'away'].includes(cuba.state), cuba: cuba.root, heading: cuba.heading, speed: cuba.speed ?? 0, fish: shareOf(cuba), size: grown(),
      })));
    },
  };
}
