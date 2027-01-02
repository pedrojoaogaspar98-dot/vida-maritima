// Arranque: motor, céu e luz, câmara e ciclo do jogo.
import { createShade } from './shade.js';
import { createSwash } from './swash.js';
import { createEnvironment } from './sky.js';
import { createOcean } from './ocean.js';
import { createBoat } from './boat.js';
import { createDourado } from './dourado.js';
import { createPort } from './port.js';
import { createBeach } from './beach.js';
import { BERTH, createMooring } from './mooring.js';
import { createMotor } from './motor.js';
import { createControls } from './controls.js';
import { DERIVA_DA_ARTE, idling } from './current.js';
import { SEGURAR } from './torrent.js';
import { createHaul } from './haul.js';
import { createHiring } from './hiring.js';
import { createKit } from './kit.js';
import { createHud } from './hud.js';
import { isPaused } from './pause.js';
import { createMinimap } from './minimap.js';
import { createImpactFeedback } from './impact.js';
import { hush } from './audio.js';
import { createSounds } from './sounds.js';
import { createRefuel } from './refuel.js';
import { createLanterns } from './lantern.js';
import { createTorch } from './torch.js';
import { createStream } from './stream.js';
import { createLaunch } from './launch.js';
import { createLeak } from './leak.js';
import { createOrder } from './order.js';
import { createJob } from './job.js';
import { createProposals } from './proposals.js';
import { conditionOf, createRapa } from './rapa.js';
import { fameLevel } from './fame.js';
import { createPlayer } from './player.js';
import { createRecords } from './records.js';
import { createSearch } from './search.js';
import { seabedAt } from './shoal.js';
import { createSeine } from './seine.js';
import { createBases, here, seedOf } from './bases.js';
import { createBowFish } from './bowfish.js';
import { createCargo } from './fish.js';
import { createCalendar } from './calendar.js';
import { createMoon } from './moon.js';
import { createLoba } from './loba.js';
import { createEmbark } from './embark.js';
import { createFaults } from './faults.js';
import { createAdrift } from './adrift.js';
import { createAnchorage } from './anchorage.js';
import { createSewing } from './sewing.js';
import { createMending } from './mending.js';
import { createNetway } from './netway.js';
import { createRepair } from './repair.js';
import { createOwner } from './owner.js';
import { createTow } from './tow.js';
import { createStore } from './store.js';
import { createWeek } from './week.js';
import { createAccounts } from './accounts.js';
import { createClock, sayHour, sunAt } from './clock.js';
import { createBumps } from './bump.js';
import { createCoast } from './coast.js';
import { createFleet } from './fleet.js';
import { createVoyage } from './voyage.js';
import { createHours } from './hours.js';
import { createLedger } from './ledger.js';
import { createYard } from './yard.js';
import { createSale } from './sale.js';
import { createRumour } from './rumour.js';
import { createShop } from './shop.js';
import { createParts } from './parts.js';
import { createEngine } from './engine.js';
import { AGROUND, createHulls } from './hulls.js';
import { createWinchParts } from './winchparts.js';
import { CAN, createTanks } from './tanks.js';
import { createShipyard } from './shipyard.js';
import { createUpgrades } from './upgrades.js';
import { createZones } from './zones.js';
import { createFishing } from './fishing.js';
import { createPreparation } from './prep.js';
import { createRoster } from './roster.js';
import { createStamina } from './stamina.js';
import { weighArte } from './weight.js';
import { createAutosave, loadGame, safeNumber } from './save.js';
import { isMenuOpen, whenMenuCloses } from './menu.js';

const ABOARD_DOURADO = 4;   // homens que o dourado leva: lancheiro, dois no salabardo e um na pá
const START_MONEY = 15000; // Kz
const OLD_WINCH = 0.1;       // parte do tempo a mais que as peças gastas dão ao guincho: daí para cima está velho e demora mais a alar
const JUMP = 150;            // m de uma vez: a câmara já não vai atrás, aparece lá
const OUT_OF_SIGHT = 600;    // m da costa: daí para fora não se vê o que lá ficou
const IN_SIGHT = 60;         // m da boia a que se chega, no regresso
const DOURADO_THIRST = 0.12; // L/m (acelerado, como o da arte)
const OLD_HOLD = 200; // kg de peixe, só na pesca antiga
const MAX_PIXEL_RATIO = 1.5;
const MAX_STEP = 0.1; // s, evita saltos depois de uma pausa
const STILL = { throttle: 0, steer: 0 };
// ?sair começa já com a arte preparada, amarrada à boia, pronta a sair.
const PREPARED = new URLSearchParams(window.location.search).has('sair');
// ?sair&noite: o mesmo, de noite.
const PREPARED_NIGHT = PREPARED && new URLSearchParams(window.location.search).has('noite');
// ?navegar salta a preparação e abre a condução livre com as zonas de pesca antigas, para experiências.
const SAILING = new URLSearchParams(window.location.search).has('navegar');

const KEEPS = !PREPARED && !SAILING; // as experiências não mexem no progresso

/** Arrastar o dedo no mar roda a vista à volta da arte, para procurar. Volta sozinha para a proa a navegar. */
function createLook(canvas) {
  let angle = 0;
  let finger = null;
  let idle = 0;
  canvas.addEventListener('pointerdown', (e) => { finger ??= { id: e.pointerId, x: e.clientX }; });
  window.addEventListener('pointermove', (e) => {
    if (finger?.id !== e.pointerId) return;
    angle += (e.clientX - finger.x) * 0.007;
    angle = Math.atan2(Math.sin(angle), Math.cos(angle));
    finger.x = e.clientX;
  });
  const release = (e) => { if (finger?.id === e.pointerId) finger = null; };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  return {
    reset() { angle = 0; },
    update(dt, speed) {
      idle = finger ? 0 : idle + dt;
      if (idle > 2.5 && Math.abs(speed) > 2) angle *= Math.exp(-1.2 * dt);
      return angle;
    },
  };
}

