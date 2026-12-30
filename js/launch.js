// Fase do lançamento e do cerco: safa (só a boia, ver safa.js), "arreia!", arco para bombordo, volta à boia, fecho do fundo pelas duas pontas.
// Acaba com o cerco fechado e o peixe dentro; daí passa para a alagem (haul.js).
import { CABLE, CLEAN, lossAt } from './closing.js';
import { STRONG, seaOf, currentAt, driftOf, ringDrift, windOf } from './current.js';
import { play } from './effects.js';
import { TEARS } from './faults.js';
import { sayBoxes } from './fish.js';
import { snagRisk } from './ground.js';
import { gateOf } from './gate.js';
import { PURSE_LOAD, TWIST_LEAK, createHeads } from './heads.js';
import { createHoldButtons } from './hold.js';
import { createLeaps } from './leaps.js';
import { createMishaps } from './mishaps.js';
import { REACH, createPickup } from './pickup.js';
import { createPlan } from './plan.js';
import { ALTURA_REDE, POSICAO, REDE_PRESA, shareIn, yieldOf } from './yield.js';
import { createRingman } from './ringman.js';
import { createRunout } from './runout.js';
import { createSafa } from './safa.js';
import { LENGTH } from './seine.js';
import { createSerrador } from './serrador.js';
import { seabedAt } from './shoal.js';
import { createStuck } from './stuck.js';
import { createTilt } from './tilt.js';

const USUAL = 0.1;             // parte do peixe que sai sempre, mesmo num lanço bem feito
const RADIUS = 50;             // m do cerco: com 53 a rede acabava, e assim sobra alguma para a corrente
const TIGHTEST = 1 / 14;       // 1/m, curva mais apertada
const HELM = 1 / 26;           // 1/m que ◀ e ▶ mudam a curva
const LIMIT = 0.55;            // força do motor com a rede na água
const LAP = 110;               // s de uma volta normal: mais depressa, sai menos peixe antes de fechar
const QUICKEST = 0.4;          // o que ainda sai, no mínimo, na volta mais rápida
const HOME = 14;               // m da boia: mais longe, com a rede toda fora, o cerco está aberto
const BUOY_SIDE = 5;           // m: a arte passa por fora da boia
const SCARE = 0.6;             // do raio do cardume
const CUBA = 5;                // m: mais perto do que isto de uma cuba fixa, a rede embrulha-se nela
const STRONGEST = 1.03;        // m/s da corrente mais forte, 2 nós
const NEARLY = 0.95;           // fundo quase fechado: já se pode alar, mas sai peixe
const LAST_PULL = 0.15;        // rapidez do que falta daí em diante, com as argolas todas ao bordo
const EARLY_LEAK = 1.5;        // parte do peixe que sai por cada parte do fundo que ficou aberta
const STOW = 3.8; // s a meter as argolas a bordo e a amarrar a artinida
const JOLTS = [0, 1.4, 0.1, 0.9]; // saída aos soluços, com o monte atravessado
const SNAG_AT = 0.12;          // parte da artinida que já entrou quando se dá pela rede engatada
const GAP_LEAK = 0.0004;       // parte do peixe que sai por segundo, por cada metro de cerco aberto com a rede toda fora
const WIDEST = 60;             // m: daqui para cima já não sai mais depressa
const LOOSE_LEAK = 0.006;      // parte do peixe que sai por segundo com a ponta da rede à deriva
const FREE_LIMIT = 0.4;        // força do motor para ir buscar essa ponta
const OPEN_TIME = 22;          // s com o fundo aberto até o peixe começar a sair
const THROWING = 1.8;   // s do gesto de largar a boia da safa
const KEY = 'vida-maritima-lancos';

const $ = (id) => document.getElementById(id);
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

function loadCount() {
  try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; }
}
function saveCount(count) {
  try { localStorage.setItem(KEY, String(count)); } catch { /* fica só para esta sessão */ }
}

