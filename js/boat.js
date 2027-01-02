// Barco: condução, consumo, flutuação e colisões. O modelo 3D está em arte.js.
import { settleTo } from './weight.js';
import { FLOAT_Y, createArte } from './arte.js';
import { createBilge } from './bilge.js';
import { litresPerSecond } from './fuel.js';
import { createHelm } from './helm.js';
import { restOnWaves } from './ocean.js';
import { CAN } from './tanks.js';
import { createWinch } from './winch.js';

const KNOTS_PER_MS = 1.943844;
const MAX_SPEED = 11.3;        // m/s, cerca de 22 nós
const MAX_REVERSE = 2.6;       // m/s, cerca de 5 nós
const DRAG = 0.17;             // 1/s
const BRAKE_DRAG = 0.55;       // 1/s, extra ao travar
const PICKUP = 8;              // 1/s: a força do motor segue logo o botão
const PIVOT_CURVE = 3;         // m/s: com a rede a sair e a arte quase parada, o contramestre dá um toque de hélice para o lado das setas
const FUEL_CAPACITY = 360;     // litros: os 6 bidões de 60 que vão na arte (com os de 80, mais: ver tanks.js)
const HALF_LENGTH = 3.6;       // pontos de apoio na água
const HALF_BEAM = 1.3;
const HULL = { half: 4.45, beam: 1.36 }; // m: meio comprimento e meia largura, contra outros barcos
const COLLISION_RADIUS = 1.5;
const COLLISION_OFFSETS = [2.7, -0.2, -3.1]; // círculos ao longo do casco

const smooth = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