/**
 * Câmara atrás do barco. A distância ao barco é fixa e só o ângulo e a altura
 * são suavizados: assim não treme quando os fotogramas variam.
 */
function createChaseCamera(scene, engine, boat, canvas) {
  const ease = (t) => t * t * (3 - 2 * t);
  const camera = new BABYLON.FreeCamera('chase', BABYLON.Vector3.Zero(), scene);
  camera.minZ = 0.5;
  camera.maxZ = 3200;
  const target = new BABYLON.Vector3();
  let follow = boat.heading;
  let turned = 0;
  let baseY = boat.position.y;
  const [eye, aim] = [new BABYLON.Vector3(), new BABYLON.Vector3()]; // vista do lanço, suavizada
  const last = { eye: new BABYLON.Vector3(), aim: new BABYLON.Vector3() };
  let shown = 0;
  let left = 1.5; // s a sair da última vista própria
  const look = createLook(canvas);
  let lens = 0.98; // rad que a vista abarca
  let glide = null; // passagem de outra câmara para esta: { eye, aim, fov, share }

  return {
    camera,
    /** A arte mudou de sítio de repente: a câmara vai com ela. */
    shift({ x, z }) {
      for (const point of [eye, aim, last.eye, last.aim, camera.position]) point.addInPlaceFromFloats(x, 0, z);
    },
    /** Fica parada a ver outro sítio: { eye, aim }. */
    stand(view) {
      camera.fov = engine.getAspectRatio(camera) < 1 ? 1.05 : view.fov ?? 0.75;
      camera.position.set(...view.eye);
      camera.setTarget(target.set(...view.aim));
    },
    /** Vem devagar de onde a câmara está agora. */
    glide() {
      glide = { eye: camera.position.clone(), aim: camera.position.add(camera.getForwardRay().direction.scale(12)), fov: camera.fov, share: 0 };
      follow = boat.heading;
      look.reset();
    },
    /** raised: a arte fica mais acima no ecrã, para a sonda não a tapar. aside: rad que a vista se vira. view: { eye, aim } próprios, durante o lanço. */
    update(dt, ocean, raised, aside = 0, view = null) {
      const portrait = engine.getAspectRatio(camera) < 1;
      camera.fov = portrait ? 1.15 : (raised ? 0.98 : 0.85);
      const distance = (portrait ? 15 : 13) + (raised ? (portrait ? 3 : 8) : 0);
      turned += (aside - turned) * (1 - Math.exp(-1.3 * dt));
      follow += (boat.heading - follow) * (1 - Math.exp(-2.2 * dt));
      const yaw = follow + turned + (view ? 0 : look.update(dt, boat.speed));
      baseY += (boat.position.y - baseY) * (1 - Math.exp(-1.5 * dt));

      const x = boat.position.x - Math.sin(yaw) * distance;
      const z = boat.position.z - Math.cos(yaw) * distance;
      camera.position.set(x, Math.max(baseY + (raised ? 7.2 : 5.6), ocean.heightAt(x, z) + 1.5), z);
      target.set(boat.position.x + Math.sin(yaw) * 5, baseY + (raised ? (portrait ? -2 : -0.9) : 2), boat.position.z + Math.cos(yaw) * 5);
      lens += ((view?.fov ?? camera.fov) - lens) * (1 - Math.exp(-2.5 * dt)); // da proa vê-se mais longe
      if (Math.abs(lens - camera.fov) > 0.002) camera.fov = lens;
      if (view) {
        last.eye.set(...view.eye);
        last.aim.set(...view.aim);
        const turn = look.update(dt, boat.speed);
        if (view.look && turn) { // da proa, o dedo vira a cabeça
          const [dx, dz] = [last.aim.x - last.eye.x, last.aim.z - last.eye.z];
          last.aim.x = last.eye.x + dx * Math.cos(turn) + dz * Math.sin(turn);
          last.aim.z = last.eye.z + dz * Math.cos(turn) - dx * Math.sin(turn);
        }
        // Muda devagar de uma vista para a outra.
        if (shown < 1) { // de onde a câmara está, mesmo a meio de voltar para trás da arte
          const k = ease(shown);
          BABYLON.Vector3.LerpToRef(camera.position, eye, k, eye);
          BABYLON.Vector3.LerpToRef(target, aim, k, aim);
        }
        if (BABYLON.Vector3.Distance(eye, last.eye) > JUMP) { // a arte mudou de sítio de repente
          eye.copyFrom(last.eye);
          aim.copyFrom(last.aim);
        }
        const pace = view.pace ?? 2;
        left = 3 / pace;
        BABYLON.Vector3.LerpToRef(eye, last.eye, 1 - Math.exp(-pace * dt), eye);
        BABYLON.Vector3.LerpToRef(aim, last.aim, 1 - Math.exp(-1.3 * pace * dt), aim);
      }
      shown = view ? 1 : Math.max(0, shown - dt / left);
      if (shown > 0) {
        const k = ease(shown);
        BABYLON.Vector3.LerpToRef(camera.position, eye, k, camera.position);
        BABYLON.Vector3.LerpToRef(target, aim, k, target);
      }
      if (glide) {
        glide.share = Math.min(1, glide.share + dt / 2);
        const k = glide.share * glide.share * (3 - 2 * glide.share);
        BABYLON.Vector3.LerpToRef(glide.eye, camera.position, k, camera.position);
        BABYLON.Vector3.LerpToRef(glide.aim, target, k, target);
        camera.fov = glide.fov + (camera.fov - glide.fov) * k;
        if (glide.share === 1) glide = null;
      }
      camera.setTarget(target);
    },
  };
}

