// Arranque: motor, céu e luz, câmara e ciclo do jogo.
import { createOcean } from './ocean.js';
import { createBoat } from './boat.js';
import { createDourado } from './dourado.js';
import { createPort } from './port.js';
import { createBeach } from './beach.js';
import { BERTH, createMooring } from './mooring.js';
import { createControls } from './controls.js';
import { createHaul } from './haul.js';
import { createHiring } from './hiring.js';
import { createHud } from './hud.js';
import { createMinimap } from './minimap.js';
import { createImpactFeedback } from './impact.js';
import { createRefuel } from './refuel.js';
import { createLaunch } from './launch.js';
import { createOrder } from './order.js';
import { createSearch } from './search.js';
import { createSeine } from './seine.js';
import { createCargo } from './fish.js';
import { createCalendar } from './calendar.js';
import { createLoba } from './loba.js';
import { createFaults } from './faults.js';
import { createMending } from './mending.js';
import { createRepair } from './repair.js';
import { createTow } from './tow.js';
import { createStore } from './store.js';
import { createWeek } from './week.js';
import { createAccounts } from './accounts.js';
import { createYard } from './yard.js';
import { createSale } from './sale.js';
import { createZones } from './zones.js';
import { createFishing } from './fishing.js';
import { createPreparation } from './prep.js';
import { createRoster } from './roster.js';
import { createAutosave, loadGame, safeNumber } from './save.js';
import { isUpright } from './landscape.js';
import { isMenuOpen, whenMenuCloses } from './menu.js';

const START_MONEY = 15000; // Kz
const OLD_HOLD = 200; // kg de peixe, só na pesca antiga
const MAX_PIXEL_RATIO = 1.5;
const MAX_STEP = 0.1; // s, evita saltos depois de uma pausa
const STILL = { throttle: 0, steer: 0 };
// ?sair começa já com a arte preparada, amarrada à boia, pronta a sair.
const PREPARED = new URLSearchParams(window.location.search).has('sair');
// ?navegar salta a preparação e abre a condução livre com as zonas de pesca antigas, para experiências.
const SAILING = new URLSearchParams(window.location.search).has('navegar');

const NIGHT = false; // por agora só se pesca de dia, à sonda, sem gerador nem luz
const KEEPS = !PREPARED && !SAILING; // as experiências não mexem no progresso

function createEnvironment(scene) {
  const environment = {
    sunDirection: new BABYLON.Vector3(-0.55, 0.5, 0.67).normalize(),
    horizonColor: BABYLON.Color3.FromHexString('#d0dadd'),
    zenithColor: BABYLON.Color3.FromHexString('#7ba3c2'),
    fogDensity: 0.0018,
  };

  scene.clearColor = environment.horizonColor.toColor4(1);
  scene.ambientColor = BABYLON.Color3.Black();
  scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
  scene.fogDensity = environment.fogDensity;
  scene.fogColor = environment.horizonColor;

  const skyLight = new BABYLON.HemisphericLight('sky', BABYLON.Vector3.Up(), scene);
  skyLight.intensity = 0.62;
  skyLight.groundColor = BABYLON.Color3.FromHexString('#6f8288');
  const sun = new BABYLON.DirectionalLight('sun', environment.sunDirection.scale(-1), scene);
  sun.intensity = 0.85;
  sun.diffuse = BABYLON.Color3.FromHexString('#fff0d2');

  environment.sun = sun;
  createSky(scene, environment);
  return environment;
}