export function createBoat(scene, { position, heading }, sun, motor) {
  const model = createArte(scene, sun, motor);
  const { root } = model;
  root.position.copyFrom(position);

  let rudder = 0;
  let pitch = 0;
  let roll = 0;
  let power = 0;
  let pointing = 0;
  const sunk = { at: 0, v: 0 };   // m que o peso a afunda
  const nosed = { at: 0, v: 0 };  // rad que o peixe na proa a mergulha
  let listing = 0; // rad para bombordo, pelo peso de cada lado
  const helm = createHelm(MAX_SPEED);
  const shove = { x: 0, z: 0 };    // m/s que outro casco lhe deu, para o lado
  const jolt = { roll: 0, v: 0, pitch: 0, w: 0 }; // o balanço de uma pancada

  const boat = {
    root,
    gear: model.gear,
    deckhands: model.deckhands,
    bare: model.bare,
    people: model.people,
    stock: model.stock,
    plug: model.plug,
    bilge: createBilge(scene, root), // água que se vê a bordo, de 0 a 1
    position: root.position,
    heading,
    speed: 0, // m/s, negativo em marcha atrás
    impactSpeed: 0, // m/s contra a parede neste fotograma, só para efeitos
    order: null, // para onde o mestre manda virar, de -1 a 1; null: segue o leme (só aparência)
    grow: 1, // vezes que cresce na vista de cima (só aparência)
    tail: 0, // m que as cubas a reboque dela ocupam para trás da popa, como se veem (ver tow.js)
    heel: 0, // rad que o peso a bombordo a faz adernar
    weight: { sink: 0, list: 0, trim: 0, pace: 1, turn: 1, burn: 1 }, // o que leva a bordo: ver weight.js
    water: 0, // litros de água embarcada: ver tilt.js
    chief: null, // o gesto do mestre, de pé (ver master.js); null: sentado no banco
    aim: null, // rad da proa para onde o mestre aponta a lanterna; null: apagada (ver torch.js)
    torchAt: () => model.masterHand,
    hands: null, // o que os camaradas estão a fazer, se não for o que se vê logo (ver deckhands.js)
    handsBusy: false, // a alagem é que manda nos camaradas
    response: 1, // rapidez do motor e das curvas a bombordo: com dois homens, mais (ver roster.js)
    winch: createWinch(), // o motor do guincho
    winchOn: false, // o guincho está a puxar (só aparência)
    night: false, // está escuro: o pilo-pilo do mastro pisca
    motorOff: false, // o motor da arte está desligado: do cerco fechado até a rede estar arrumada
    thirst: 1, // combustível que gasta, comparado com o normal (ver upgrades.js e engine.js)
    force: 1, // parte do andamento que o motor ainda dá (ver engine.js)
    fuel: FUEL_CAPACITY,
    burnt: 0, // L gastos neste fotograma
    holding: 0, // L/s a mais, só a segurar a arte numa noite de correnteza
    fuelCapacity: FUEL_CAPACITY,
    cans: 0, // bidões de reserva que vão a bordo
    reserve: 0, // os que ainda estão cheios
    onReserve: null, // (cheios que ficam): abriu-se um
    /** Força do motor, de 0 a 1. */
    get power() { return Math.abs(power); },
    get knots() { return Math.abs(boat.speed) * KNOTS_PER_MS; },

    /** Os bidões que vão a bordo (ver tanks.js). */
    fitOut({ capacity, cans }) {
      boat.fuelCapacity = capacity;
      boat.cans = cans;
      model.fitOut(capacity > FUEL_CAPACITY, cans);
    },
    /** Enche tudo. */
    fill() {
      boat.fuel = boat.fuelCapacity;
      boat.reserve = boat.cans;
    },

    update(dt, input, ocean, colliders) {
      if (boat.fuel <= 0 && boat.reserve > 0) { // acabaram os grandes: deita-se um de reserva
        boat.reserve -= 1;
        boat.fuel = CAN;
        boat.onReserve?.(boat.reserve);
      }
      boat.winch.update(dt);
      drive(dt, input);
      boat.position.x += shove.x * dt;
      boat.position.z += shove.z * dt;
      shove.x *= Math.exp(-1.1 * dt);
      shove.z *= Math.exp(-1.1 * dt);
      collide(colliders);
      float(dt, ocean);
      pointing = smooth(pointing, boat.order ?? rudder, 4, dt);
      // Sem ordem da alagem, os camaradas ajudam no que estiver a ser preparado ou no guincho.
      if (!boat.handsBusy) boat.deckhands.work(boat.hands ?? boat.gear.busy ?? (boat.winchOn ? 'purse' : boat.gear.paid > 0 && boat.gear.paid < 1 ? 'set' : 'rest'));
      model.animate(dt, { rudder, power, order: pointing, winchOn: boat.winchOn, winch: boat.winch.state, roped: boat.winch.roped, night: boat.night, chief: boat.chief === 'set' && boat.aim !== null ? 'light' : boat.chief, aim: boat.aim });
    },
  };

  /** O casco dela, para as batidas (ver bump.js). fixed: presa à rede, não sai do sítio. */
  boat.hull = (fixed = false) => {
    const [sin, cos] = [Math.sin(boat.heading), Math.cos(boat.heading)];
    return {
      craft: boat, kind: 'arte', mine: true, x: boat.position.x, z: boat.position.z, heading: boat.heading, half: HULL.half * boat.grow, beam: HULL.beam * boat.grow, mass: 4, fixed,
      vx: sin * boat.speed + shove.x, vz: cos * boat.speed + shove.z, spin: helm.spin,
      move(dx, dz) {
        boat.position.x += dx;
        boat.position.z += dz;
      },
      /** O que a pancada lhe muda: m/s e rad/s. */
      kick(vx, vz, spin) {
        const ahead = vx * sin + vz * cos;
        boat.speed += ahead;
        shove.x += vx - sin * ahead;
        shove.z += vz - cos * ahead;
        helm.spin = Math.max(-0.9, Math.min(0.9, helm.spin + spin));
        jolt.v += Math.max(-1.1, Math.min(1.1, 0.3 * (vx * cos - vz * sin)));
        jolt.w += Math.max(-0.5, Math.min(0.5, -0.1 * ahead));
      },
    };
  };

  /** Gasta combustível fora da condução. Devolve os litros. */
  boat.spend = (litres) => {
    const spent = Math.min(boat.fuel, litres * boat.thirst);
    boat.fuel -= spent;
    return spent;
  };

  /** curve: curva pedida em 1/m (negativa para bombordo), em vez do leme. limit: parte da força do motor. burden: quantas vezes mais gasta, com peso a reboque; 0 em viagem, que tem a sua conta (ver voyage.js). */
  function drive(dt, { throttle, steer, curve = null, limit = 1, burden = 1 }) {
    const toPort = (curve ?? steer) < 0 ? boat.response : 1; // o segundo homem ajuda nas curvas a bombordo
    const engine = boat.fuel > 0 && !boat.motorOff ? 1 : 0; // sem combustível, cala-se (ver adrift.js)
    const targetPower = throttle * engine * limit * (throttle < 0 ? MAX_REVERSE / MAX_SPEED : 1);
    const { weight } = boat;
    power = smooth(power, targetPower, PICKUP * boat.response * weight.turn, dt);
    rudder = smooth(rudder, curve === null ? steer : Math.max(-1, curve * 9), 4 * toPort, dt);

    const braking = throttle * boat.speed < 0;
    // Virar fechado e depressa trava-a; com a rede a sair não, que a volta é larga.
    const drag = DRAG + (braking ? BRAKE_DRAG : 0) + (curve === null ? helm.drag(boat.speed) : 0);
    boat.speed = smooth(boat.speed, (power * MAX_SPEED * boat.force * weight.pace * DRAG) / drag, drag * (throttle === 0 ? 1 : boat.response), dt);
    if (throttle === 0 && Math.abs(boat.speed) < 0.03) boat.speed = 0;

    // O leme só manda com água a passar (ver helm.js). Com a rede a sair, segue-se a curva pedida.
    if (curve === null) boat.heading += helm.steer(dt, { rudder, speed: boat.speed, power, engine: Boolean(engine), turn: weight.turn * (rudder < 0 ? toPort : 1) });
    else {
      const astern = boat.speed < -0.3 ? -1 : 1;
      const pull = curve && engine ? astern * Math.max(Math.abs(boat.speed), PIVOT_CURVE * (1 - Math.abs(boat.speed) / 1.5)) : boat.speed;
      boat.heading += helm.follow(dt, curve * pull, 2.5 * toPort);
    }

    const course = boat.heading - helm.slip; // na curva, a popa escorrega para fora
    boat.position.x += Math.sin(course) * boat.speed * dt;
    boat.position.z += Math.cos(course) * boat.speed * dt;

    const burn = engine * (litresPerSecond(targetPower, boat.speed / MAX_SPEED) + boat.holding);
    boat.burnt = Math.min(boat.fuel, burn * burden * weight.burn * boat.thirst * dt);
    boat.fuel -= boat.burnt;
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
    const rest = restOnWaves(ocean, boat.position, boat.heading, HALF_LENGTH, HALF_BEAM);
    const planing = Math.max(0, boat.speed) / MAX_SPEED;
    // Pesada, custa-lhe mais a levantar a proa.
    const bowRise = (0.05 * planing + 0.05 * Math.max(0, power - planing)) * boat.weight.burn;
    settleTo(sunk, boat.weight.sink, dt);
    settleTo(nosed, boat.weight.trim, dt);
    listing = smooth(listing, boat.weight.list, 0.8, dt);
    const targetPitch = rest.pitch - bowRise + nosed.at;
    const targetRoll = rest.roll + helm.lean(boat.speed) + boat.heel + listing;

    pitch = smooth(pitch, targetPitch, 5, dt);
    roll = smooth(roll, targetRoll, 4, dt);
    boat.position.y = smooth(boat.position.y, rest.level + (FLOAT_Y - sunk.at + 0.12 * planing) * boat.grow, 8, dt);
    root.scaling.setAll(boat.grow);
    for (const [at, v, rate] of [['roll', 'v', 2.6], ['pitch', 'w', 3.2]]) {
      jolt[v] -= (rate * rate * jolt[at] + 1.1 * jolt[v]) * dt;
      jolt[at] += jolt[v] * dt;
    }
    root.rotation.set(pitch + jolt.pitch, boat.heading, roll + jolt.roll);
  }

  return boat;
}