/** Baixa a resolução aos poucos se o telemóvel não aguentar a fluidez. */
function createQualityGuard(engine) {
  let ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  let elapsed = 0;
  let frames = 0;
  engine.setHardwareScalingLevel(1 / ratio);
  return (seconds) => {
    if (seconds > 0.5) return; // regresso de uma pausa, não conta
    elapsed += seconds;
    frames += 1;
    if (elapsed < 4) return;
    if (frames / elapsed < 32 && ratio > 0.7) {
      ratio = Math.max(0.7, ratio * 0.8);
      engine.setHardwareScalingLevel(1 / ratio);
    }
    elapsed = 0;
    frames = 0;
  };
}

/** Deixa o telemóvel respirar entre as peças grandes, para os botões responderem enquanto o jogo se monta. */
const breathe = () => new Promise((then) => { setTimeout(then); });

async function start() {
  const canvas = document.getElementById('game');
  const engine = new BABYLON.Engine(canvas, true, { stencil: false, audioEngine: false });
  const checkQuality = createQualityGuard(engine);
  const scene = new BABYLON.Scene(engine);
  scene.skipPointerMovePicking = true;

  const environment = createEnvironment(scene);
  const ocean = createOcean(scene, environment);
  const seine = SAILING ? null : createSeine(scene, ocean); // logo a seguir ao mar: ver seine.js
  await breathe();
  const port = createPort(scene);
  const beach = createBeach(scene);
  await breathe();
  const motor = createMotor(scene);
  const motors = { arte: motor, dourado: createMotor(scene, { size: 0.9, twin: true }) };
  const boat = createBoat(scene, BERTH, environment.sun, motor);
  await breathe();
  const dourado = createDourado(scene, beach.douradoSpot, beach.groundAt, ocean, motors.dourado);
  await breathe();
  const colliders = [...port.colliders, beach.collider]; // os cascos batem uns nos outros à parte (ver bump.js)
  const zones = SAILING ? createZones(scene) : null;
  const chase = createChaseCamera(scene, engine, boat, canvas);
  const controls = createControls();
  const hud = createHud();
  const mooring = createMooring(scene, boat);
  const minimap = createMinimap({ buoy: mooring.mapMarker, shore: beach.mapArea.minX });
  const impact = createImpactFeedback();
  const sounds = createSounds();
  const saved = KEEPS ? loadGame() : null;
  const player = { money: safeNumber(saved?.money, 0, 1e12, START_MONEY) };
  const upgrades = createUpgrades(saved?.upgrades);
  const parts = createParts(saved?.parts);
  const engineParts = createEngine(saved?.engine);
  const winchParts = createWinchParts(saved?.winch);
  const hulls = createHulls(saved?.hulls);
  const tanks = createTanks(saved?.tanks);
  boat.fitOut(tanks);
  boat.fill();
  const roster = createRoster((effects) => {
    const better = upgrades.improve(effects);
    // Com peças gastas fecha-se mais devagar do que o costume, e o peixe não espera mais por isso.
    return { ...better, purseTime: better.purseTime * (1 + winchParts.share('slow')), purseLimit: better.purseTime };
  }, () => ({ fame: fameLevel(job.fame), condition: job.rapa ? conditionOf(rapa.read(job.rapa)) : 0 }));
  if (saved) roster.restore(saved.crew);
  const stamina = createStamina(() => roster.haulers, saved?.stamina);
  const ledger = createLedger(roster, saved?.ledger);
  /** O que os barcos andam e gastam, e quanto o guincho demora a pegar, conforme as peças e os cascos. */
  const tune = () => {
    boat.thirst = upgrades.thirst * (1 + engineParts.share('thirst')) * hulls.thirst('arte');
    boat.force = (1 - engineParts.share('force')) * hulls.pace('arte');
    Object.assign(dourado.hull, { pace: hulls.pace('dourado'), thirst: hulls.thirst('dourado') });
    boat.winch.lag = winchParts.share('crank');
  };
  const shipyard = createShipyard({ hulls, today: () => calendar.date, onArrive: tune, saved: saved?.shipyard });
  const crewUp = () => {
    boat.response = roster.effects.response;
    tune();
    boat.deckhands.board(roster.counts);
    tow?.crew(roster.counts.chata);
  };
  boat.onReserve = (left) => hud.showMessage(`Bidões vazios: entrou a reserva de ${CAN} L${left ? `. Fica ${left}` : ''}`, true);
  const refuel = createRefuel([beach.refuelArea, port.refuelArea], boat);
  const hold = SAILING ? { fish: 0, capacity: OLD_HOLD } : createCargo();
  const fishing = zones ? createFishing(zones, boat, hold, hud) : null;
  const order = createOrder();
  const faults = createFaults();
  if (saved) {
    boat.fuel = safeNumber(saved.fuel, 0, boat.fuelCapacity, boat.fuelCapacity);
    boat.reserve = Math.floor(safeNumber(saved.reserve, 0, boat.cans, boat.cans));
    if (saved.job?.rapa) hold.capacity = safeNumber(saved.job.rapa.cuba, 1, hold.capacity, hold.capacity);
    hold.restore(saved.boxes, saved.bow);
    dourado.setLoad(hold.fish);
    faults.restore(saved.faults);
  }
  const NEW_GAME = KEEPS && !saved; // só um jogo novo começa sem trabalho
  const calendar = createCalendar();
  if (saved) calendar.restore(saved.calendar);
  calendar.night ||= PREPARED_NIGHT;
  const bases = createBases(() => calendar.week, saved?.base, () => {
    ocean.settle();
    port.showCity(here.city);
  });
  const job = createJob({ saved: saved?.job, old: NEW_GAME ? null : here.id, date: () => calendar.date, here: () => here.id, money: () => player.money });
  const records = createRecords(saved?.records);
  const rumour = createRumour(saved?.rumour);
  if (job.rapa) records.hire(job.rapa.owner);
  const rapa = createRapa({ engine: engineParts, winch: winchParts, hulls, parts, upgrades, faults, tanks, shipyard, ledger });
  /** A cuba da rapa manda nas caixas a bordo. */
  const load = () => {
    const { dourado: has, cubas, cuba } = job.rapa;
    hold.rooms = has ? null : cubas.slice(0, kit.cubas);
    hold.capacity = dourado.capacity = has ? cuba : cubas.slice(0, kit.cubas).reduce((sum, n) => sum + n, 0);
  };
  /** Os barcos desta rapa: com dourado ou, sem ele, com as cubas a levar o peixe. */
  const crewBoats = () => {
    if (!job.rapa || SAILING) return;
    load();
    tow.refit(job.rapa.cubas);
    dourado.small = job.rapa.dourado ? null : tow.carriers;
    dourado.setLoad(hold.fish);
  };
  const clock = createClock(() => calendar.night, saved?.clock, () => winchParts.share('slow') >= OLD_WINCH || faults.has('winch'));
  const moon = createMoon(calendar);
  const fitTanks = () => {
    boat.fitOut(tanks);
    boat.fill();
  };
  const kit = createKit(upgrades, saved?.kit, () => job.rapa?.cubas.length ?? 0, tanks, fitTanks);
  const voyage = SAILING ? null : createVoyage({
    onMeet: () => fleet?.pass(),
    boat, mooring, clock, ocean,
    at: () => minimap.at,
    free: () => free() && !dourado.called && !sewing.busy && !search.ahead,
    onLeave() {
      if (!tow.posts.length) return;
      tow.regroup();
      fade();
    },
    /** O mar do jogo é mais curto do que as milhas: ao chegar, a boia aparece à frente da proa, do lado do mar. */
    onArrive() {
      const way = Math.max(0.35, Math.min(Math.PI - 0.35, Math.atan2(Math.sin(boat.heading), Math.cos(boat.heading))));
      const { x, z } = mooring.mapMarker;
      const by = { x: x - Math.sin(way) * IN_SIGHT - boat.position.x, z: z - Math.cos(way) * IN_SIGHT - boat.position.z };
      boat.position.x += by.x;
      boat.position.z += by.z;
      chase.shift(by);
      if (dourado.escorting) dourado.follow(() => boat, true);
      tow.regroup();
      fade();
    },
    onBurn: (litres) => ledger.burn(litres),
  });
  const search = SAILING ? null : createSearch(scene, boat, mooring, ocean, order, faults, () => calendar.night, clock, moon, upgrades, voyage, () => minimap.at);
  const record = (boxes) => {
    records.lance({ boxes, night: calendar.night, found: search.found, south: minimap.north < 0 });
    ledger.caught(boxes, search.found === 'light');
    if (boxes > 0) rumour.caught(minimap.at, clock.hour);
  };
  const launch = SAILING ? null : createLaunch({
    scene, boat, ocean, search, seine, order, faults, roster, clock, moon, sailing: () => voyage.leg !== '', sayLoad: (boxes) => hold.say(boxes), onHaul: (lance) => haul.begin(lance), onLost: () => record(0),
  });
  const bow = SAILING ? null : Object.assign(createBowFish(scene, boat), { k: 0, from: null }); // o peixe que não coube no dourado
  const haul = SAILING ? null : createHaul({
    scene, boat, ocean, search, seine, order, dourado, hold, bow, faults, roster, stamina,
    onEnd: () => launch.reset(),
    onLance(boxes) {
      job.lance(boxes, harmed());
      roster.lance(boxes);
      record(boxes);
    },
    onFull: records.fill,
    onDrag: records.drag,
  });
  const torch = SAILING ? null : createTorch({ scene, boat, ocean });
  const stream = SAILING ? null : createStream(scene, ocean);
  const lanterns = SAILING ? null : createLanterns({ scene, boat, environment, ocean, seine });
  let whole = { net: faults.net, winch: faults.has('winch') }; // como estavam a rede e o guincho antes do lanço
  const harmed = () => faults.net > whole.net || (faults.has('winch') && !whole.winch);
  await breathe();
  const tow = SAILING ? null : createTow(scene, boat, dourado, ocean, { spots: beach.cubaSpots, groundAt: beach.groundAt, bowKnot: () => mooring.bowKnot }, kit, () => hulls.pace('cubas'), () => job.rapa?.cubas.length ?? null);
  crewBoats();
  crewUp();
  search?.join(tow);
  // As outras rapas desta praia: vivem por si, também enquanto se está na boia (ver fleet.js).
  const fleet = SAILING ? null : createFleet({
    scene, ocean, boat, seabedAt,
    seed: () => seedOf(here.id),
    own: () => afloat(),
    shoals: () => search.schools,
    ringOf: () => launch.ring,
    take: (spot) => search.give(spot),
  });
  search?.meet(fleet);
  const stuck = () => haul.active || !(launch.idle || launch.marking || launch.open); // presa à rede, a arte não sai do sítio
  /** Os cascos do jogador que estão na água. */
  const afloat = () => (boat.root.isEnabled(false) ? [boat.hull(stuck()), dourado.body, ...tow.bodies].filter(Boolean) : []);
  let struck = 0; // m/s da pancada desta imagem na arte
  const bumps = createBumps(({ a, b, closing }) => {
    if (a.craft === boat || b.craft === boat) struck = Math.max(struck, closing);
  });
  let stage = ['prep', 'sea'].includes(saved?.stage) ? saved.stage : 'morning'; // do dia: morning, prep (arte por preparar) ou sea
  let preparation = null;
  const today = () => (stage === 'sea' ? calendar.nameAt(clock.hour) : calendar.name); // no mar, o dia muda à meia-noite
  /** Largada a boia num dia de mudança, o mar já é o da outra praia. */
  const depart = () => {
    const litres = mooring.tied ? null : bases.depart();
    if (litres === null) return;
    ledger.burn(litres);
    fade();
  };
  /** Amarrada na boia da praia nova: a viagem leva um dia de trabalho, contado desde o embarque. */
  const arrive = () => {
    bases.arrive();
    clock.crossing();
    fade();
  };
  const prepare = () => {
    stage = 'prep';
    search.rest();
    preparation = createPreparation(scene, boat, () => {
      preparation = null;
      stage = 'sea';
      chase.glide();
      mooring.release();
      depart();
      search.start();
    });
  };

  const loba = createLoba(scene, beach.groundAt, motors);
  const shade = createShade(scene, environment.sun);
  const swash = createSwash(scene, beach.shore, ocean.ripples);
  const coast = createCoast(scene, ocean);
  const store = createStore(scene, loba, motors, kit, () => ({ truck: job.rapa?.dourado !== false, cubas: job.rapa?.cubas.length ?? 0, cans: tanks.cans, big: tanks.litres > 60, deep: upgrades.has('deep') }));
  store.restore(saved?.lightsOut);
  const mending = createMending(scene, beach.groundAt);
  const owner = createOwner({
    ledger, faults, parts,
    onMend: () => netway.bring(() => repair.start('net', () => netway.takeBack())),
    onWait: (days) => week.wait(days),
  });
  const repair = createRepair({ mending, faults, roster, ledger, owner, onCrew: crewUp });
  /** Guincho avariado: a arte fica na boia, conserta-se já e depois segue-se com then. */
  const mendFirst = (then) => {
    if (!faults.has('winch')) return then();
    mooring.moor();
    return repair.start('winch', then);
  };
  const free = () => !preparation && launch.idle && !haul.active; // nada em curso no mar
  /** A fase do lanço em que se está, para o relógio (ver scale.js). */
  const phaseNow = () => {
    if (haul.active) return haul.hauling ? 'alar' : 'arrumar';
    if (launch.idle || launch.marking) return search.light ? 'luz' : 'procura';
    return launch.open ? 'cerco' : launch.failed ? 'arrumar' : 'alar';
  };
  // A rede rasgada só se conserta quando o jogador decide, com a arte na boia.
  const mendButton = document.getElementById('btn-mend');
  const canMendNet = () => faults.has('net') && !week.open && free() && mooring.tied && dourado.resting && hold.unsold === 0 && !sale.open && !accounts.open && !repair.open && !netway.open;
  // Vai no dourado e no carro até à lobá e, consertada, volta pelo mesmo caminho.
  const sewing = createSewing({
    boat, faults, parts,
    canSew: () => search.atSea && free() && !repair.open && !week.open && !sale.open && !accounts.open,
    pace: () => roster.hands,
  });
  const adrift = SAILING ? null : createAdrift({
    scene, boat, mooring, dourado, clock, voyage, hud, free,
    flow: () => launch.flow, solids: () => (voyage.coast ? [] : [...port.colliders, beach.collider]), fade: () => fade(),
    onAground() {
      hulls.hurt('arte', AGROUND);
      job.bang();
      tune();
    },
  });
  const netway = createNetway({ scene, boat, dourado, spot: beach.douradoSpot, gate: loba.spot, groundAt: beach.groundAt, onCut: () => fade() });
  mendButton.addEventListener('click', () => {
    if (canMendNet()) owner.ask();
  });
  let sailed = Boolean(saved?.sailed); // já se saiu da boia hoje
  const inPort = () => free() && sailed && mooring.tied && dourado.moored && !sale.open && !accounts.open && !repair.open && !netway.open;
  const anchorage = createAnchorage({ hulls, tide: () => moon.today.tide, saved: saved?.anchorage, exists: () => job.rapa?.dourado !== false });
  const leak = createLeak({ left: hulls.left, boats: () => (job.rapa?.dourado === false ? ['arte'] : ['arte', 'dourado']), rested: () => calendar.opening });
  const embark = SAILING ? null : createEmbark({ scene, boat, motors, dourado, tow, spot: beach.cubaSpots[0], douradoSpot: beach.douradoSpot, anchored: () => anchorage.spot, groundAt: beach.groundAt, onCut: () => fade() });
  /** Todos em terra: a arte na boia, o dourado fundeado e as cubas no lugar delas. */
  const layUp = () => {
    mooring.moor();
    dourado.anchor(anchorage.spot);
    tow.part();
    boat.people(false);
    if (sailed) for (const machine of [engineParts, winchParts, hulls]) machine.wear();
    tune();
    sailed = false;
    boat.fill(); // os bidões enchem-se enquanto se descansa
  };
  const proposals = createProposals({
    job,
    now: () => rapa.read({ ...job.rapa, base: here.id }),
    onHire(offer) {
      rapa.fit(offer);
      records.hire(offer.owner);
      crewBoats();
      anchorage.reset();
      dourado.anchor(anchorage.spot);
      boat.fitOut(tanks);
      boat.fill();
      crewUp();
      if (stage === 'morning' && calendar.opening) embark?.bare(); // só o material que esta rapa tem é que está na lobá
      bases.settle(offer.base);
      fade();
    },
  });
  const week = SAILING ? null : createWeek({ job, proposals, records, rumour, player: createPlayer({ job, records, money: () => player.money, proposals }), tell: hud.showMessage, shipyard, moon, bases,
    calendar,
    ledger,
    clock,
    roster,
    stamina,
    hours: createHours(clock, anchorage, leak),
    anchorage,
    away: { get hours() { return voyage.back; }, pass: () => voyage.skip() },
    kit,
    hiring: createHiring(roster, crewUp),
    embark: (goods, then) => embark.start(goods, () => { store.settle(); then(); }),
    carry(load, then, again) {
      const open = () => store.start({ load, all: !load || (calendar.opening && !again), night: (calendar.night || bases.to !== null) && job.rapa?.cubas.length !== 0, then }); // numa mudança vai tudo, também as luzes; sem cubas não as há
      if (load) return open();
      // Fim da semana: o motor sai primeiro da arte e vem na cuba para terra.
      if (bases.travelling) embark.settle();
      else {
        mooring.moor();
        dourado.anchor(anchorage.spot);
        tow.part();
        boat.people(false);
      }
      return embark.fetch(open);
    },
    canEnd: () => inPort() && hold.unsold === 0, // o peixe vende-se no dia em que é pescado
    onMoor() {
      layUp();
      stage = 'morning';
    },
    onRest: () => layUp(),
    onStay: () => accounts.again(),
    onWaited: () => faults.mend('net'),
    onSail(unprepared) {
      load(); // conforme as cubas que se levam
      if (!dourado.small) ledger.burn(anchorage.spot.litres);
      if (unprepared) prepare();
      else stage = 'sea';
    },
  });
  if (week) createShop({
    job, upgrades, parts, faults, ledger, tanks, engine: engineParts, winch: winchParts, hulls, shipyard, onBuy: crewUp,
    onTanks: fitTanks,
  });
  const accounts = createAccounts(ledger, player, () => week.canRest, (choice) => mendFirst(() => {
    if (choice === 'day') week.endDay();
    else if (choice === 'rest') week.rest();
  }));
  let yard = null; // a gente da beira só se faz quando é precisa
  const sale = SAILING ? null : createSale({
    hold,
    dourado,
    boat,
    tow,
    mooring,
    clock,
    rumour,
    yard() {
      if (!yard) {
        yard = createYard(scene, beach.douradoSpot, beach.groundAt, dourado.root);
        yard.setNight(dusk);
        environment.setNight(dusk); // se já é de noite, o que é novo escurece também
      }
      return yard;
    },
    canSell: () => (free() || haul.laden) && (stage === 'sea' || PREPARED) && !preparation && !week.open && !accounts.open && !repair.open && !netway.open,
    onSold(paid, boxes) {
      const sold = { paid, boxes, lit: search.found === 'light' };
      if (haul.laden && haul.bag > 0) accounts.settle(sold, hold.say(haul.bag));
      else if (mooring.tied && hold.bowFish > 0) accounts.settle(sold, hold.say(hold.bowFish), 'Na proa da arte, por vender');
      else accounts.settle(sold);
    },
  });

  if (week && stage === 'morning' && calendar.opening) embark.bare(); // a semana ainda não abriu
  if (PREPARED) search?.start();
  else if (week) {
    if (!sailed && hold.unsold === 0) dourado.anchor(anchorage.spot); // ainda não se saiu hoje
    if (stage === 'morning') boat.people(false);
    else if (!sailed) {
      dourado.board();
      tow.gather();
    }
    if (stage === 'sea' || (stage === 'morning' && !calendar.opening)) search.start(); // a arte já está preparada
    whenMenuCloses(() => {
      if (stage === 'prep') prepare();
      else if (stage === 'morning') week.morning();
    });
  }
  // A meio da venda o peixe já saiu e o dinheiro ainda não entrou: espera-se pelas contas.
  const autosave = KEEPS ? createAutosave(() => (isMenuOpen() || sale.open ? null : {
    money: player.money, fuel: Math.round(boat.fuel * 10) / 10, reserve: boat.reserve, engine: engineParts.state, winch: winchParts.state, hulls: hulls.state, shipyard: shipyard.state, tanks: tanks.state, boxes: hold.boxes, bow: hold.bow, faults: faults.state, upgrades: upgrades.state, parts: parts.state, ledger: ledger.state, clock: { ...clock.state, hour: clock.state.hour + (voyage?.back ?? 0) }, // ao voltar ao jogo a arte está na boia: o regresso conta
    base: bases.state, job: job.state, records: records.state, rumour: rumour.state,
    crew: roster.state, stamina: stamina.state, calendar: calendar.state, anchorage: anchorage.state, lightsOut: store.lightsOut, kit: kit.state, stage, sailed,
  })) : null;

  let ashore = null; // yard ou loba, quando se está em terra
  let moored = true;
  let dusk = 0;       // escuridão que se vê, de 0 a 1
  let sunHeight = -1; // do sol, de 0 a 1
  let wet = false;    // a rede já foi hoje à água
  let reach = 0; // m a que o dourado foi, nesta viagem
  const countTrip = () => {
    if (dourado.small) return; // à ginga não se gasta
    if (!dourado.resting) reach = Math.max(reach, Math.hypot(boat.position.x - beach.douradoSpot.stern.x, boat.position.z - beach.douradoSpot.stern.z));
    else if (reach) {
      ledger.burn(reach * (1 + dourado.burn) * DOURADO_THIRST); // ida vazio e volta carregado
      reach = 0;
    }
  };
  let hour = clock.hour;
  const pushed = { x: 0, z: 0 }; // milhas que a corrente levou a arte nesta imagem, à hora do jogo: é o que se vê no mapa
  /** No pesqueiro, a corrente leva a arte parada ou devagar. Durante o lanço já vai com a rede, e sem combustível é com adrift.js. */
  const drift = (dt) => {
    const hours = Math.max(0, clock.hour - hour);
    hour = clock.hour;
    pushed.x = pushed.z = boat.holding = 0;
    ocean.stream = null;
    if (!voyage?.there) return;
    if (boat.fuel <= 0) { // à deriva, vai toda com a água; fundeada, não sai do sítio
      const { x, z } = adrift?.anchored || !free() ? { x: 0, z: 0 } : launch.flow;
      const knots = 1.944 * Math.min(hours, 0.1);
      Object.assign(pushed, { x: x * knots, z: z * knots });
      return;
    }
    const water = launch.waterAt(boat.position.x, boat.position.z);
    // Numa noite de correnteza, o motor gasta só a segurar a arte, e vê-se a água a passar por ela.
    if (water.force) {
      boat.holding = SEGURAR * water.force;
      ocean.stream = water;
    }
    const share = DERIVA_DA_ARTE * idling(boat.speed);
    const knots = 1.944 * share * Math.min(hours, 0.1);
    Object.assign(pushed, { x: water.x * knots, z: water.z * knots });
    if ((!launch.idle && !launch.marking) || haul.active) return;
    boat.position.x += water.x * share * dt;
    boat.position.z += water.z * share * dt;
  };
  /** O que a correnteza encontra: a arte, a boia da safa e as cubas fixas. */
  const wetted = () => [
    { x: boat.position.x, z: boat.position.z, heading: boat.heading, beam: 2.4 * boat.grow, length: 8.4 * boat.grow },
    launch.buoy,
    ...(tow?.posts ?? []).map(({ x, z, heading }) => ({ x, z, heading, beam: 2.2 * boat.grow, length: 4.9 * boat.grow })),
  ];
  const fade = () => {
    canvas.classList.remove('cut');
    void canvas.offsetWidth; // recomeça a passagem do escuro
    canvas.classList.add('cut');
  };

  scene.onBeforeRenderObservable.add(() => {
    const seconds = engine.getDeltaTime() / 1000;
    const dt = Math.min(seconds, MAX_STEP);
    ocean.animate(dt);
    const selling = Boolean(sale?.open || accounts.open || repair.open); // enquanto se vende, a arte e o cardume esperam
    const place = embark?.open ? embark : repair.open ? mending : netway.open ? netway : store.open ? loba : selling ? yard : null;
    ocean.sheltered = place !== null && place === yard;
    if (place !== ashore) {
      if (ashore === yard) yard?.hide();
      ashore = place;
      document.body.classList.toggle('inland', ashore === loba || ashore === mending || ashore === netway || (ashore !== null && ashore === embark));
      fade();
    }
    // A noite vê-se no mar, na venda e no embarque de quem volta ao mar no mesmo dia. A preparação e a lobá são com luz do dia.
    const nightly = ashore ? ashore === yard || (ashore === embark && week.resting) : !week?.open || week.resting;
    const darkness = !SAILING && (stage === 'sea' || PREPARED) && nightly ? Math.round(clock.darkness * 50) / 50 : 0;
    // A luz acompanha a hora: ao meio-dia é clara. Em terra, a de meia manhã.
    const sunny = nightly && stage === 'sea' ? Math.round(sunAt(clock.hour) * 40) / 40 : 0.5;
    if (sunny !== sunHeight) {
      sunHeight = sunny;
      environment.setSun(sunny);
      ocean.setSun(sunny);
    }
    if (darkness !== dusk) {
      if (Math.abs(darkness - dusk) > 0.3) fade();
      dusk = darkness;
      boat.night = dusk > 0.4;
      const { light, phase } = moon.today;
      environment.setNight(dusk, light, phase);
      ocean.setNight(dusk, light);
      seine?.setNight(dusk);
      yard?.setNight(dusk);
    }
    lanterns?.update(dt, {
      on: !ashore && !preparation && (stage === 'sea' || PREPARED),
      working: launch.working || (haul.active && !haul.laden),
      hidden: Boolean(launch.fore),
    }, dusk, moon.today.light);
    torch?.update(dt, launch.torchAt, dusk, chase.camera.position);
    shade.update(dt, ashore !== null, sunHeight, yard && ashore === yard && !sale.buoy ? dourado.root.position : null);
    swash.update(dt, dusk, sunHeight);
    const waiting = selling || netway.open || Boolean(week?.open);
    const given = preparation || waiting ? STILL : controls.read();
    const input = haul?.laden ? { ...haul.drive(given), ...(voyage?.under && { burden: 0 }) } : voyage?.under && !waiting ? voyage.drive(given) : launch ? launch.drive(given) : given;
    boat.helm = input.helm ?? given.steer;
    if (!selling || sale.buoy) {
      wet = stage === 'sea' && (wet || seine?.paid > 0);
      // Os do salabardo saem dos marinheiros na rede e, com dois lancheiros, um deles ajuda. No dourado vão sempre; numa cuba, só enquanto ela carrega.
      const { counts } = roster;
      const scoopers = dourado.small && !dourado.beside ? 0 : ABOARD_DOURADO - counts.boatman;
      boat.deckhands.lend(scoopers + (sale?.buoy ? sale.gone : 0));
      if (!SAILING) boat.weight = weighArte({ men: roster.total - counts.chata - scoopers - (dourado.small ? 0 : counts.boatman), bow: hold.bowFish, towed: tow?.towed ?? 0, fuel: boat.fuel + boat.reserve * CAN, net: 1 - boat.gear.paid, wet, port: boat.deckhands.port, water: boat.water });
      if (free()) whole = { net: faults.net, winch: faults.has('winch') };
      // Entre lanços também há trabalho: coser, e a proa na âncora ou na boia de amarração.
      if (launch?.idle) boat.hands = sewing.busy ? 'sew' : adrift?.working || mooring.working ? 'bow' : null;
      boat.update(dt, input, ocean, voyage?.coast ? [] : colliders);
      ledger.burn(boat.burnt);
      mooring.update(dt, input, ocean, voyage?.coast);
      if (stage === 'sea' && bases.to) depart();
      else if (bases.travelling && mooring.tied) arrive();
    }
    bow?.update(dt, hold.bowFish, bow.k, bow.from);
    dourado.update(dt);
    if (selling && dourado.small) tow.sell(dt);
    if (!netway.open) countTrip(); // a rede vai a consertar por conta do dono
    netway.update(dt);
    ocean.plain = Boolean(preparation); // ali a água é só fundo: sem o brilho do sol
    if (preparation) preparation.update(dt, chase.camera);
    else if (ashore) chase.stand(ashore.view(engine.getAspectRatio(chase.camera) < 1));
    else chase.update(dt, ocean, Boolean(search), search?.lookAside, (haul?.active ? haul : launch)?.view(engine.getAspectRatio(chase.camera) < 1));
    if (!waiting) {
      search?.update(dt, chase.camera.position);
      launch?.update(dt);
      haul?.update(dt);
    }
    if (adrift && !waiting && !preparation) adrift.update(dt, input);
    if (!waiting) drift(dt);
    stream?.update(dt, waiting || ashore || preparation ? null : ocean.stream, ocean.stream ? wetted() : []);
    if (tow && !selling) {
      const lance = launch.open ? 'open' : haul.laden ? 'laden' : haul.active || !(launch.idle || launch.marking) ? 'closed' : '';
      // O dourado vai com a arte e leva as cubas. Cheio de peixe, vai à beira vender e volta.
      if (mooring.tied && dourado.escorting) dourado.land();
      if (!mooring.tied && dourado.resting && (hold.fish === 0 || dourado.small) && free() && !waiting) dourado.follow(() => boat, moored);
      dourado.lance = lance;
      tow.update(dt, { moored: mooring.tied, lance, enclosed: haul.trips ? [] : launch.enclosed, gate: launch.gate, light: search.light, blinking: search.blinking, night: calendar.night, isDark: clock.dark, waterAt: launch.waterAt, eye: chase.camera.position });
      if (moored !== mooring.tied) fade(); // as cubas passam da areia para o reboque, ou ao contrário
      moored = mooring.tied;
    }
    if (fleet) {
      fleet.update(dt, { hour: clock.hour, date: calendar.date, leg: voyage.leg, ashore: Boolean(ashore), camera: chase.camera.position, isDark: clock.dark, hidden: Boolean(ashore) && voyage.coast > OUT_OF_SIGHT });
      dourado.traffic = fleet.near(dourado.position);
      struck = 0;
      if (!ashore && !preparation) bumps.update(dt, [...afloat(), ...fleet.bodies], boat.position);
      boat.impactSpeed = Math.max(boat.impactSpeed, struck);
    }
    sailed ||= !mooring.tied;
    if (voyage && !waiting && !preparation) voyage.update(dt, phaseNow());
    if (voyage) {
      const far = !ashore && voyage.coast > OUT_OF_SIGHT;
      const none = !job.rapa; // sem trabalho ainda não há barco nenhum
      document.body.classList.toggle('jobless', none);
      coast.set(ashore ? 0 : voyage.coast);
      dourado.conceal(none || (far && dourado.resting));
      tow.conceal(far);
      boat.root.setEnabled(!none && (!ashore || voyage.coast < OUT_OF_SIGHT)); // da praia também não se vê a arte
    }
    if (voyage && !waiting && !preparation && !mooring.tied) {
      stamina.overtime(clock.extra);
    }
    sale?.update(dt);
    week?.update();
    loba.update(dt * store.quick);
    store.update();
    embark?.update(dt);
    if (faults.has('winch') && inPort() && !week.open) mendFirst(() => {});
    const canMend = canMendNet();
    if (mendButton.hidden === canMend) mendButton.hidden = !canMend;
    repair.update(dt);
    sewing.update(dt);
    if (impact.update(dt, boat.impactSpeed) && KEEPS && hulls.bang(boat.impactSpeed)) {
      job.bang();
      tune();
      hud.showMessage(`Batida forte: o casco da arte ficou a ${hulls.left('arte')}%`, false);
    }
    impact.shake(chase.camera);
    const { position } = boat;
    sounds.update(dt, {
      eye: chase.camera.position,
      inland: ashore === loba || ashore === mending || Boolean(netway.truck),
      boat: position,
      stream: ocean.stream?.force ?? 0,
      motor: !ashore && !preparation && boat.fuel > 0 && !boat.motorOff && (!mooring.tied || boat.power > 0.05) ? boat : null, // amarrada, tem-no parado
      winch: { state: ashore ? 'off' : boat.winch.state, pulling: boat.winchOn && !ashore },
      dourado: dourado.resting || dourado.still || dourado.small ? null : dourado.root.position,
      truck: netway.truck,
      lamps: calendar.night && tow ? tow.posts.filter(tow.shining) : [],
      flocks: search?.flocks ?? [],
      ringsOut: seine?.ringsOut ?? 0,
      account: player.money,
    });
    ocean.follow(boat, chase.camera.position, ashore ? (ashore === yard ? dourado.root.position : ashore === netway || ashore === embark ? ashore.focus : loba.spot) : undefined);
    hud.update({ knots: boat.knots, fuel: boat.fuel, fuelCapacity: boat.fuelCapacity, hour: sayHour(clock.hour) });
    zones?.update(dt, boat, ocean);
    minimap.update(dt, boat, tow?.posts, search?.full ? search.light : null, voyage, pushed);
    if (!preparation && !week?.open && !voyage?.coast) refuel.update();
    if (fishing) {
      fishing.update(dt);
      boat.winchOn = fishing.isHauling();
    }
    autosave?.update(dt);
    checkQuality(seconds);
  });

  window.addEventListener('resize', () => {
    engine.resize();
    if (isPaused()) scene.render(); // mudar de tamanho apaga a imagem
  });
  scene.executeWhenReady(() => { document.getElementById('loading').hidden = true; });
  engine.runRenderLoop(() => {
    if (isMenuOpen() || isPaused()) hush();
    else scene.render();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
}

function fail(message) {
  const loading = document.getElementById('loading');
  loading.classList.add('failed');
  loading.textContent = message;
}

/** O motor 3D vem com o jogo (lib/). Se esse ficheiro falhar, vai-se buscar ao site oficial. */
function fetchEngine() {
  return new Promise((then) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.babylonjs.com/v9.40.0/babylon.js';
    script.onload = script.onerror = then;
    document.head.append(script);
  });
}

if (!window.BABYLON) await fetchEngine();
if (!window.BABYLON) {
  fail('Não foi possível carregar o motor 3D. Verifica a internet e recarrega a página.');
} else if (!BABYLON.Engine.isSupported()) {
  fail('Este browser não suporta 3D (WebGL). Atualiza o Chrome.');
} else {
  start();
}
