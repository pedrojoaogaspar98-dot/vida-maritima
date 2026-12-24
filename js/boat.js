// Lancha de pesca: modelo 3D, condução, consumo e flutuação.

const KNOTS_PER_MS = 1.943844;
const MAX_SPEED = 11.3;        // m/s, cerca de 22 nós
const MAX_REVERSE = 2.6;       // m/s, cerca de 5 nós
const RESERVE_POWER = 0.2;     // força do motor quando o depósito está vazio
const DRAG = 0.17;             // 1/s
const BRAKE_DRAG = 0.55;       // 1/s, extra ao travar
const TURN_RATE = 0.6;         // rad/s
const FUEL_CAPACITY = 200;     // litros
const FUEL_IDLE = 0.002;       // L/s
const FUEL_FULL = 0.1;         // L/s (acelerado face à realidade, para se notar)
const HALF_LENGTH = 3.6;       // pontos de apoio na água
const HALF_BEAM = 1.3;
const COLLISION_RADIUS = 1.5;
const COLLISION_OFFSETS = [3.4, 0, -3.0]; // círculos ao longo do casco

const smooth = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

// Secções do casco, da popa à proa: z, meia-largura, altura da borda, quina e quilha.
const STATIONS = [
  { z: -4.4, beam: 1.40, rail: 1.05, chine: -0.05, chineBeam: 1.20, keel: -0.55 },
  { z: -2.0, beam: 1.55, rail: 1.05, chine: -0.05, chineBeam: 1.32, keel: -0.65 },
  { z: 0.5, beam: 1.55, rail: 1.10, chine: 0.00, chineBeam: 1.28, keel: -0.65 },
  { z: 2.6, beam: 1.25, rail: 1.28, chine: 0.12, chineBeam: 0.90, keel: -0.55 },
  { z: 4.0, beam: 0.70, rail: 1.48, chine: 0.35, chineBeam: 0.40, keel: -0.25 },
  { z: 4.9, beam: 0.06, rail: 1.65, chine: 0.80, chineBeam: 0.04, keel: 0.60 },
];
const DECK_Y = 0.6;