function createSky(scene, environment) {
  const material = new BABYLON.ShaderMaterial('sky', scene, {
    vertexSource: `
      precision highp float;
      attribute vec3 position;
      uniform mat4 worldViewProjection;
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = worldViewProjection * vec4(position, 1.0);
      }`,
    fragmentSource: `
      precision highp float;
      varying vec3 vDir;
      uniform vec3 sunDir;
      uniform vec3 horizonColor;
      uniform vec3 zenithColor;
      float hash(vec2 p) {
        p = fract(p * vec2(0.1031, 0.1030));
        p += dot(p, p.yx + 33.33);
        return fract((p.x + p.y) * p.x);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                   mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        float up = max(d.y, 0.0);
        vec3 color = mix(horizonColor, zenithColor, pow(up, 0.55));
        vec2 p = d.xz / (up + 0.12) * 1.6 + 40.0;
        float n = noise(p) * 0.55 + noise(p * 2.3) * 0.3 + noise(p * 5.1) * 0.15;
        float cloud = smoothstep(0.52, 0.85, n) * smoothstep(0.04, 0.3, up);
        color = mix(color, vec3(0.97, 0.97, 0.95), cloud * 0.6);
        float s = max(dot(d, sunDir), 0.0);
        color += vec3(1.0, 0.85, 0.6) * (pow(s, 12.0) * 0.16 + pow(s, 180.0) * 0.35);
        color = mix(color, vec3(1.0, 0.98, 0.9), smoothstep(0.9992, 0.9996, s));
        gl_FragColor = vec4(color, 1.0);
      }`,
  }, { attributes: ['position'], uniforms: ['worldViewProjection', 'sunDir', 'horizonColor', 'zenithColor'] });
  material.setVector3('sunDir', environment.sunDirection);
  material.setColor3('horizonColor', environment.horizonColor);
  material.setColor3('zenithColor', environment.zenithColor);
  material.backFaceCulling = false;

  const dome = BABYLON.MeshBuilder.CreateSphere('sky', { diameter: 3000, segments: 12 }, scene);
  dome.material = material;
  dome.infiniteDistance = true;
  dome.isPickable = false;
  dome.applyFog = false;
}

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
  const look = createLook(canvas);
  let glide = null; // passagem de outra câmara para esta: { eye, aim, fov, share }

  return {
    camera,
    /** Fica parada a ver outro sítio: { eye, aim }. */
    stand(view) {
      camera.fov = engine.getAspectRatio(camera) < 1 ? 1.05 : 0.75;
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
      const yaw = follow + turned + look.update(dt, boat.speed);
      baseY += (boat.position.y - baseY) * (1 - Math.exp(-1.5 * dt));

      const x = boat.position.x - Math.sin(yaw) * distance;
      const z = boat.position.z - Math.cos(yaw) * distance;
      camera.position.set(x, Math.max(baseY + (raised ? 7.2 : 5.6), ocean.heightAt(x, z) + 1.5), z);
      target.set(boat.position.x + Math.sin(yaw) * 5, baseY + (raised ? (portrait ? -2 : -0.9) : 2), boat.position.z + Math.cos(yaw) * 5);
      if (view) {
        last.eye.set(...view.eye);
        last.aim.set(...view.aim);
        // Muda devagar de uma vista para a outra.
        if (shown === 0) {
          eye.copyFrom(camera.position);
          aim.copyFrom(target);
        }
        BABYLON.Vector3.LerpToRef(eye, last.eye, 1 - Math.exp(-2 * dt), eye);
        BABYLON.Vector3.LerpToRef(aim, last.aim, 1 - Math.exp(-2.6 * dt), aim);
      }
      shown = view ? 1 : Math.max(0, shown - dt / 1.5);
      if (shown > 0) {
        BABYLON.Vector3.LerpToRef(camera.position, eye, shown, camera.position);
        BABYLON.Vector3.LerpToRef(target, aim, shown, target);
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

function start() {
  const canvas = document.getElementById('game');
  const engine = new BABYLON.Engine(canvas, true, { stencil: false, audioEngine: false });
  const checkQuality = createQualityGuard(engine);
  const scene = new BABYLON.Scene(engine);
  scene.skipPointerMovePicking = true;

  const environment = createEnvironment(scene);
  const ocean = createOcean(scene, environment);
  const seine = SAILING ? null : createSeine(scene, ocean); // logo a seguir ao mar: ver seine.js
  const port = createPort(scene);
  const beach = createBeach(scene);
  const boat = createBoat(scene, BERTH, environment.sun);
  const dourado = createDourado(scene, beach.douradoSpot, beach.groundAt, ocean);
  const colliders = [...port.colliders, beach.collider, dourado.collider];
  const zones = SAILING ? createZones(scene) : null;
  const chase = createChaseCamera(scene, engine, boat, canvas);
  const controls = createControls();
  const hud = createHud();
  const mooring = createMooring(scene, boat, hud);
  const minimap = createMinimap({
    areas: [...port.mapAreas, beach.mapArea], destination: beach.mapMarker, buoy: mooring.mapMarker,
  }, zones ? zones.list : []);
  const impact = createImpactFeedback();
  const saved = KEEPS ? loadGame() : null;
  const player = { money: safeNumber(saved?.money, 0, 1e12, START_MONEY) };
  const roster = createRoster();
  if (saved) roster.restore(saved.crew);
  const crewUp = () => {
    boat.response = roster.effects.response;
    boat.deckhands.board(roster.counts);
  };
  crewUp();
  const refuel = createRefuel([beach.refuelArea, port.refuelArea], boat, player, hud);
  const hold = SAILING ? { fish: 0, capacity: OLD_HOLD } : createCargo();
  const fishing = zones ? createFishing(zones, boat, hold, hud) : null;
  const order = createOrder();
  const faults = createFaults();
  if (saved) {
    boat.fuel = safeNumber(saved.fuel, 0, boat.fuelCapacity, boat.fuelCapacity);
    hold.restore(saved.boxes);
    dourado.setLoad(hold.fish);
    faults.restore(saved.faults);
  }
  const search = SAILING ? null : createSearch(scene, boat, mooring, ocean, order, faults, hold, NIGHT);
  const launch = SAILING ? null : createLaunch({
    scene, boat, ocean, search, seine, order, faults, roster, onHaul: (lance) => haul.begin(lance),
  });
  const haul = SAILING ? null : createHaul({ scene, boat, ocean, search, seine, order, dourado, hold, faults, roster, onEnd: () => launch.reset() });
  const tow = SAILING ? null : createTow(scene, boat, ocean, { spots: beach.cubaSpots, groundAt: beach.groundAt }, NIGHT);
  search?.join(tow);
  if (tow) colliders.push(...tow.colliders);
  let stage = ['prep', 'sea'].includes(saved?.stage) ? saved.stage : 'morning'; // do dia: morning, prep (arte por preparar) ou sea
  let preparation = null;
  const prepare = () => {
    stage = 'prep';
    search.rest();
    preparation = createPreparation(scene, boat, hud, () => {
      preparation = null;
      stage = 'sea';
      chase.glide();
      mooring.release();
      search.start();
    });
  };

  const launchButton = document.getElementById('btn-launch');
  const calendar = createCalendar();
  if (saved) calendar.restore(saved.calendar);
  const loba = createLoba(scene, beach.groundAt);
  const store = createStore(scene, loba, NIGHT);
  const mending = createMending(scene, beach.groundAt);
  const repair = createRepair({ mending, faults, roster, player, onCrew: crewUp });
  /** Guincho avariado: a arte fica na boia, conserta-se já e depois segue-se com then. */
  const mendFirst = (then) => {
    if (!faults.stopper) return then();
    mooring.moor();
    return repair.start(faults.stopper.id, then);
  };
  const free = () => !preparation && launch.idle && !haul.active; // nada em curso no mar
  // A rede rasgada só se conserta quando o jogador decide, com a arte na boia.
  const mendButton = document.getElementById('btn-mend');
  const canMendNet = () => faults.has('net') && !week.open && free() && mooring.tied && dourado.moored && !sale.open && !accounts.open && !repair.open;
  mendButton.addEventListener('click', () => { if (canMendNet()) repair.start('net', () => {}); });
  let sailed = Boolean(saved?.sailed); // já se saiu da boia hoje
  const inPort = () => free() && sailed && mooring.tied && dourado.moored && !sale.open && !accounts.open && !repair.open;
  const week = SAILING ? null : createWeek({
    calendar,
    player,
    roster,
    hiring: createHiring(roster, crewUp),
    carry: store.start,
    canEnd: () => inPort() && hold.fish === 0, // o peixe vende-se no dia em que é pescado
    onMoor() {
      mooring.moor();
      sailed = false;
      stage = 'morning';
    },
    onSail(unprepared) {
      if (unprepared) prepare();
      else stage = 'sea';
    },
  });
  const accounts = createAccounts(roster, player, (endDay) => mendFirst(() => { if (endDay) week.endDay(); }));
  let yard = null; // a gente da beira só se faz quando é precisa
  const sale = SAILING ? null : createSale({
    hold,
    dourado,
    yard: () => (yard ??= createYard(scene, beach.douradoSpot, beach.groundAt)),
    canSell: () => free() && !week.open && !repair.open && launchButton.hidden,
    onSold: (sales, left) => accounts.settle(sales, left),
  });

  if (PREPARED) search?.start();
  else if (week) {
    if (stage === 'sea' || (stage === 'morning' && !calendar.monday)) search.start(); // a arte já está preparada
    whenMenuCloses(() => {
      if (stage === 'prep') prepare();
      else if (stage === 'morning') week.morning();
      if (saved) hud.showMessage(`Progresso recuperado: ${calendar.name.toLowerCase()}, semana ${calendar.week}`, true);
    });
  }
  // A meio da venda o peixe já saiu e o dinheiro ainda não entrou: espera-se pelas contas.
  const autosave = KEEPS ? createAutosave(() => (sale.open ? null : {
    money: player.money, fuel: Math.round(boat.fuel * 10) / 10, boxes: hold.boxes, faults: faults.state,
    crew: roster.state, calendar: calendar.state, stage, sailed,
  })) : null;

  let ashore = null; // yard ou loba, quando se está em terra
  let moored = true;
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
    const place = repair.open ? mending : store.open ? loba : selling ? yard : null;
    if (place !== ashore) {
      if (ashore === yard) yard?.hide();
      ashore = place;
      document.body.classList.toggle('inland', ashore === loba || ashore === mending);
      fade();
    }
    const waiting = selling || Boolean(week?.open);
    const given = preparation || waiting ? STILL : controls.read();
    const input = launch ? launch.drive(given) : given;
    if (!selling) {
      boat.update(dt, input, ocean, colliders);
      mooring.update(dt, input, ocean);
    }
    dourado.update(dt);
    if (preparation) preparation.update(dt, chase.camera);
    else if (ashore) chase.stand(ashore.view(engine.getAspectRatio(chase.camera) < 1));
    else chase.update(dt, ocean, Boolean(search), search?.lookAside, (haul?.active ? haul : launch)?.view(engine.getAspectRatio(chase.camera) < 1));
    if (!waiting) {
      search?.update(dt, chase.camera.position);
      launch?.update(dt);
      haul?.update(dt);
    }
    if (tow && !selling) {
      if (launch.open && search.light) tow.drift(search.light, search.shoal.x, search.shoal.z);
      const lance = launch.open ? 'open' : haul.active || !launch.idle ? 'closed' : '';
      tow.update(dt, { moored: mooring.tied, lance, light: search.light, blinking: search.blinking, eye: chase.camera.position });
      if (moored !== mooring.tied) fade(); // as cubas passam da areia para o reboque, ou ao contrário
      moored = mooring.tied;
    }
    sailed ||= !mooring.tied;
    sale?.update(dt);
    week?.update();
    yard?.update(dt);
    loba.update(dt);
    store.update();
    if (faults.stopper && inPort() && !week.open) mendFirst(() => {});
    const canMend = canMendNet();
    if (mendButton.hidden === canMend) mendButton.hidden = !canMend;
    repair.update(dt);
    impact.update(dt, boat.impactSpeed);
    impact.shake(chase.camera);
    ocean.follow(boat, chase.camera.position, ashore ? (ashore === yard ? dourado.root.position : loba.spot) : undefined);
    hud.update({ knots: boat.knots, fuel: boat.fuel, fuelCapacity: boat.fuelCapacity, money: player.money, fish: hold.fish, unit: SAILING ? 'kg' : 'cx', day: calendar.short });
    zones?.update(dt, boat, ocean);
    minimap.update(dt, boat, tow?.posts, search?.full ? search.light : null);
    if (!preparation && !week?.open) refuel.update();
    if (fishing) {
      fishing.update(dt);
      boat.winchOn = fishing.isHauling();
    }
    autosave?.update(dt);
    checkQuality(seconds);
  });

  window.addEventListener('resize', () => engine.resize());
  scene.executeWhenReady(() => { document.getElementById('loading').hidden = true; });
  engine.runRenderLoop(() => { if (!isMenuOpen() && !isUpright()) scene.render(); });
}

function fail(message) {
  document.getElementById('loading').textContent = message;
}

if (!window.BABYLON) {
  fail('Não foi possível carregar o motor 3D. Verifica a internet e recarrega a página.');
} else if (!BABYLON.Engine.isSupported()) {
  fail('Este browser não suporta 3D (WebGL). Atualiza o Chrome.');
} else {
  start();
}