export function createLaunch({ scene, boat, ocean, search, seine, order, faults, roster, clock, moon, onHaul }) {
  seine.attach(boat);
  const safa = createSafa(scene, boat, ocean);
  const serrador = createSerrador(scene, boat, ocean, seine);
  const tilt = createTilt();
  const plan = createPlan();
  const mishaps = createMishaps();
  const stuck = createStuck();
  const pickup = createPickup();
  const runout = createRunout();
  const ringman = createRingman();
  const heads = createHeads();
  const leaps = createLeaps(scene, ocean);
  const pulls = createHoldButtons(['pull']);
  const { shoal } = search;
  const pullWords = $('pull').lastElementChild;
  const [action, recall, clearButton, clearName, clearBar, viewButton, scope, purse, dialog] = ['btn-launch', 'btn-recall', 'btn-clear', 'clear-name', 'clear-bar', 'btn-view', 'plan', 'purse', 'lance'].map($);
  let stage = 'off';    // off, safa (boia na água), recall (a recolhê-la), call, set, purse, done, lost, handed (já na alagem)
  let crew = roster.effects; // o que a tripulação contratada muda
  let count = loadCount();
  let time = 0;         // s nesta etapa
  let start = null;
  let aimed = false;    // há peixe no sítio à volta do qual a rede sai
  let enclosed = [];    // cubas que ficam dentro do cerco
  const still = { x: 0, z: 0, knots: 0, speed: 0 };
  let water = still;    // a corrente deste sítio
  let current = still;  // com que anda tudo o que está na água
  let astray = 0;       // argolas de engano no fecho: a artinida demora mais
  let sea = 0;          // mar deste lanço, de 0 a 1
  let lap = 0;          // s que a volta já leva
  let hurry = 0;        // 0 a 1: quanto da rede saiu às guinadas
  let kept = 1;         // parte do peixe que ainda não escapou
  let promised = 0;     // caixas que o lanço dá, antes dos azares (ver yield.js)
  let holds = 1;        // parte do peixe que a rede segura; já rasgada, menos
  let leaked = 0;
  let towed = 0;
  let starboard = 0;    // s a pedir curva para estibordo
  let free = false;     // o serrador soltou-se: com a rede toda fora, a arte governa-se à vontade até ao fim da volta
  let adrift = 0;       // parte do peixe que saiu com a ponta à deriva
  let sure = 0;         // s em que um segundo toque confirma o abandono
  let snag = null;      // a rede engatou no fundo, e ainda não se deu por isso: { depth }
  let winchBroken = false;
  let caught = 0;
  let off = 0;          // m do meio do cerco ao do cardume, com a rede a começar a sair
  let cloud = null;     // a nuvem quando se arreou: { top, belly, sea }
  let log = [];
  let above = false;
  let heading = 0;      // rumo suavizado, para a câmara
  let notice = null;    // { words, sign, tone, left }
  let input = { throttle: 0, steer: 0 };
  let throwing = 0;     // s que falta à boia para ir à água

  action.addEventListener('click', () => {
    if (stage === 'off') mark();
    else if (stage === 'safa') begin();
    else if (stage === 'set') { if (serrador.loose) recover(); else grab(); }
    else if (stage === 'purse') { if (nearly() && !mishaps.active) finish(); }
    else if (stage === 'done') handOver();
    else reset();
  });
  recall.addEventListener('click', () => {
    if (stage === 'safa') giveUp();
    else if (stage === 'set' && serrador.loose) abandon();
  });
  clearButton.addEventListener('click', () => {
    if (stage !== 'set' && stage !== 'purse') return;
    if (mishaps.canClear(pulls.read().some(Boolean))) mishaps.clear();
    else tell('Com o guincho a puxar não se resolve', '!', 'bad', 1.5);
  });
  viewButton.addEventListener('click', () => { above = !above; });

  function tell(words, sign, tone = '', left = 2.5) { notice = { words, sign, tone, left }; }
  function note(text, good = false) { log.push({ text, good }); }
  /** Do peixe que foge, o que passa do costume: o resto já está nos escalões. */
  const beyond = (share) => Math.max(0, share - USUAL) / (1 - USUAL);
  function lose(share) { kept *= 1 - share; }

  /** Safa: só a boia vai à água. A procura continua e a arte aguenta-se com o motor, enquanto a boia deriva. */
  function mark() {
    if (!search.canLaunch(RADIUS)) return;
    stage = 'safa';
    notice = null;
    current = water = currentAt(clock.sea, boat.position.x, boat.position.z, count, moon.today.tide);
    ocean.setCurrent(current);
    safa.drop(CABLE);
    throwing = THROWING;
    tell('Boia na água', '✓', 'ok');
  }

  /** Recolhe a boia: a rede nem se molhou e o peixe não deu por nada. */
  function giveUp() {
    stage = 'recall';
    safa.pull();
    tell('A recolher a boia', '✓', 'ok', 60);
  }

  function begin() {
    if (!search.canLaunch(RADIUS)) return;
    stage = 'call';
    crew = roster.effects;
    time = lap = hurry = leaked = towed = starboard = caught = promised = 0;
    kept = 1;
    holds = faults.netHolds;
    winchBroken = above = aimed = free = false;
    adrift = sure = 0;
    serrador.reset();
    snag = null;
    stuck.reset();
    pickup.reset();
    enclosed = [];
    log = [];
    notice = null;
    heading = boat.heading;
    search.pause(true);
    document.body.classList.add('launching');
    scope.hidden = viewButton.hidden = false;
    sea = seaOf(clock.sea, count);
    ocean.setSea(sea);
    current = ringDrift(water, crew.grip);
    ocean.setCurrent(current);
    runout.begin();
    tilt.begin();
    ringman.begin({ sea, dark: clock.darkness, careful: crew.careful });
    mishaps.begin({ hard: water.knots > STRONG, crew });
    trace();
    count += 1;
    saveCount(count);
  }

  /** O arco começa aqui. */
  function trace() {
    start = { x: boat.position.x, z: boat.position.z, heading: boat.heading, radius: RADIUS };
  }

  const middle = () => ({ x: start.x - Math.cos(start.heading) * RADIUS, z: start.z + Math.sin(start.heading) * RADIUS });

  /** Cabeça da rede à água: vê-se à volta de quê é que ela vai sair. */
  function cast() {
    trace();
    const center = middle();
    aimed = search.surround(center, RADIUS);
    off = Math.hypot(shoal.x - center.x, shoal.z - center.z);
    cloud = { top: shoal.depth, belly: shoal.belly, sea: seabedAt(shoal.x, shoal.z) };
    enclosed = search.posts.filter((cuba) => Math.hypot(cuba.x - center.x, cuba.z - center.z) < RADIUS);
    seine.begin();
  }

  /** O meio da rede que está na água: já foi com a corrente enquanto ela saía. */
  function netMiddle() {
    const line = seine.nodes.filter(({ age }) => age >= 0);
    return { x: line.reduce((sum, { x }) => sum + x, 0) / line.length, z: line.reduce((sum, { z }) => sum + z, 0) / line.length };
  }

  /** O homem da popa deita a mão à boia. */
  function grab() {
    if (buoyDistance() < REACH) pickup.try();
    else tell('A boia está longe', '!', '', 1.2);
  }

  /** A ponta da rede volta a bordo e amarra-se outra vez. Falta acabar a volta. */
  function recover() {
    if (!serrador.ready) return;
    serrador.recover();
    note(`O serrador soltou-se e foste buscar a ponta da rede: entretanto saiu ${Math.round(adrift * 100)}% do peixe.`);
    tell('Ponta da rede a bordo!', '✓', 'ok');
  }

  /** Dois toques: deixa-se o lanço e a tripulação recolhe a rede. */
  function abandon() {
    if (sure > 0) return fail('O serrador soltou-se e abandonaste o lanço: a tripulação recolheu a rede.');
    sure = 3;
    return undefined;
  }

  /** O serrador trabalha sozinho: segura a ponta com a rede toda fora e alivia à medida que ela fecha e volta a bordo. */
  function hold(dt) {
    const pulled = (seine.pulls[0] + seine.pulls[1]) / 2;
    const easing = seine.haul > 0 ? 0.2 * clamp(1 - seine.haul / 0.35, 0, 1) : seine.closed ? 1 - 0.4 * seine.heads - 0.4 * pulled : 1;
    if (!serrador.update(dt, { open: stage === 'set', easing, current, pull: water.speed / STRONGEST })) return;
    free = true;
    tell('O serrador soltou-se!', '!', 'bad', 3);
  }

  /** Aderna a arte com o que puxa por ela (ver tilt.js). */
  function pullOver(dt, work) {
    const trouble = tilt.update(dt, work, boat.weight);
    boat.water = tilt.litres;
    boat.bilge(tilt.water);
    boat.deckhands.hike(tilt.lean);
    boat.heel = tilt.heel;
    if (tilt.flooding && Math.random() < 3 * dt) play('splash', 0.8, boat.position, 40);
    return trouble;
  }

  /** A rede a sair por bombordo puxa a arte para esse lado; a mais, entra água. */
  function lean(dt) {
    if (stage === 'handed') return; // é a alagem que manda
    const trouble = pullOver(dt, stage === 'set' && seine.paid < LENGTH
      ? tilt.paying({ speed: Math.max(0, boat.speed), steer: input.steer, heaped: mishaps.active?.id === 'monte', sea, men: roster.haulers }) : null);
    if (trouble === 'enrola') mishaps.strike('enrola');
    else if (trouble === 'cheia') fail('A arte adernou de mais e encheu-se de água: a rede enrolou-se e a tripulação teve de parar.');
  }

  /** O que a tripulação e o mestre estão a fazer com as mãos, neste passo. */
  function gestures(dt) {
    throwing = Math.max(0, throwing - dt);
    const trouble = (stage === 'set' || stage === 'purse') && (mishaps.active || stuck.active);
    const [hands, chief] = trouble ? [
      stuck.byHand ? 'haul' : stuck.trying || mishaps.active?.stage === 'purse' ? 'purse' : mishaps.active?.clearing > 0 ? 'clear' : stage === 'set' ? 'set' : 'ready',
      stuck.trying ? 'purse' : stage === 'set' ? 'set' : 'stop', // na volta a arte não pára
    ] : {
      off: [null, null],
      safa: throwing > 0 ? ['throw', 'signal'] : ['ready', 'watch'],
      recall: ['reel', 'watch'],
      call: ['set', 'signal'],
      set: [seine.paid < LENGTH ? 'set' : 'ready', pickup.trying ? 'grab' : 'set'],
      purse: boat.winchOn ? ['purse', 'purse'] : ['ready', 'watch'],
      done: [seine.stowed < 1 ? 'line' : 'ready', 'watch'],
    }[stage] ?? ['ready', 'watch'];
    boat.hands = hands;
    boat.chief = chief;
  }

  /** O cerco está fechado: segue-se a alagem. */
  function handOver() {
    stage = 'handed';
    boat.hands = null;
    action.hidden = scope.hidden = true;
    leaps.update(0, 0, shoal);
    onHaul({ caught, current, mishaps, hurry, log, sea, tilt, pullOver });
  }

  /** Tudo outra vez a bordo e o cardume noutro sítio. */
  function reset() {
    stage = 'off';
    stuck.reset();
    seine.clear();
    safa.stow();
    serrador.reset();
    free = false;
    boat.gear.pay(0);
    boat.winchOn = boat.motorOff = false;
    boat.winch.stop();
    boat.order = boat.hands = boat.chief = null;
    current = water = still;
    ocean.setCurrent(current);
    ocean.setSea(0);
    boat.deckhands.grab(false);
    document.body.classList.remove('launching', 'pursing');
    for (const part of [scope, viewButton, purse, clearButton]) part.hidden = true;
    search.pause(false, aimed || caught > 0);
    enclosed = [];
  }

  /** Para onde a arte volta: a boia ou o ponto do rabicho que lhe fique mais perto, que serve na mesma para puxar a rede. */
  function goal() {
    const [{ x, z }, head] = [safa.buoy, seine.head];
    const [dx, dz] = [head.x - x, head.z - z];
    const k = clamp(((boat.position.x - x) * dx + (boat.position.z - z) * dz) / Math.max(0.01, dx * dx + dz * dz), 0, 1);
    return { x: x + dx * k, z: z + dz * k };
  }
  /** Já se deu volta que chegue para fechar o cerco. */
  const homing = () => seine.paid > LENGTH * 0.55;
  const buoyDistance = () => {
    const { x, z } = goal();
    return Math.hypot(x - boat.position.x, z - boat.position.z);
  };

  /** Curva que leva a arte à volta do cardume e de regresso à boia; ◀ aperta e ▶ abre. Nunca para estibordo. */
  function curve(steer) {
    let base = 1 / RADIUS;
    if (seine.paid > LENGTH * 0.35) {
      const side = { x: Math.cos(start.heading), z: -Math.sin(start.heading) };
      const at = goal();
      const [dx, dz] = [at.x + side.x * BUOY_SIDE - boat.position.x, at.z + side.z * BUOY_SIDE - boat.position.z];
      const angle = wrap(Math.atan2(dx, dz) - boat.heading);
      base = angle > 0 && angle < 2 ? 0 : (2 * Math.abs(Math.sin(angle))) / Math.max(4, Math.hypot(dx, dz));
    }
    return clamp(base - steer * HELM, 0, TIGHTEST);
  }

  /** O que a tripulação faz com os comandos do jogador. */
  function drive(given) {
    if (stage === 'off' || stage === 'safa' || stage === 'recall') return given;
    if (stage !== 'set') return { throttle: Math.abs(boat.speed) > 0.15 ? -Math.sign(boat.speed) : 0, steer: 0, limit: 0.4 };
    let { throttle } = given;
    if (serrador.loose) {
      if (serrador.near && boat.speed > 1) throttle = -1; // o contramestre pára ao pé da ponta
      return { throttle, steer: given.steer, limit: FREE_LIMIT };
    }
    // Perto da boia o contramestre corta o motor.
    if (seine.paid > LENGTH * 0.6 && buoyDistance() < 24 + 6 * Math.max(0, boat.speed - 3) && boat.speed > 2.2) throttle = -1;
    if (homing() && pickup.arrived(buoyDistance())) throttle = -1; // e pára ao pé dela, para não ir para cima da rede
    if (throttle < 0 && boat.speed < 0.15) throttle = 0;
    if (free) return { throttle, steer: given.steer, limit: FREE_LIMIT };
    return { throttle, steer: 0, curve: -curve(given.steer), limit: LIMIT };
  }

  function setNet(dt) {
    lap += dt;
    const speed = Math.max(0, boat.speed);
    const progress = seine.paid / LENGTH;
    const before = seine.paid;
    const jerky = mishaps.active?.id === 'monte';
    const flow = jerky ? JOLTS[Math.floor(time * 2.5) % JOLTS.length] : 1;
    seine.pay(speed * dt * flow);
    ringman.update(seine.ringsOut, runout.swerving ? clamp((speed * 1.944 - 5.5) / 3, 0, 1) : 0, jerky);
    const trouble = runout.update(dt, { speed, steer: input.steer, metres: seine.paid - before });
    if (trouble) mishaps.strike(trouble);
    boat.gear.pay(seine.paid / LENGTH, seine.ringsOut);
    if (runout.swerving) hurry = Math.min(1, hurry + dt * 0.12);

    mishaps.check('set', progress, hurry);
    starboard = seine.paid < LENGTH && input.steer > 0 && curve(1) === 0 ? starboard + dt : 0;

    if (boat.fuel <= 0) return fail('Acabou o combustível a meio da volta: o motor parou e o cerco ficou aberto.');
    const toShoal = Math.hypot(shoal.x - boat.position.x, shoal.z - boat.position.z);
    if (toShoal < SCARE * shoal.radius && speed > 3) {
      search.scare();
      return fail('Passaste depressa por cima do cardume: assustou-se e fugiu.');
    }
    if (search.posts.some((cuba) => Math.hypot(cuba.x - boat.position.x, cuba.z - boat.position.z) < CUBA)) {
      return fail('Havia uma cuba no caminho: a rede embrulhou-se nela.');
    }
    if (speed > 0.8 && seine.nodes.some((n, i) => i > 6 && i * 2 < seine.paid - 20 && Math.hypot(n.x - boat.position.x, n.z - boat.position.z) < crew.foul)) {
      faults.add('net', 2);
      return fail('Passaste por cima da própria rede: foi à hélice e o motor teve de parar.');
    }

    const distance = buoyDistance();
    if (seine.paid >= LENGTH && distance > HOME) {
      seine.tow = true;
      towed += dt;
      lose(dt * GAP_LEAK * Math.min(WIDEST, distance));
    }
    if (serrador.loose) {
      const lost = LOOSE_LEAK * dt;
      adrift += (1 - adrift) * lost;
      lose(lost);
      return undefined;
    }
    if (!homing()) return undefined;
    const result = pickup.update(dt, distance, { sea, current: water.speed / STRONGEST, speed, clumsy: crew.clumsy, spared: mishaps.spent });
    if (!result) return undefined;
    lose(result.lost);
    if (result.missed) {
      mishaps.spend();
      tell('A boia escapou da mão!', '!', 'bad');
    }
    return result.got ? closeRing() : undefined;
  }

  /** Boia na mão: o cabo passa ao guincho, que o puxa e traz a cabeça da rede. */
  function closeRing() {
    if (tilt.most > 0.15) note('A arte adernou de mais a arrear e embarcou água: a tripulação teve de a tirar.');
    safa.pull();
    stage = 'purse';
    time = 0;
    seine.closed = true;
    document.body.classList.add('pursing');
    purse.hidden = false;
    // Que parte do cardume ficou mesmo dentro?
    let inside = 0;
    const samples = 48;
    for (let i = 0; i < samples; i++) {
      const [angle, away] = [i * 2.4, shoal.radius * Math.sqrt((i + 0.5) / samples)];
      if (seine.contains(shoal.x + Math.cos(angle) * away, shoal.z + Math.sin(angle) * away)) inside++;
    }
    const share = inside / samples;
    const center = netMiddle();
    const before = off;
    off = Math.hypot(shoal.x - center.x, shoal.z - center.z);
    aimed ||= share > 0; // a corrente trouxe o cerco para cima dele
    if (aimed && current.speed * lap > 8 && off > POSICAO.centro && off > before + 6) note('A corrente afastou o cerco do meio do cardume enquanto a rede saía.');
    if (share < 0.9) {
      if (!aimed && share < 0.05) note('Não havia peixe onde largaste a rede.');
      else note(share < 0.05 ? 'O cerco fechou ao lado do cardume: não ficou peixe dentro.' : 'O arco fechou por cima do cardume: parte do peixe ficou de fora.');
    }
    if (share <= 0) kept = 0;
    else {
      const fish = { boxes: shoal.boxes * search.drawn, scattered: shoal.scattered, top: cloud.top, belly: cloud.belly };
      promised = yieldOf(fish, { off, radius: RADIUS, sea: cloud.sea });
      noteDepth();
    }
    if (share > 0 && shoal.surface < 0.9) {
      note('O peixe ainda estava fundo: a rede só cercou o que já tinha subido.');
      kept *= shoal.surface;
    }
    if (share > 0 && search.drawn < 0.9) {
      note(search.dim); // já conta no escalão
    }
    // O perigo maior: o peixe assustado sai pela abertura antes de a volta fechar.
    if (aimed && share > 0) {
      const { reason } = search.alarm;
      const lost = beyond(search.alarm.lost * clamp(lap / LAP, QUICKEST, 1)); // quanto mais depressa se fecha, menos sai
      if (reason) note(`Peixe assustado com ${reason}: ${Math.round(lost * 100)}% saiu pela abertura antes de fechares a volta.`);
      lose(lost);
    }
    search.alarm.close();
    astray = ringman.astray;
    seine.gap = ringman.drift; // o engano do arguleiro desvia o fecho
    const open = seine.gap / seine.paid;
    lose(lossAt(open));
    if (ringman.astray) note(`O arguleiro contou ${ringman.counted} argolas e eram ${ringman.real}: o cerco fechou desviado${open >= CLEAN ? ' e saiu peixe' : ''}.`);
    if (pickup.misses) note(`A boia escapou ao homem da popa${pickup.misses > 1 ? ` ${pickup.misses} vezes` : ''}: no atraso, fugiu peixe por baixo.`);
    if (pickup.slow) note('Demoraste a pegar a boia: o peixe foi saindo pela abertura.');
    heads.begin({ misses: pickup.misses, gap: seine.gap, time: crew.purseTime });
    if (towed > 4) note('A rede acabou antes de chegares à boia: o peixe saiu pela abertura.');
    tell('Perímetro fechado!', '✓', 'ok');
  }

  /** O que a fundura da nuvem custou. Com a rede a chegar ao fundo do mar, não escapa nada por baixo nem por cima. */
  function noteDepth() {
    if (cloud.sea <= ALTURA_REDE) return;
    if (cloud.belly > ALTURA_REDE + 0.5) note(`O cardume ia até aos ${Math.round(cloud.belly)} m e a rede só chega aos ${ALTURA_REDE}: fugiu peixe por baixo.`);
    else if (shareIn(cloud, 20, ALTURA_REDE) > 0.25) note('O cardume andava rente ao fim da rede: fugiu peixe por baixo.');
    if (shareIn(cloud, 0, 5) > 0.4) note('O cardume andava muito à superfície: saiu peixe por cima.');
  }

  /** O guincho no cabo da safa, até as cubas chegarem a bordo. */
  function reelHeads(dt, pulling) {
    boat.winchOn = pulling;
    if (heads.update(dt, pulling ? 1 : 0)) {
      // Os chumbos estão no sítio: é agora que se decide se a rede ficou presa no fundo.
      const { risk, depth } = snagRisk(seine.nodes.filter(({ age }, i) => age >= 0 && i % 4 === 0), { torn: faults.snags, hurry, spared: mishaps.spent });
      snag = Math.random() < risk ? { depth } : null;
      if (snag) mishaps.spend();
      if (heads.twisted) {
        note('A boia escapou e o cabo perdeu tensão: as cubas chegaram torcidas e a artinida puxou desigual.');
        tell('Cubas a bordo, torcidas!', '!', 'bad');
      } else tell('Cubas a bordo!', '✓', 'ok');
    }
    seine.heads = heads.pulled;
    if (time > OPEN_TIME + heads.seconds) {
      leaked += dt;
      lose(dt * 0.012);
    }
  }

  /** O fundo está fechado que chegue para se começar a alar. */
  const nearly = () => heads.ready && Math.min(...seine.pulls) >= NEARLY;

  function purseNet(dt) {
    // O resto da rede e a ponta de caça saem com as extremidades já juntas.
    if (seine.paid < LENGTH) {
      seine.pay(dt * 8);
      ringman.update(seine.ringsOut, 0);
      boat.gear.pay(seine.paid / LENGTH, seine.ringsOut);
    }
    // O guincho puxa os dois cabos da artinida ao mesmo tempo; avariado, puxam os homens.
    const pulling = winchBroken ? pulls.read()[0] : boat.winch.pull(pulls.read()[0]);
    if (!heads.ready) {
      reelHeads(dt, pulling);
      return;
    }
    if (stuck.active) {
      unhook(dt);
      return;
    }
    const [a, b] = seine.pulls;
    boat.winchOn = pulling && !winchBroken;
    if (pulling && !mishaps.active) {
      const speed = (dt / (crew.purseTime * PURSE_LOAD * (1 + 0.1 * astray))) * (winchBroken ? 0.5 : 1);
      seine.pulls = seine.pulls.map((done, i) => Math.min(1, done + speed * heads.ease(i) * (done >= NEARLY ? LAST_PULL : 1)));
    }
    if (snag && a + b > 2 * SNAG_AT && !mishaps.active) {
      stuck.begin(snag.depth);
      lose(1 - REDE_PRESA);
      snag = null;
    }
    mishaps.check('purse', (a + b) / 2, hurry);
    if (heads.twisted) lose(dt * TWIST_LEAK);
    if (time > OPEN_TIME + heads.seconds + crew.purseLimit * PURSE_LOAD * 1.3 && a + b < 2) {
      leaked += dt;
      lose(dt * 0.012);
    }
    if (seine.pulls[0] >= 1 && seine.pulls[1] >= 1 && !mishaps.active) finish();
  }

  /** Rapa presa: espera pela manobra do jogador. O tempo de fechar o fundo não corre; o peixe que isso custa já saiu, e a rede fica sempre danificada. */
  function unhook(dt) {
    time -= dt;
    boat.winchOn = boat.winch.pull(stuck.winch);
    boat.heel += stuck.heel;
    const result = stuck.update(dt, crew.risks.alagem);
    if (!result) return;
    const tears = result.freed ? Math.max(1, result.tears) : result.tears;
    if (tears) faults.add('net', tears);
    if (!result.freed) {
      if (result.tears) note('Forçaste no guincho com a rapa presa e ela não saiu: abriu mais a malha.');
      tell('Não saiu: continua presa', '!', 'bad', 2);
      return;
    }
    note(`Rapa presa no fundo: ${result.how} e soltou-se, com ${TEARS[tears].toLowerCase()}. O lanço rendeu metade.`);
    if (tears === 3) tell('Soltou-se, com rasgo grande!', '!', 'bad', 3);
    else tell(`Soltou-se: ${TEARS[tears].toLowerCase()}`, '✓', 'ok');
  }

  /** Os homens metem as argolas a bordo, num molho, e amarram ao guincho a artinida que passa por dentro delas. */
  function stow() {
    const before = seine.stowed;
    seine.stowed = clamp((time - 0.3) / STOW, 0, 1);
    if (Math.floor(before * 7) !== Math.floor(seine.stowed * 7)) play('ring', 0.6, boat.position, 40);
  }

  function finish() {
    const closed = Math.min(...seine.pulls);
    if (closed < 0.995) {
      note(`Começaste a alar com o fundo a ${Math.floor(closed * 100)}%: ainda saiu algum peixe por baixo.`);
      lose((1 - closed) * EARLY_LEAK);
    }
    seine.pulls = [1, 1];
    if (leaked > 5) note('Demoraste a fechar o fundo: o peixe foi saindo por baixo.');
    stage = 'done';
    time = 0;
    boat.winchOn = false;
    boat.winch.stop(); // daqui em diante só segura a artinida amarrada
    const { burst, opened } = holds < 1 ? faults.strain(crew.risks.alagem) : {};
    if (burst) {
      holds = faults.netHolds;
      note('O remendo rebentou com o esforço.');
    }
    caught = Math.round(promised * kept * holds);
    if (holds < 1) note(`Rede rasgada: saiu peixe pelo rombo e apanhaste menos ${Math.round((1 - holds) * 100)}%.`);
    if (opened) {
      faults.add('net');
      note(`Com o esforço, o rasgo abriu mais: ${TEARS[faults.net].toLowerCase()}.`);
    }
    if (aimed) search.keep(caught > 0);
  }

  function fail(text) {
    note(text);
    stage = 'lost';
    time = 0;
    boat.speed *= 0.3;
    boat.winchOn = boat.motorOff = false;
    boat.winch.stop();
  }

  function resolve(result) {
    if (!result) return;
    if (result.fixed) {
      note(result.fixed, true);
      tell('Resolvido', '✓', 'ok');
      return;
    }
    const { lost, loss = 0, broken, tears = 1, text } = result.failed;
    const winch = broken === 'winch';
    faults.add(broken, tears);
    if (lost) {
      fail(text);
      return;
    }
    note(text);
    lose(loss);
    if (winch) {
      winchBroken = true;
      boat.winch.stop();
    }
    tell(winch ? 'Guincho avariado: puxa-se à mão' : broken ? 'Rebentou! Está a fugir peixe' : 'Está a fugir peixe', '!', 'bad', 3);
  }

  function showSummary() {
    const lost = stage === 'lost';
    $('lance-title').textContent = lost ? '✕ Lanço perdido' : caught > 0 ? '✓ Cerco fechado' : 'Cerco vazio';
    $('lance-fish').textContent = lost ? 'O peixe foi-se e a rede tem de voltar para bordo.'
      : caught > 0 ? `Cerca de ${sayBoxes(caught)} de peixe dentro do cerco. Agora é alar a rede.` : 'O fundo fechou, mas não há peixe dentro.';
    const list = $('lance-log');
    list.textContent = '';
    for (const { text, good } of log.length ? log : [{ text: 'Lanço limpo: rede bem largada e fundo fechado sem empacho.', good: true }]) {
      const item = document.createElement('li');
      item.className = good ? 'good' : 'bad';
      item.textContent = text;
      list.append(item);
    }
    $('lance-close').textContent = 'VER O CERCO';
    dialog.showModal();
  }

  /** Boia na água e rede a bordo. */
  function watch(dt) {
    safa.update(dt, driftOf(current, windOf(clock.sea)));
    if (stage === 'safa' && (!search.atSea || boat.fuel <= 0)) giveUp(); // de volta à boia de amarração ou à beira, ou sem motor
    if (!safa.out) {
      stage = 'off';
      notice = null;
      current = water = still;
      ocean.setCurrent(current);
    } else if (notice) order.say(notice.words, notice.sign, notice.tone);
    else if (safa.taut) order.say('Cabo esticado', '!');
  }

  /** O que a tripulação diz agora. */
  function speak() {
    const { active } = mishaps;
    if (active && (stage === 'set' || stage === 'purse')) {
      return active.clearing > 0 ? order.say('A resolver...', '✓', 'ok') : order.say(`${active.name}!`, '!', 'bad');
    }
    if (stuck.trying) return order.say(stuck.words, '⚓', '');
    if (notice) return order.say(notice.words, notice.sign, notice.tone);
    if (stuck.active) return order.say(stuck.words, '!', 'bad');
    if (stage === 'call') return order.say('Arreia!', '⚓', 'ok');
    if (stage === 'purse') {
      const [a, b] = seine.pulls;
      if (!heads.ready) return leaked > 0 ? order.say('Fundo aberto: está a fugir peixe', '!', 'bad') : order.quiet();
      if (Math.abs(a - b) > 0.2 && Math.min(a, b) < 1) return order.say('O fundo está a fechar torto', '!', 'bad');
      return leaked > 0 ? order.say('Fundo aberto: está a fugir peixe', '!', 'bad') : order.quiet();
    }
    if (stage === 'done') return order.say(seine.stowed < 1 ? 'Cerco fechado' : 'Argolas a bordo', '✓', 'ok');
    if (stage === 'lost') return order.say('Lanço perdido', '✕', 'bad');
    if (serrador.loose) return order.say('A ponta da rede está à deriva', '!', 'bad');
    if (serrador.taut) return serrador.giving ? order.say('O serrador está a ceder', '!', 'bad') : order.say('Serrador esticado', '!', 'bad');
    const speed = Math.max(0, boat.speed);
    if (starboard > 0.8) return order.say('A rede só sai por bombordo', '!', 'bad');
    if (tilt.flooding) return order.say('Está a entrar água por bombordo', '!', 'bad');
    if (tilt.steep) return order.say('A arte está a adernar muito', '!', 'bad');
    if (seine.tow) return order.say('O cerco está aberto', '!', 'bad');
    if (!runout.held) return order.say('O pano saltou do cunho', '!', 'bad');
    return ringman.counted && speed > 0.5 ? order.say(`Argola ${ringman.counted}!`, '◉', 'ok') : order.quiet();
  }

  return {
    reset,
    /** Rede arrumada e nada em curso. */
    get idle() { return stage === 'off'; },
    get enclosed() { return enclosed; },
    /** Por onde as cubas saem do cerco, enquanto está aberto (ver gate.js). */
    get gate() { return stage === 'set' ? gateOf(middle(), RADIUS, start.heading, boat) : null; },
    /** O mar de hoje, de 0 a 1. */
    get sea() { return seaOf(clock.sea, count); },
    /** A corrente de hoje neste sítio, em m/s. */
    waterAt: (x, z) => currentAt(clock.sea, x, z, count, moon.today.tide),
    /** Para onde a água e o vento levam a arte sem motor, aqui, em m/s. */
    get flow() { return driftOf(currentAt(clock.sea, boat.position.x, boat.position.z, count, moon.today.tide), windOf(clock.sea)); },
    /** Rede a sair, com o cerco ainda aberto. */
    get open() { return stage === 'call' || stage === 'set'; },
    /** Lanço perdido, com a rede a voltar para bordo. */
    get failed() { return stage === 'lost'; },
    /** Só a boia está na água: a rede está a bordo e procura-se na mesma. */
    get marking() { return stage === 'safa' || stage === 'recall'; },
    drive(given) {
      input = given;
      return drive(given);
    },

    /** Donde a câmara vê o lanço; null: câmara normal. */
    view(portrait) {
      const { position } = boat;
      if (stage === 'safa' && Math.abs(boat.speed) < 3) {
        // Arte e boia no meio do ecrã, com o cabo entre as duas.
        const [x, z] = [(position.x + safa.buoy.x) / 2, (position.z + safa.buoy.z) / 2];
        const [sin, cos] = [Math.sin(boat.heading), Math.cos(boat.heading)];
        const back = portrait ? 27 : 20;
        return { eye: [x - sin * back, 15, z - cos * back], aim: [x + sin * 1.5, -2.5, z + cos * 1.5] };
      }
      if (['off', 'safa', 'recall', 'handed'].includes(stage)) return null;
      const at = (angle, back, up, ahead, drop) => ({
        eye: [position.x - Math.sin(angle) * back, up, position.z - Math.cos(angle) * back],
        aim: [position.x + Math.sin(angle) * ahead, drop, position.z + Math.cos(angle) * ahead],
      });
      if (above) {
        const c = middle();
        const [sin, cos] = [Math.sin(start.heading), Math.cos(start.heading)];
        const [high, shift] = portrait ? [184, 27] : [172, 20];
        return { eye: [c.x - sin * (shift + 22), high, c.z - cos * (shift + 22)], aim: [c.x - sin * shift, 0, c.z - cos * shift] };
      }
      if (stage === 'set' && (serrador.taut || serrador.loose)) {
        // Arte e ponta da rede, com o serrador entre as duas.
        const { tip } = serrador;
        const away = Math.min(60, Math.hypot(tip.x - position.x, tip.z - position.z));
        const k = 0.5 * Math.min(1, away / 40);
        const [x, z] = [position.x + (tip.x - position.x) * k, position.z + (tip.z - position.z) * k];
        const [sin, cos] = [Math.sin(boat.heading), Math.cos(boat.heading)];
        const back = (portrait ? 26 : 20) + 0.9 * away;
        const low = 2 + 0.2 * away; // sobem no ecrã, para os botões não taparem a ponta
        return { eye: [x - sin * back, 18 + 1.2 * away, z - cos * back], aim: [x - sin * low, -3, z - cos * low] };
      }
      // As argolas a chegar ao bordo veem-se de dentro do cerco.
      if ((stage === 'purse' && seine.pulls[0] + seine.pulls[1] > 1.6) || (stage === 'done' && time < 3)) return portrait ? at(heading + 1.25, 8, 6.5, 1, -1.6) : at(heading + 1.25, 8, 5.5, 1, -0.4);
      if (stage === 'purse') return portrait ? at(heading - 0.95, 12, 15, 3.5, -3) : at(heading - 0.95, 13, 15, 4, -1);
      if (stage === 'done') return portrait ? at(heading - 1.35, 15, 19, 11, -5) : at(heading - 1.35, 14, 15, 13, -2);
      return portrait ? at(heading - 0.95, 25, 27, 8, -9) : at(heading - 0.95, 24, 22, 9, -4);
    },

    update(dt) {
      lean(dt);
      if (stage === 'handed') {
        hold(dt); // na alagem, só alivia
        return;
      }
      gestures(dt);
      const troubled = Boolean(mishaps.active || stuck.active) && (stage === 'set' || stage === 'purse');
      const offer = stage === 'safa' || (stage === 'set' && (homing() || serrador.loose) && !troubled) || (stage === 'purse' && nearly() && !troubled) || (stage === 'off' && search.canLaunch(RADIUS)) || (((stage === 'done' && seine.stowed >= 1) || (stage === 'lost' && time > 3)) && !dialog.open);
      action.hidden = !offer;
      action.disabled = (stage === 'safa' && !search.canLaunch(RADIUS)) || (stage === 'set' && !(serrador.loose ? serrador.ready : pickup.ready));
      boat.deckhands.grab(stage === 'set' && pickup.trying);
      const choosing = stage === 'set' && serrador.loose && !troubled;
      sure = choosing ? Math.max(0, sure - dt) : 0;
      recall.hidden = stage !== 'safa' && !choosing;
      const back = !choosing ? 'RECOLHER BOIA' : sure > 0 ? 'ABANDONAR MESMO?' : 'ABANDONAR LANÇO';
      if (recall.textContent !== back) recall.textContent = back;
      const label = choosing ? 'RECUPERAR PONTA' : { off: 'SAFA', safa: 'ARREAR REDE', set: 'PEGAR BOIA', purse: 'ALAR JÁ', done: 'ALAR A REDE' }[stage] ?? 'NOVO LANÇO';
      if (action.textContent !== label) action.textContent = label;
      if (stage === 'off') return;
      if (search.paused) search.sound(stage === 'call' || stage === 'set' || stage === 'purse');

      const before = time;
      time += dt;
      heading += wrap(boat.heading - heading) * (1 - Math.exp(-1.5 * dt));
      if (notice && (notice.left -= dt) <= 0) notice = null;
      if (stage === 'safa' || stage === 'recall') {
        watch(dt);
        return;
      }
      // Tudo o que está na água vai com a corrente.
      boat.position.x += current.x * dt;
      boat.position.z += current.z * dt;
      start.x += current.x * dt;
      start.z += current.z * dt;
      if (aimed && seine.closed) shoal.drift(current.x * dt, current.z * dt); // só depois de cercado: até lá, a rede deriva e ele não
      boat.order = stage === 'set' ? -0.55 : 0;

      if (stage === 'call' && time > 1.2) {
        stage = 'set';
        time = 0;
        cast();
      } else if (stage === 'set') {
        resolve(mishaps.update(dt, Math.max(0, boat.speed), false));
        if (stage === 'set') setNet(dt);
      } else if (stage === 'purse') {
        resolve(mishaps.update(dt, 0, pulls.read().some(Boolean)));
        if (stage === 'purse') purseNet(dt);
      } else if (stage === 'done') stow();
      if ((stage === 'done' && before < 4.5 && time >= 4.5) || (stage === 'lost' && before < 1.8 && time >= 1.8)) showSummary();

      seine.update(dt, current);
      safa.update(dt, current, seine.out && !seine.closed ? seine.head : null);
      hold(dt);
      leaps.update(dt, stage === 'done' ? caught : 0, shoal);

      const { active } = mishaps;
      const jammed = Boolean(active) && (stage === 'set' || stage === 'purse');
      clearButton.hidden = !jammed;
      if (jammed) {
        clearName.textContent = active.name.toUpperCase();
        clearButton.classList.toggle('calm', mishaps.canClear(pulls.read().some(Boolean)));
        clearBar.style.transform = `scaleX(${(active.clearing > 0 ? active.clearing : active.left / active.time).toFixed(3)})`;
      }
      purse.hidden = stage !== 'purse' || stuck.active;
      if (stage === 'purse') {
        const words = heads.ready ? 'os dois cabos da artinida' : 'cabo da safa';
        if (pullWords.textContent !== words) pullWords.textContent = words;
        if (Math.abs(boat.speed) < 0.3) boat.motorOff = true; // com a boia na mão e a arte parada, já não faz falta
      }
      speak();
      plan.update(dt, { pulls: heads.ready ? seine.pulls : [heads.pulled], seine, ringman, safa, shoal, boat, start, adrift: serrador.loose ? serrador.tip : null });
    },
  };
}