function buildModel(scene) {
  const root = new BABYLON.TransformNode('boat', scene);
  const v = (x, y, z) => new BABYLON.Vector3(x, y, z);

  const material = (name, hex, gloss = 0.08) => {
    const m = new BABYLON.StandardMaterial(`boat-${name}`, scene);
    m.diffuseColor = BABYLON.Color3.FromHexString(hex);
    m.specularColor = new BABYLON.Color3(gloss, gloss, gloss);
    return m;
  };
  const mats = {
    hull: material('hull', '#1f5f94', 0.2),
    bottom: material('bottom', '#8c2f26'),
    white: material('white', '#e8e6de', 0.15),
    deck: material('deck', '#a58a63'),
    glass: material('glass', '#16272f', 0.6),
    metal: material('metal', '#8d9499', 0.3),
    dark: material('dark', '#26292b'),
    orange: material('orange', '#e0662a'),
  };

  const add = (mesh, mat) => {
    mesh.material = mat;
    mesh.parent = root;
    mesh.isPickable = false;
    return mesh;
  };
  const surface = (name, paths, mat) => {
    const mesh = BABYLON.MeshBuilder.CreateRibbon(name, {
      pathArray: paths, sideOrientation: BABYLON.Mesh.DOUBLESIDE,
    }, scene);
    mesh.convertToFlatShadedMesh();
    return add(mesh, mat);
  };
  const box = (name, mat, [w, h, d], [x, y, z], rotX = 0) => {
    const mesh = add(BABYLON.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rotX;
    return mesh;
  };
  const cylinder = (name, mat, diameter, height, [x, y, z]) => {
    const mesh = add(BABYLON.MeshBuilder.CreateCylinder(name, { diameter, height, tessellation: 10 }, scene), mat);
    mesh.position.set(x, y, z);
    return mesh;
  };

  // Casco: costados, fundo, painel de popa e convés.
  for (const s of [-1, 1]) {
    surface('side', [
      STATIONS.map((p) => v(s * p.beam, p.rail, p.z)),
      STATIONS.map((p) => v(s * p.chineBeam, p.chine, p.z)),
    ], mats.hull);
    surface('bottom', [
      STATIONS.map((p) => v(s * p.chineBeam, p.chine, p.z)),
      STATIONS.map((p) => v(0, p.keel, p.z)),
    ], mats.bottom);
    add(BABYLON.MeshBuilder.CreateTube('rail', {
      path: STATIONS.map((p) => v(s * p.beam, p.rail, p.z)), radius: 0.07, tessellation: 6,
    }, scene), mats.white);
  }
  const stern = STATIONS[0];
  surface('transom', [
    [v(-stern.beam, stern.rail, stern.z), v(stern.beam, stern.rail, stern.z)],
    [v(-stern.chineBeam, stern.chine, stern.z), v(stern.chineBeam, stern.chine, stern.z)],
    [v(0, stern.keel, stern.z), v(0, stern.keel, stern.z)],
  ], mats.hull);
  const deckEdge = STATIONS.slice(0, 5).map((p) => {
    const t = Math.min(1, (DECK_Y - p.chine) / (p.rail - p.chine));
    return { x: p.chineBeam + (p.beam - p.chineBeam) * t, z: p.z };
  });
  deckEdge.push({ x: 0, z: 4.5 });
  surface('deck', [
    deckEdge.map((p) => v(-p.x, DECK_Y, p.z)),
    deckEdge.map((p) => v(p.x, DECK_Y, p.z)),
  ], mats.deck);

  // Cabine com janelas.
  box('cabin', mats.white, [1.9, 1.75, 2.0], [0, 1.45, 1.2]);
  box('roof', mats.hull, [2.2, 0.12, 2.5], [0, 2.38, 1.2]);
  box('window-front', mats.glass, [1.6, 0.6, 0.04], [0, 1.88, 2.21]);
  box('window-side', mats.glass, [1.94, 0.55, 1.4], [0, 1.88, 1.25]);
  box('door', mats.dark, [0.65, 1.45, 0.04], [0.4, 1.33, 0.19]);
  box('window-back', mats.glass, [0.55, 0.5, 0.04], [-0.5, 1.88, 0.19]);

  // Mastro com verga, radar e luz.
  cylinder('mast', mats.metal, 0.1, 2.6, [0, 3.7, 0.6]);
  box('yard', mats.metal, [1.2, 0.06, 0.06], [0, 4.4, 0.6]);
  box('radar', mats.white, [0.8, 0.12, 0.16], [0, 3.6, 0.85]);
  cylinder('light', mats.orange, 0.16, 0.18, [0, 5.05, 0.6]);

  // Motor fora de borda, caixa do convés, boias e cabeço de amarração.
  box('engine', mats.dark, [0.6, 0.75, 0.6], [0, 1.25, -4.75]);
  box('engine-leg', mats.metal, [0.2, 1.4, 0.3], [0, 0.3, -4.75]);
  box('locker', mats.white, [1.1, 0.5, 0.7], [0, DECK_Y + 0.25, -3.6]);
  cylinder('bollard', mats.metal, 0.16, 0.45, [0, DECK_Y + 0.22, 3.4]);
  for (const s of [-1, 1]) {
    const ring = add(BABYLON.MeshBuilder.CreateTorus('lifebuoy', {
      diameter: 0.55, thickness: 0.13, tessellation: 16,
    }, scene), mats.orange);
    ring.rotation.z = Math.PI / 2;
    ring.position.set(s * 1.0, 1.2, 0.55);
  }
  return root;
}

export function createBoat(scene, { position, heading }) {
  const root = buildModel(scene);
  root.position.copyFrom(position);

  let rudder = 0;
  let pitch = 0;
  let roll = 0;
  let power = 0;

  const boat = {
    root,
    position: root.position,
    heading,
    speed: 0, // m/s, negativo em marcha atrás
    impactSpeed: 0, // m/s contra a parede neste fotograma, só para efeitos
    fuel: FUEL_CAPACITY,
    fuelCapacity: FUEL_CAPACITY,
    get knots() { return Math.abs(boat.speed) * KNOTS_PER_MS; },

    update(dt, input, ocean, colliders) {
      drive(dt, input);
      collide(colliders);
      float(dt, ocean);
    },
  };

  function drive(dt, { throttle, steer }) {
    const engine = boat.fuel > 0 ? 1 : RESERVE_POWER;
    const targetPower = throttle * engine * (throttle < 0 ? MAX_REVERSE / MAX_SPEED : 1);
    power = smooth(power, targetPower, 3, dt);
    rudder = smooth(rudder, steer, 4, dt);

    const braking = throttle * boat.speed < 0;
    const drag = DRAG + (braking ? BRAKE_DRAG : 0);
    boat.speed = smooth(boat.speed, (power * MAX_SPEED * DRAG) / drag, drag, dt);
    if (throttle === 0 && Math.abs(boat.speed) < 0.03) boat.speed = 0;

    // O leme precisa de água a passar; o hélice ajuda a baixa velocidade.
    const flow = Math.max(-1, Math.min(1, boat.speed / 4 + power * 0.35));
    const highSpeed = 1 - 0.35 * Math.min(1, Math.abs(boat.speed) / MAX_SPEED);
    boat.heading += rudder * flow * highSpeed * TURN_RATE * dt;

    boat.position.x += Math.sin(boat.heading) * boat.speed * dt;
    boat.position.z += Math.cos(boat.heading) * boat.speed * dt;

    const burn = throttle === 0 ? FUEL_IDLE : FUEL_IDLE + FUEL_FULL * Math.abs(targetPower);
    boat.fuel = Math.max(0, boat.fuel - burn * dt);
  }

  /** Afasta o casco (três círculos) dos retângulos sólidos do porto. */
  function collide(colliders) {
    boat.impactSpeed = 0;
    const sin = Math.sin(boat.heading);
    const cos = Math.cos(boat.heading);
    for (const offset of COLLISION_OFFSETS) {
      for (const c of colliders) {
        const x = boat.position.x + sin * offset;
        const z = boat.position.z + cos * offset;
        const dx = x - Math.max(c.minX, Math.min(c.maxX, x));
        const dz = z - Math.max(c.minZ, Math.min(c.maxZ, z));
        const distance = Math.hypot(dx, dz);
        if (distance === 0 || distance >= COLLISION_RADIUS) continue;
        const nx = dx / distance;
        const nz = dz / distance;
        boat.position.x += nx * (COLLISION_RADIUS - distance);
        boat.position.z += nz * (COLLISION_RADIUS - distance);
        // Perde só a parte da velocidade que ia contra a parede.
        const into = (sin * nx + cos * nz) * Math.sign(boat.speed);
        if (into < 0) {
          boat.impactSpeed = Math.max(boat.impactSpeed, -into * Math.abs(boat.speed));
          boat.speed *= 1 - into * into;
        }
      }
    }
  }

  function float(dt, ocean) {
    const { x, z } = boat.position;
    const sin = Math.sin(boat.heading);
    const cos = Math.cos(boat.heading);
    const bow = ocean.heightAt(x + sin * HALF_LENGTH, z + cos * HALF_LENGTH);
    const aft = ocean.heightAt(x - sin * HALF_LENGTH, z - cos * HALF_LENGTH);
    const right = ocean.heightAt(x + cos * HALF_BEAM, z - sin * HALF_BEAM);
    const left = ocean.heightAt(x - cos * HALF_BEAM, z + sin * HALF_BEAM);

    const planing = Math.max(0, boat.speed) / MAX_SPEED;
    const bowRise = 0.05 * planing + 0.05 * Math.max(0, power - planing);
    const targetPitch = -Math.atan2(bow - aft, 2 * HALF_LENGTH) - bowRise;
    const targetRoll = Math.atan2(right - left, 2 * HALF_BEAM) * 1.3 - rudder * planing * 0.16;

    pitch = smooth(pitch, targetPitch, 5, dt);
    roll = smooth(roll, targetRoll, 4, dt);
    boat.position.y = smooth(boat.position.y, (bow + aft + right + left) / 4 + 0.12 * planing, 8, dt);
    root.rotation.set(pitch, boat.heading, roll);
  }

  return boat;
}
