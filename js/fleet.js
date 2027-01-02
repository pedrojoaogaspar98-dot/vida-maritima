// As outras rapas a viver: no fundeadouro, a sair e a voltar, a cruzar o mar, a procurar, paradas na luz e a cercar. Quem são e a que horas andam vem de rapas.js; os barcos, de craft.js; cabos, luzes e redes, de fleetgear.js.
// Cada dourado e cada arte tem motor e leme seus (escort.js) e as cubas vão a reboque, com o peso delas (towing.js). Desviam-se umas das outras e do jogador. Nada disto se diz no ecrã.
import { DOURADO_SIZE, SHAPES, CUBA_LIGHTS, createCraftYard } from './craft.js';
import { createEscort, stationOf } from './escort.js';
import { createBuoys, createCables, createGlows, createRivalNet, createWakes } from './fleetgear.js';
import { createGulls } from './gulls.js';
import { createLeaps } from './leaps.js';
import { restOnWaves } from './ocean.js';
import { rapasOf, whereIs } from './rapas.js';
import { boilOf, createShimmer } from './shimmer.js';
import { rock, towStep } from './towing.js';

// ===== VALORES PARA AFINAR =====
/** Andamentos, em m/s: cruza: em viagem; procura: à procura de peixe; cerca: a dar a volta; rema: uma cuba à ginga; encosta: a chegar-se para receber o peixe. */
export const PRESSA = { cruza: 3.3, procura: 1.9, cerca: 3.6, rema: 1.9, encosta: 1.6 };
/** No pesqueiro. rapas: quantas, no máximo, à volta do jogador; perto e longe: m dele a que se põem quando ele chega, e novas: as que chegam depois; afasta: m entre duas rapas a pescar; solta: m a que se deixa de contar com elas. */
export const PESQUEIRO = { rapas: 4, perto: 190, longe: 470, novas: [380, 540], afasta: 235, solta: 820 };
/** Em viagem. cada: s entre duas que se cruzam com o jogador; juntas: quantas, no máximo; frente e lado: m a que aparecem; some: m a que desaparecem. */
export const CAMINHO = { cada: [14, 34], juntas: 3, frente: [230, 340], lado: [30, 75], some: 380 };
/** O lanço delas: raio do cerco, s a alar e a passar o peixe, e s à procura ou à espera na luz. */
export const LANCO = { raio: 42, alar: 75, passar: 40, procura: [45, 130], luz: [110, 320] };
/** No fundeadouro. longe: m a que fica para trás quem lá está; some: s que leva a perder-se de vista; juntas: quantas saem ou entram ao mesmo tempo; anda e ate: horas do jogo que passam por segundo com o relógio parado, e até quantas. */
export const PORTO = { longe: 230, some: 7, juntas: 2, anda: 0.008, ate: 1 };
/** m da câmara: a partir dos quais não se desenha o barco, a gente e o tampo da água. */
const SEEN = { body: 950, crew: 135, lid: 260, rope: 150, waves: 320 };
// ===============================

const MASS = { arte: 4, dourado: 2.4, cuba: 0.9 }; // t, no tamanho do meio
const VULTO = 0.68; // parte da luz que de noite falta às que estão longe
const TWO_PI = 2 * Math.PI;
const WEST = -Math.PI / 2;
const GAP = 3.1;   // m de cabo da popa à proa da primeira cuba
const LINK = 2.65; // e dela à segunda
const PORT = ['moored', 'leaving', 'arriving'];
const FISHING = ['search', 'light', 'set', 'haul', 'load'];

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const mix = (a, b, k) => a + (b - a) * k;
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const pick = ([from, to]) => from + (to - from) * Math.random();
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const seenFrom = ({ x, z, heading }, side, ahead) => {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return { x: x + side * cos + ahead * sin, z: z - side * sin + ahead * cos };
};
/** Um ponto da volta do cerco, dada por bombordo: a é o rumo que lá se leva. */
const onRing = ({ x, z }, radius, a) => ({ x: x + radius * Math.cos(a), z: z - radius * Math.sin(a) });

/**
 * seed(): de 0 a 1, um por praia. seabedAt: fundura. own(): os cascos do jogador, como em bump.js. shoals(): onde há peixe do jogador. ringOf(): o cerco dele, { x, z, radius }, ou null. take(x, z): uma rapa chegou primeiro ao cardume que se vê no mar: fica com ele.
 */
export function createFleet({ scene, ocean, boat, seed, seabedAt, own, shoals, ringOf, take }) {
  const yard = createCraftYard(scene);
  const [cables, glows, buoys] = [createCables(scene, 26), createGlows(scene), createBuoys(scene, ocean)];
  const wakes = createWakes(scene, ocean);
  const nets = [createRivalNet(scene, ocean), createRivalNet(scene, ocean)];
  const shimmer = createShimmer(scene, ocean);
  const leaps = createLeaps(scene, ocean, { count: 6, rest: 5 });
  const [flock] = createGulls(scene, [7]);
  const bulbs = CUBA_LIGHTS();
  let place = null;      // a semente da praia que se vê
  let units = [];
  let time = 0;
  let swell = 1;         // vezes que os barcos se veem maiores: as do jogador
  let open = false;      // vê-se o fundeadouro: a arte está na boia ou está-se em terra
  let hours = null;      // a hora delas, desde a meia-noite do dia da faina
  let today = null;
  let clockWas = null;
  let next = 8;          // s até se cruzar outra
  let arrive = 0;        // s até chegar outra ao pesqueiro
  let leg = '';
  let was = { x: boat.position.x, z: boat.position.z };
  let fresh = true;      // a praia acabou de se ver: tudo vai logo para o lugar
  let eye = null;
  let dark = false;
  let bodies = [];
  let far = false;       // vê-se a praia, e o que anda no mar está longe

  function craftOf(unit, kind, index = 0) {
    const shape = SHAPES[kind];
    const size = unit.rapa.size * (kind === 'dourado' ? DOURADO_SIZE : 1);
    const craft = {
      unit, kind, index, shape, size, small: kind === 'cuba', x: 0, z: 0, heading: WEST, speed: 0, rudder: 0, vx: 0, vz: 0, spin: 0,
      state: 'berth', ease: 1, from: null, push: { x: 0, z: 0 }, off: { x: 0, z: 0 }, swing: 0, roll: { at: 0, v: 0 }, pitch: { at: 0, v: 0 }, y: 0,
      model: null, hitch: null, tug: null, fish: 0, lit: false, berth: null, last: null, phase: 2.1 * index + 1.7 * unit.rapa.id + size,
    };
    craft.captain = createEscort(craft);
    return craft;
  }

  function populate() {
    for (const { crafts } of units) for (const { model } of crafts) model?.root.dispose();
    yard.clear();
    units = rapasOf(seed()).map((rapa) => {
      const unit = { rapa, phase: 'gone', time: 0, fish: null, path: [], age: 0, crewed: false, port: false, sink: 0 };
      unit.arte = craftOf(unit, 'arte');
      unit.dourado = rapa.dourado ? craftOf(unit, 'dourado') : null;
      unit.cubas = rapa.cubas.map((_, i) => craftOf(unit, 'cuba', i));
      unit.crafts = [unit.arte, unit.dourado, ...unit.cubas].filter(Boolean);
      unit.arte.berth = rapa.berths.arte;
      if (unit.dourado) unit.dourado.berth = rapa.berths.dourado;
      unit.cubas.forEach((cuba, i) => { cuba.berth = rapa.berths.cubas[i]; });
      return unit;
    });
    place = seed();
    fresh = true;
  }

  const sizeOf = (craft) => craft.size * swell;
  const halfOf = (craft) => craft.shape.half * sizeOf(craft);
  const beamOf = (craft) => craft.shape.beam * sizeOf(craft);
  /** Quem leva as cubas: o dourado, se a rapa o tem. */
  const leadOf = ({ dourado, arte }) => dourado ?? arte;
  const toPlayer = (spot) => apart(spot, boat.position);

  // ---------- NO LUGAR DELAS ----------
  /** Amarrada à boia ou fundeada: ronda devagar, com a proa à vaga; sem âncora, encostada ao dourado ou à arte. */
  function berthPose(craft) {
    const { unit, berth, phase } = craft;
    if (!berth) {
      const host = leadOf(unit);
      const side = -(beamOf(host) + beamOf(craft) + 0.22 + 0.1 * Math.sin(time * 0.9 + phase));
      const mates = unit.cubas.filter((other) => !other.berth).indexOf(craft); // a segunda fica por fora da primeira
      return { ...seenFrom(host, side - mates * (2 * beamOf(craft) + 0.15), -1.9 * sizeOf(host)), heading: host.heading + 0.03 * Math.sin(time * 0.7 + phase) };
    }
    const heading = WEST + 0.2 * Math.sin(time * 0.1 + phase) + 0.06 * Math.sin(time * 0.37 + 2 * phase);
    const scope = (craft.small ? 3.6 : 8) * craft.size;
    return { x: berth.x - scope - Math.sin(heading) * scope, z: berth.z - Math.cos(heading) * scope, heading };
  }
  /** O ponto da boia ou da âncora. */
  const holdOf = ({ berth, small, size }) => ({ x: berth.x - (small ? 3.6 : 8) * size, z: berth.z });

  function rest(craft, dt) {
    const pose = berthPose(craft);
    craft.ease = Math.min(1, craft.ease + dt / 9);
    const k = craft.ease * craft.ease * (3 - 2 * craft.ease);
    // O que uma pancada a desviou volta devagar: é o cabo que a traz.
    for (const axis of ['x', 'z']) {
      craft.off[axis] += craft.push[axis] * dt;
      craft.push[axis] -= (craft.push[axis] * 0.9 + craft.off[axis] * 0.35) * dt;
    }
    craft.swing += (craft.spin - 0.25 * craft.swing) * dt;
    craft.spin *= Math.exp(-1.2 * dt);
    if (craft.from && k < 1) {
      craft.x = mix(craft.from.x, pose.x, k);
      craft.z = mix(craft.from.z, pose.z, k);
      craft.heading = craft.from.heading + wrap(pose.heading - craft.from.heading) * k;
    } else Object.assign(craft, { x: pose.x + craft.off.x, z: pose.z + craft.off.z, heading: pose.heading + craft.swing });
    craft.speed = 0;
  }
  function moor(craft, slowly) {
    Object.assign(craft, { state: 'berth', ease: slowly ? 0 : 1, from: slowly ? { x: craft.x, z: craft.z, heading: craft.heading } : null, off: { x: 0, z: 0 }, push: { x: 0, z: 0 }, swing: 0, spin: 0, hitch: null, lit: false });
    if (!slowly) rest(craft, 0);
  }
  function moorAll(unit) {
    enter(unit, 'moored');
    for (const craft of [unit.arte, unit.dourado, ...unit.cubas]) if (craft) moor(craft, false);
    unit.crewed = false;
    empty(unit);
  }
  function empty(unit) {
    unit.fish = null;
    unit.path = [];
    unit.arte.model?.stow(1);
    for (const craft of unit.crafts) {
      craft.fish = 0;
      craft.model?.fill?.(0);
    }
  }
  function enter(unit, phase) { Object.assign(unit, { phase, time: 0, step: 0 }); }
  function vanish(unit) {
    enter(unit, 'gone');
    empty(unit);
  }

  // ---------- A ANDAR ----------
  /** Os cascos de que esta tem de se desviar, e os cercos. */
  function shunFor(craft, room = 3) {
    const list = [];
    for (const body of bodies) {
      if (body.unit === craft.unit || Math.abs(body.x - craft.x) > 90 || Math.abs(body.z - craft.z) > 90) continue;
      list.push({ x: body.x, z: body.z, heading: body.heading, half: body.half, vx: body.vx, vz: body.vz, room: body.beam + beamOf(craft) + room * Math.sqrt(swell) });
    }
    for (const ring of rings()) if (ring.unit !== craft.unit) list.push({ x: ring.x, z: ring.z, heading: 0, half: 0, room: ring.radius + beamOf(craft) + 7 });
    return list;
  }
  const rings = () => [ringOf(), ...units.filter(({ phase, step }) => (phase === 'set' && step > 0) || phase === 'haul').map((unit) => ({ unit, x: unit.fish.x, z: unit.fish.z, radius: unit.radius }))].filter(Boolean);

  function shoved(craft, dt) {
    craft.x += craft.push.x * dt;
    craft.z += craft.push.z * dt;
    const calm = Math.exp(-1.1 * dt);
    craft.push.x *= calm;
    craft.push.z *= calm;
    craft.captain.helm.spin += craft.spin * (1 - calm);
    craft.spin *= calm;
  }
  const sail = (craft, dt, goal, pace, near = 14) => {
    craft.captain.go(dt, { goal, pace, near, shun: shunFor(craft), half: halfOf(craft), answer: craft.small ? 1 : 1.1 });
    shoved(craft, dt);
  };
  /** O dourado a acompanhar a arte dele, ou à espera num sítio. */
  const escort = ({ arte, dourado }, dt, spot = null) => {
    if (!dourado) return;
    dourado.captain.keep(dt, { arte: { x: arte.x, z: arte.z, heading: arte.heading, speed: arte.speed }, spot, shun: shunFor(dourado), swell: sizeOf(arte) });
    shoved(dourado, dt);
  };
  /** Uma cuba à ginga. Devolve true quando lá está. */
  function row(craft, goal, dt) {
    let [dx, dz] = [goal.x - craft.x, goal.z - craft.z];
    const far = Math.hypot(dx, dz);
    const pace = PRESSA.rema * Math.sqrt(swell);
    let blocked = 1;
    for (const body of bodies) {
      if (body.craft === craft || far < 4 * swell) continue;
      const [ox, oz] = [craft.x - body.x, craft.z - body.z];
      const gap = Math.hypot(ox, oz) - body.half - halfOf(craft);
      if (gap > 2.5 || ox * dx + oz * dz > 0) continue;
      const near = clamp((2.5 - gap) / 4, 0, 1);
      const side = Math.sign(ox * dz - oz * dx) || 1; // contorna pelo lado onde já está
      dx += side * (dz / 1) * near * 2.2;
      dz -= side * ((goal.x - craft.x) / 1) * near * 2.2;
      blocked = 0.75;
    }
    const turn = wrap(Math.atan2(dx, dz) - craft.heading);
    if (far > 1) craft.heading += clamp(turn, -0.8 * dt, 0.8 * dt);
    craft.speed = pace * blocked * Math.max(0.12, Math.cos(turn)) * Math.min(1, far / 3);
    craft.x += Math.sin(craft.heading) * craft.speed * dt;
    craft.z += Math.cos(craft.heading) * craft.speed * dt;
    shoved(craft, dt);
    return far < 2.2 * Math.sqrt(swell);
  }
  /** Chega-se devagar a um lugar certo, ao lado de outro casco. */
  function dock(craft, pose, dt) {
    const [dx, dz] = [pose.x - craft.x, pose.z - craft.z];
    const far = Math.hypot(dx, dz);
    const step = Math.min(far, PRESSA.encosta * swell * dt * clamp(0.3 + far / 8, 0.3, 1.6));
    if (far > 0) {
      craft.x += (dx / far) * step;
      craft.z += (dz / far) * step;
    }
    craft.heading += clamp(wrap(pose.heading - craft.heading), -0.7 * dt, 0.7 * dt);
    craft.speed = 0;
    return far < 0.6;
  }

  // ---------- A REBOQUE ----------
  const ropeOf = (gap) => gap * mix(1, swell, 0.5);
  const hitchOf = (craft) => {
    const leader = craft.leader;
    return seenFrom(leader, leader.shape.stern[0] * sizeOf(leader), leader.shape.stern[2] * sizeOf(leader));
  };
  function tie(craft) {
    const { unit } = craft;
    const ahead = unit.cubas.slice(0, craft.index).filter(({ state }) => state === 'tow');
    Object.assign(craft, { state: 'tow', leader: ahead.at(-1) ?? leadOf(unit), hitch: null, tug: null, spin: 0, lit: false });
    craft.vx = Math.sin(craft.leader.heading) * craft.leader.speed;
    craft.vz = Math.cos(craft.leader.heading) * craft.leader.speed;
  }
  function tow(craft, dt) {
    if (dt <= 0) return;
    const { leader } = craft;
    const size = sizeOf(craft);
    const hitch = hitchOf(craft);
    const from = craft.hitch ?? { x: hitch.x - craft.vx * dt, z: hitch.z - craft.vz * dt };
    craft.vx += craft.push.x;
    craft.vz += craft.push.z;
    craft.push.x = craft.push.z = 0;
    const last = craft.unit.cubas.find((other) => other.leader === craft && other.state === 'tow');
    craft.tug = towStep(craft, {
      hitch: { ...hitch, fromX: from.x, fromZ: from.z },
      hull: { x: leader.x, z: leader.z, heading: leader.heading, half: halfOf(leader) * 0.8, beam: beamOf(leader), stern: -leader.shape.stern[2] * sizeOf(leader) },
      length: ropeOf(leader.small ? LINK : GAP), ahead: craft.shape.bow[2] * size, half: halfOf(craft), beam: beamOf(craft), fish: craft.fish,
      behind: last?.tug ? { ...last.tug, side: craft.shape.stern[0] * size, ahead: craft.shape.stern[2] * size } : null, time, seed: craft.phase,
    }, dt);
    craft.hitch = hitch;
    craft.speed = craft.vx * Math.sin(craft.heading) + craft.vz * Math.cos(craft.heading);
  }
  /** Todos em formação, já a andar para este rumo. */
  function formUp(unit, { x, z }, heading, speed) {
    const { arte, dourado, cubas } = unit;
    const still = { push: { x: 0, z: 0 }, off: { x: 0, z: 0 }, spin: 0, swing: 0 };
    Object.assign(arte, { x, z, heading, speed, state: 'sail', ...still });
    arte.captain.meet({ heading, speed: 0 });
    if (dourado) {
      Object.assign(dourado, { state: 'sail', ...still });
      dourado.captain.place({ x, z, heading, speed }, sizeOf(arte));
    }
    for (const cuba of cubas) {
      Object.assign(cuba, still);
      tie(cuba);
      const point = hitchOf(cuba);
      const back = ropeOf(cuba.leader.small ? LINK : GAP) + cuba.shape.bow[2] * sizeOf(cuba);
      Object.assign(cuba, { x: point.x - Math.sin(heading) * back, z: point.z - Math.cos(heading) * back, heading });
    }
    unit.crewed = true;
    unit.age = 0;
  }
  /** As que andam soltas voltam para trás de quem as leva. Devolve true com todas presas. */
  function gather({ cubas, ...unit }, dt) {
    let all = true;
    for (const cuba of cubas) {
      if (cuba.state === 'tow') continue;
      all = false;
      const before = cubas.slice(0, cuba.index).find(({ state }) => state !== 'tow');
      const leader = cubas.slice(0, cuba.index).filter(({ state }) => state === 'tow').at(-1) ?? leadOf(unit);
      const room = halfOf(leader) + halfOf(cuba) + ropeOf(GAP) * 0.6;
      const spot = seenFrom(leader, leader.small ? 0 : -0.9 * sizeOf(leader), -room - (before ? 2.6 * halfOf(cuba) : 0));
      cuba.state = 'row';
      // Nunca por cima de quem a leva: primeiro passa-lhe ao lado.
      const [side, along] = [(cuba.x - leader.x) * Math.cos(leader.heading) - (cuba.z - leader.z) * Math.sin(leader.heading), (cuba.x - leader.x) * Math.sin(leader.heading) + (cuba.z - leader.z) * Math.cos(leader.heading)];
      const wide = beamOf(leader) + beamOf(cuba) + 2.5;
      const goal = along > -room * 0.8 ? seenFrom(leader, (side < 0 ? -1 : 1) * Math.max(wide, Math.min(Math.abs(side), wide + 3)), -room * 0.95) : spot;
      if (row(cuba, goal, dt) && goal === spot && !before) tie(cuba);
    }
    return all;
  }

  // ---------- O QUE CADA RAPA ANDA A FAZER ----------
  function leaving(unit, dt) {
    const { arte, dourado, cubas } = unit;
    if (unit.step === 0) { // os homens a bordo e as cubas a prenderem-se
      unit.crewed = true;
      for (const cuba of cubas) if (cuba.state === 'berth') cuba.state = 'row';
      for (const craft of [arte, dourado]) if (craft) rest(craft, dt);
      for (const cuba of cubas) if (cuba.state === 'tow') tow(cuba, dt);
      if (!gather(unit, dt) && unit.time < 200) return;
      unit.step = 1;
      unit.out = { x: arte.x - 1200, z: arte.z + (Math.random() * 2 - 1) * 260 };
      for (const craft of [arte, dourado]) if (craft) Object.assign(craft, { state: 'sail', speed: 0 });
      arte.captain.meet({ heading: arte.heading });
      dourado?.captain.meet(arte);
    }
    sail(arte, dt, unit.out, PRESSA.cruza * unit.pace, 1);
    escort(unit, dt);
    for (const cuba of cubas) if (cuba.state === 'tow') tow(cuba, dt); else moor(cuba, false);
    if (toPlayer(arte) > CAMINHO.some && arte.x < arte.berth.x - 150) vanish(unit);
  }

  function arriving(unit, dt) {
    const { arte, dourado, cubas } = unit;
    for (const craft of [arte, dourado]) {
      if (!craft) continue;
      if (craft.state === 'berth') rest(craft, dt);
      else {
        const goal = berthPose(craft);
        sail(craft, dt, goal, PRESSA.cruza * unit.pace * (apart(craft, goal) < 60 ? 0.6 : 1), 24);
        if (apart(craft, goal) < 4.5 * swell || unit.time > 260) moor(craft, true);
      }
    }
    const lead = leadOf(unit);
    for (const cuba of cubas) {
      if (cuba.state === 'tow') {
        tow(cuba, dt);
        if (lead.state === 'berth' && lead.ease > 0.5) cuba.state = 'row';
      } else if (cuba.state === 'row') {
        const pose = berthPose(cuba);
        if (row(cuba, pose, dt) || unit.time > 420) moor(cuba, true);
      } else rest(cuba, dt);
    }
    if (unit.crafts.every(({ state, ease }) => state === 'berth' && ease === 1)) enter(unit, 'moored');
  }

  function passing(unit, dt) {
    const { arte, cubas } = unit;
    if (unit.step === 0) {
      if (!gather(unit, dt)) { // só quem estava a pescar tem de as apanhar
        sail(arte, dt, arte, 0);
        escort(unit, dt);
        for (const cuba of cubas) if (cuba.state === 'tow') tow(cuba, dt);
        return;
      }
      unit.step = 1;
    }
    const goal = { x: arte.x + Math.sin(unit.course) * 300, z: arte.z + Math.cos(unit.course) * 300 };
    sail(arte, dt, goal, PRESSA.cruza * unit.pace, 1);
    escort(unit, dt);
    for (const cuba of cubas) tow(cuba, dt);
    if (toPlayer(arte) > CAMINHO.some + (leg === 'sea' ? 90 : 0) && unit.time > 15) vanish(unit);
  }

  /** Um sítio de mar com fundo, longe do peixe do jogador e de quem já lá pesca. */
  function findSite(range) {
    for (let i = 0; i < 50; i += 1) {
      const [angle, far] = [Math.random() * TWO_PI, pick(range)];
      const spot = { x: boat.position.x + Math.sin(angle) * far, z: boat.position.z + Math.cos(angle) * far };
      if (seabedAt(spot.x, spot.z) < 12) continue;
      if (units.some(({ phase, site }) => FISHING.includes(phase) && apart(site, spot) < PESQUEIRO.afasta)) continue;
      if (shoals().some((fish) => apart(fish, spot) < 130)) continue;
      return spot;
    }
    return null;
  }
  function beginFishing(unit, site) {
    unit.site = site;
    const heading = Math.random() * TWO_PI;
    formUp(unit, seenFrom({ ...site, heading }, 62 * Math.sqrt(unit.rapa.size), 0), heading, 1);
    // Umas já lá estão há mais tempo do que outras.
    if (dark && unit.cubas.length) setLights(unit, true);
    else enter(unit, 'search');
    unit.wait = pick(unit.phase === 'light' ? LANCO.luz : LANCO.procura) * (0.25 + 0.75 * Math.random());
  }
  function setLights(unit, already) {
    enter(unit, 'light');
    unit.wait = pick(LANCO.luz);
    unit.fish = { x: unit.site.x, z: unit.site.z, boxes: 30 + 90 * Math.random(), radius: 15 };
    unit.cubas.forEach((cuba, i) => {
      cuba.post = i ? seenFrom({ ...unit.site, heading: unit.arte.heading + 2 }, 0, 92) : unit.site;
      cuba.state = already ? 'post' : 'row';
      cuba.leader = null;
      if (already) Object.assign(cuba, { ...cuba.post, heading: Math.random() * TWO_PI });
    });
    unit.park = { x: unit.arte.x, z: unit.arte.z };
  }

  function search(unit, dt) {
    const { arte, cubas } = unit;
    if (dark && cubas.length) return void setLights(unit, false);
    const all = gather(unit, dt);
    if (!unit.goal || unit.pause > 0) {
      unit.pause = (unit.pause ?? 0) - dt;
      sail(arte, dt, arte, 0); // parada a ler o mar
      if (!unit.goal || unit.pause <= 0) {
        unit.goal = seenFrom({ ...unit.site, heading: Math.random() * TWO_PI }, 0, 40 + 90 * Math.random());
        unit.pause = 0;
      }
    } else {
      sail(arte, dt, unit.goal, PRESSA.procura * (all ? 1 : 0.4), 10);
      if (apart(arte, unit.goal) < 12 * Math.sqrt(swell)) unit.pause = pick([5, 16]);
    }
    escort(unit, dt);
    for (const cuba of cubas) if (cuba.state === 'tow') tow(cuba, dt);
    if (unit.time < unit.wait || !all) return;
    // Viu a água a ferver. De dia, pode ser a mesma que o jogador ainda não alcançou.
    const spot = (!dark && take(arte)) || seenFrom(arte, -70, 30 * Math.random());
    if (seabedAt(spot.x, spot.z) < 12 || toPlayer(spot) < LANCO.raio + 60 || units.some((other) => other !== unit && other.fish && apart(other.fish, spot) < 130)) {
      unit.wait = unit.time + pick([10, 30]);
      return;
    }
    unit.fish = { radius: 15, boxes: 20 + 110 * Math.random(), ...spot };
    unit.site = { x: unit.fish.x, z: unit.fish.z };
    enter(unit, 'set');
  }

  function lights(unit, dt) {
    const { arte, cubas } = unit;
    cubas.forEach((cuba) => {
      if (cuba.state === 'row' && row(cuba, cuba.post, dt)) cuba.state = 'post';
      else if (cuba.state === 'post') hold(cuba, cuba.post, dt);
      cuba.lit = cuba.state === 'post' && dark;
    });
    sail(arte, dt, unit.park, 0.9, 20);
    escort(unit, dt);
    if (!dark) { // amanheceu: apagam e vão à procura
      unit.fish = null;
      enter(unit, 'search');
      unit.wait = pick(LANCO.procura);
    } else if (unit.time > unit.wait) {
      if (toPlayer(unit.fish) < LANCO.raio + 55) unit.wait = unit.time + 20; // o jogador anda ali: espera
      else enter(unit, 'set');
    }
  }
  /** Parada no lugar, ao sabor da vaga. */
  function hold(craft, spot, dt) {
    craft.x += (spot.x - craft.x) * Math.min(1, 0.3 * dt) + craft.push.x * dt;
    craft.z += (spot.z - craft.z) * Math.min(1, 0.3 * dt) + craft.push.z * dt;
    craft.heading += (craft.spin + 0.012 * Math.sin(time * 0.2 + craft.phase)) * dt;
    const calm = Math.exp(-0.9 * dt);
    craft.push.x *= calm;
    craft.push.z *= calm;
    craft.spin *= calm;
    craft.speed = 0;
  }

  /** A volta: por bombordo, com o peixe ao meio, como a rapa do jogador. */
  function set(unit, dt) {
    const { arte, dourado, cubas, fish } = unit;
    unit.radius = LANCO.raio * Math.sqrt(unit.rapa.size);
    if (unit.step === 0) {
      unit.a ??= Math.atan2(-(arte.z - fish.z), arte.x - fish.x);
      const start = onRing(fish, unit.radius, unit.a);
      sail(arte, dt, start, PRESSA.cerca, 9);
      escort(unit, dt);
      for (const cuba of cubas) if (cuba.state === 'tow') tow(cuba, dt); else if (cuba.state === 'post') hold(cuba, cuba.post, dt); else if (cuba.state === 'row') row(cuba, cuba.post ?? cuba, dt);
      if (apart(arte, start) > 9 * Math.sqrt(swell) && unit.time < 70) return;
      unit.step = 1;
      unit.laid = 0;
      unit.path = [start];
      unit.aside = onRing(fish, unit.radius + 26 + 8 * swell, unit.a + 0.1);
      unit.from = { x: arte.x, z: arte.z, k: 0 };
      if (!dourado) for (const cuba of cubas) if (cuba.state === 'tow') cuba.state = 'row'; // a arte não dá a volta com elas
    }
    const blocked = bodies.some((body) => body.unit !== unit && apart(body, seenFrom(arte, 0, 16 * swell)) < 12 * swell);
    const pace = blocked ? 0 : PRESSA.cerca;
    arte.speed += clamp(pace - arte.speed, -1.5 * dt, 0.8 * dt);
    unit.laid += (arte.speed * dt) / unit.radius;
    unit.from.k = Math.min(1, unit.from.k + dt / 6);
    const a = unit.a - unit.laid;
    const spot = onRing(fish, unit.radius, a);
    arte.x = mix(unit.from.x, spot.x, unit.from.k) + arte.push.x;
    arte.z = mix(unit.from.z, spot.z, unit.from.k) + arte.push.z;
    arte.push.x *= Math.exp(-dt);
    arte.push.z *= Math.exp(-dt);
    arte.heading += wrap(a - arte.heading) * (1 - Math.exp(-2.5 * dt));
    const stern = seenFrom(arte, -beamOf(arte), -0.8 * halfOf(arte));
    if (apart(stern, unit.path.at(-1)) > 2.5) unit.path.push(stern);
    arte.model?.stow(1 - clamp(unit.laid / TWO_PI, 0, 1));
    escort(unit, dt, unit.aside);
    for (const cuba of cubas) {
      if (cuba.state === 'tow') tow(cuba, dt);
      else if (cuba.index === 0 && cuba.post && apart(cuba, fish) < unit.radius) { // a da luz apaga e sai pela abertura
        if (unit.laid > 0.5 * Math.PI) {
          cuba.lit = false;
          cuba.state = 'row';
          row(cuba, onRing(fish, unit.radius + 24 + 4 * swell, unit.a + 0.35), dt);
        } else hold(cuba, cuba.post, dt);
      } else if (cuba.state === 'post') hold(cuba, cuba.post, dt);
      else row(cuba, onRing(fish, unit.radius + 24 + 4 * swell + 10 * cuba.index, unit.a + 0.35), dt);
    }
    if (unit.laid > TWO_PI - 0.16) {
      enter(unit, 'haul');
      unit.ring = unit.path.map((p) => ({ ...p }));
      unit.out = { x: arte.x, z: arte.z };
    }
  }

  /** Quem recebe o peixe: o dourado ou, sem ele, a primeira cuba. */
  const carrierOf = ({ dourado, cubas }) => dourado ?? cubas[0];
  function haul(unit, dt) {
    const { arte, dourado, cubas } = unit;
    const loading = unit.phase === 'load';
    const k = loading ? 1 : clamp(unit.time / LANCO.alar, 0, 1);
    hold(arte, unit.out, dt);
    arte.speed = 0;
    // A rede encolhe para o bordo de bombordo, até ficar em saco.
    const bag = { ...seenFrom(arte, -beamOf(arte) - 2.1 * sizeOf(arte), 0.2), r: 2 * sizeOf(arte) };
    const shrink = 1 - (1 - k) ** 1.6;
    unit.path = unit.ring.map((p, i) => {
      const a = arte.heading + Math.PI / 2 + (i / (unit.ring.length - 1)) * TWO_PI;
      return { x: mix(p.x, bag.x + Math.sin(a) * bag.r, shrink), z: mix(p.z, bag.z + Math.cos(a) * bag.r, shrink) };
    });
    Object.assign(unit.fish, { x: mix(unit.site.x, bag.x, shrink), z: mix(unit.site.z, bag.z, shrink), radius: mix(13, bag.r, shrink) });
    unit.radius = mix(unit.radius, bag.r + 4, 1 - Math.exp(-0.05 * dt));
    arte.model?.stow(0.2 + 0.8 * k);
    const carrier = carrierOf(unit);
    for (const craft of [dourado, ...cubas]) {
      if (!craft) continue;
      if (craft === carrier && k > 0.72) {
        const berthed = { ...seenFrom(arte, -beamOf(arte) - 4.4 * sizeOf(arte) - beamOf(craft), craft.small ? -0.5 : -0.3), heading: arte.heading };
        // Vem pela popa: de estibordo dá primeiro a volta por trás da arte.
        const [ox, oz, sn, cs] = [craft.x - arte.x, craft.z - arte.z, Math.sin(arte.heading), Math.cos(arte.heading)];
        const [side, along] = [(ox * cs - oz * sn) / swell, (ox * sn + oz * cs) / swell];
        const round = side > 0 && along > -11 ? seenFrom(arte, Math.max(side, 10) * swell, -17 * swell) : side > -6 ? seenFrom(arte, -12 * swell, -17 * swell) : null;
        const pose = round ?? berthed;
        if (round || apart(craft, pose) > 26 * swell) craft.small ? row(craft, pose, dt) : sail(craft, dt, pose, 2, 20);
        else {
          craft.state = craft.small ? 'dock' : craft.state;
          craft.docked = dock(craft, pose, dt);
        }
      } else if (craft === dourado) escort(unit, dt, unit.aside);
      else if (craft.state === 'tow') tow(craft, dt);
      else if (craft.state === 'post') hold(craft, craft.post, dt);
      else row(craft, seenFrom(arte, (17 + 9 * craft.index) * swell, -5 * swell), dt); // à espera, a estibordo
    }
    if (!loading) {
      if (k === 1 && (carrier.docked || unit.time > LANCO.alar + 60)) enter(unit, 'load');
      return;
    }
    carrier.fish = Math.min(1, carrier.fish + (dt / LANCO.passar) * (unit.fish.boxes / (carrier.small ? 60 : 130)));
    carrier.model?.fill(carrier.fish);
    if (unit.time < LANCO.passar) return;
    carrier.docked = false;
    unit.fish = null;
    unit.path = [];
    unit.a = undefined;
    unit.arte.model?.stow(1);
    if (carrier.small) carrier.state = 'row';
    if (dourado) {
      dourado.captain.meet(arte);
      dourado.speed = 0;
    }
    if (carrier.fish > 0.85) return void goHome(unit); // cheio: vai vender
    unit.site = seenFrom({ ...unit.site, heading: Math.random() * TWO_PI }, 0, 60);
    enter(unit, 'search');
    unit.wait = pick(LANCO.procura);
    unit.goal = null;
  }
  function goHome(unit) {
    enter(unit, 'passing');
    unit.fish = null;
    unit.course = Math.PI / 2 + (Math.random() - 0.5) * 0.5;
    for (const cuba of unit.cubas) {
      cuba.lit = false;
      if (cuba.state !== 'tow') cuba.state = 'row';
    }
  }

  const STEPS = { leaving, arriving, passing, search, light: lights, set, haul, load: haul, moored: (unit, dt) => { for (const craft of [unit.arte, unit.dourado, ...unit.cubas]) if (craft) rest(craft, dt); } };

  // ---------- QUEM ANDA ONDE ----------
  const scheduled = (unit) => whereIs(unit.rapa.id, today, hours, place);
  /** O fundeadouro: quem está na boia, quem sai e quem chega. */
  function runPort() {
    if (fresh) for (const unit of units) Object.assign(unit, { port: true, sink: 0 });
    const busy = (phase) => units.filter((unit) => unit.phase === phase).length;
    for (const unit of units) {
      const { at } = scheduled(unit);
      if (fresh) {
        if (at === 'berth') moorAll(unit);
        else if (unit.phase === 'moored') vanish(unit);
        continue;
      }
      if (at === 'sea' && unit.phase === 'moored') {
        if (busy('leaving') < PORTO.juntas) enter(unit, 'leaving');
      } else if (at === 'berth' && unit.phase === 'gone') {
        if (busy('arriving') < PORTO.juntas) {
          const { arte } = unit;
          enter(unit, 'arriving');
          formUp(unit, { x: Math.min(boat.position.x, arte.berth.x) - 330 - 60 * Math.random(), z: clamp(arte.berth.z + (Math.random() * 2 - 1) * 90, -430, -120) }, Math.PI / 2, PRESSA.cruza);
          const carrier = carrierOf(unit);
          carrier.fish = Math.random();
          carrier.model?.fill(carrier.fish);
        }
      }
    }
    fresh = false;
  }

  /** A arte foi-se embora: o fundeadouro fica no seu lugar e, de longe, perde-se de vista atrás das ondas. */
  function leavePort(dt) {
    for (const unit of units) {
      if (!unit.port || unit.phase === 'leaving' || unit.phase === 'arriving') continue;
      const moored = unit.phase === 'moored';
      const spots = moored ? unit.crafts : [holdOf(unit.arte)];
      if (!unit.sink && Math.min(...spots.map(toPlayer)) < PORTO.longe) continue;
      unit.sink += dt / PORTO.some;
      if (unit.sink < 1) continue;
      unit.port = false;
      if (moored) vanish(unit);
    }
  }

  /** Em viagem: as que vão ou vêm e se cruzam com o jogador. */
  function runRoad(dt) {
    next -= dt;
    if (next > 0) return;
    next = pick(CAMINHO.cada) * (leg === 'sea' ? 3 : 1);
    if (units.filter(({ phase }) => phase === 'passing').length >= CAMINHO.juntas) return;
    const ready = units.filter((unit) => unit.phase === 'gone').map((unit) => ({ unit, ...scheduled(unit) })).filter(({ at }) => at === 'sea');
    if (!ready.length) return;
    const moving = ready.filter(({ since, left }) => since < 2.5 || left < 2.5);
    const { unit, since, left } = (moving.length ? moving : ready)[Math.floor(Math.random() * (moving.length || ready.length))];
    send(unit, left < since);
  }
  /** O caminho logo atrás deste ponto está livre de barcos e de cercos? */
  function clear({ x, z }, course) {
    const spots = [0, 20, 40, 60].map((back) => ({ x: x - Math.sin(course) * back, z: z - Math.cos(course) * back }));
    return spots.every((spot) => bodies.every((body) => Math.hypot(body.x - spot.x, body.z - spot.z) > 30) && rings().every((ring) => Math.hypot(ring.x - spot.x, ring.z - spot.z) > ring.radius + 30));
  }
  /** Põe uma rapa no caminho do jogador. back: vem de volta para terra. */
  function send(unit, back) {
    const way = Math.abs(boat.speed) > 0.5 ? boat.heading : WEST;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const course = (back ? Math.PI / 2 : WEST) + (Math.random() - 0.5) * 0.7;
      const same = Math.cos(course - way) > 0.3;
      const side = pick(CAMINHO.lado) * (Math.random() < 0.5 ? -1 : 1);
      // Quem vai para o mesmo lado e anda mais, aparece por trás; quem anda menos, à frente.
      const pace = same ? (Math.random() < 0.5 ? 1.45 : 0.6) : 0.85 + 0.3 * Math.random();
      const ahead = pick(CAMINHO.frente) * (same && pace > 1 ? -0.55 : same ? 0.6 : 1);
      const spot = seenFrom({ x: boat.position.x, z: boat.position.z, heading: way }, side, ahead);
      if (!clear(spot, course)) continue;
      enter(unit, 'passing');
      Object.assign(unit, { step: 1, course, pace });
      formUp(unit, spot, course, PRESSA.cruza * pace);
      return;
    }
  }

  /** No pesqueiro: algumas já lá estão quando o jogador chega; depois chegam outras e outras vão-se embora. */
  function runGround(dt, landed) {
    const working = units.filter(({ phase }) => FISHING.includes(phase));
    for (const unit of working) {
      if (toPlayer(unit.arte) > PESQUEIRO.solta) vanish(unit);
      else if (scheduled(unit).at === 'berth' && (unit.phase === 'search' || unit.phase === 'light')) goHome(unit);
    }
    arrive -= dt;
    if (!landed && arrive > 0) return;
    arrive = pick([22, 50]);
    const ready = units.filter((unit) => unit.phase === 'gone' && scheduled(unit).at === 'sea');
    const room = PESQUEIRO.rapas - working.length;
    for (const unit of ready.slice(0, landed ? room : Math.min(1, room))) {
      const site = findSite(landed ? [PESQUEIRO.perto, PESQUEIRO.longe] : PESQUEIRO.novas);
      if (site) beginFishing(unit, site);
    }
  }

  // ---------- À VISTA ----------
  function float(craft, dt, far) {
    const size = sizeOf(craft);
    const { shape } = craft;
    let [level, pitch, roll] = [0, 0, 0];
    if (far < SEEN.waves) ({ level, pitch, roll } = restOnWaves(ocean, craft, craft.heading, shape.rest[0] * size, shape.rest[1] * size));
    const quick = clamp(Math.abs(craft.speed) / 4, 0, 1);
    const lazy = (craft.small ? 0.05 : 0.03) * (1 - 0.6 * quick) * (Math.sin(time * 1.1 + craft.phase) + 0.5 * Math.sin(time * 0.63 + 2 * craft.phase));
    const calm = 0.16 + 0.35 * quick;
    const lean = craft.small ? 0 : craft.captain.helm.lean(craft.speed);
    rock(craft.roll, roll * 1.15 + lazy + lean, 2.3, calm, dt);
    rock(craft.pitch, pitch - 0.05 * quick, 2.8, calm, dt);
    const sunk = (craft.small ? 0.3 : 0.32) * craft.fish;
    craft.y += (level + (shape.float - sunk) * size - craft.y) * (craft.last ? 1 - Math.exp(-7 * dt) : 1);
  }

  /** O sítio de um ponto do casco no mundo. */
  const point = (craft, [x, y, z]) => {
    const size = sizeOf(craft);
    return craft.model ? BABYLON.Vector3.TransformCoordinates(v3(x, y, z), craft.model.root.computeWorldMatrix(true)) : v3(craft.x + x * size, craft.y + y * size, craft.z + z * size);
  };

  function draw(dt, night) {
    cables.begin();
    glows.begin();
    const [moving, moorings] = [[], []];
    let built = false;
    const surface = (x, z) => ocean.heightAt(x, z);
    for (const unit of units) {
      unit.age += dt;
      yard.shade(unit.rapa, 1 - night * VULTO * clamp((apart(unit.arte, boat.position) - 30) / 110, 0.25, 1));
      const gone = (far && !PORT.includes(unit.phase)) || unit.phase === 'gone';
      for (const craft of unit.crafts) {
        const range = Math.hypot(craft.x - eye.x, craft.z - eye.z, eye.y * 0.7);
        const shown = !gone && range < SEEN.body;
        if (shown && !craft.model && !built) {
          craft.model = yard.build(unit.rapa, craft.small ? `cuba${craft.index}` : craft.kind, craft.index === unit.cubas.length - 1);
          built = true; // um por imagem, para não parar o jogo
          if (craft.fish) craft.model.fill(craft.fish);
        }
        const { model } = craft;
        if (model && model.root.isEnabled(false) !== shown) model.root.setEnabled(shown);
        if (!shown || !model) { craft.last = null; continue; }
        float(craft, dt, range);
        craft.last = { x: craft.x, z: craft.z };
        const { root, crew, lid } = model;
        const rising = (unit.phase === 'moored' ? 0 : 3) * Math.max(0, 1 - unit.age / 9) * clamp((range - 150) / 100, 0, 1) + 3 * unit.sink; // vem de trás do horizonte, ou vai para lá
        root.position.set(craft.x, craft.y - rising * swell, craft.z);
        root.rotation.set(craft.pitch.at, craft.heading, craft.roll.at);
        root.scaling.setAll(sizeOf(craft));
        const manned = unit.crewed && range < SEEN.crew;
        if (crew.isEnabled(false) !== manned) crew.setEnabled(manned);
        if (lid.isEnabled(false) !== range < SEEN.lid) lid.setEnabled(range < SEEN.lid);
        if (!unit.crewed || craft.state !== 'berth') moving.push({ craft, root, heading: craft.heading, speed: craft.speed, fish: craft.fish, size: sizeOf(craft), small: craft.small, far: range });
        if (range < SEEN.rope) rope(craft, surface);
        if (night > 0.3 && craft.state !== 'berth') shine(craft, range, night, unit);
      }
      // As boias de amarração ficam lá, com a arte ou sem ela.
      if (unit.port) moorings.push({ ...holdOf(unit.arte), size: 0.8 + 0.5 * ((unit.rapa.id * 0.37) % 1), tone: unit.rapa.id });
    }
    cables.end();
    glows.end();
    buoys.update(moorings);
    wakes.update(dt, moving.filter(({ far }) => far < 150).sort((a, b) => a.far - b.far));
    const casting = units.filter(({ path, arte }) => path.length > 1 && toPlayer(arte) < 320).sort((a, b) => toPlayer(a.arte) - toPlayer(b.arte));
    nets.forEach((net, i) => {
      const unit = far ? null : casting[i];
      if (unit) net.draw(unit.phase === 'set' ? [...unit.path, seenFrom(unit.arte, -beamOf(unit.arte), -0.8 * halfOf(unit.arte))] : unit.path, unit.fish ?? unit.site, mix(1, swell, 0.8), night);
      else net.hide();
    });
  }

  function rope(craft, surface) {
    const bow = point(craft, craft.shape.bow);
    if (craft.state === 'berth') {
      if (craft.ease < 0.8) return;
      if (!craft.berth) {
        const host = leadOf(craft.unit);
        const at = point(host, [-1.15, 1.35, 1.6]);
        cables.draw(bow, at, BABYLON.Vector3.Distance(bow, at) * 1.06, surface);
      } else if (craft.kind === 'arte') {
        const { x, z } = holdOf(craft);
        const at = v3(x, surface(x, z) + 0.5, z);
        cables.draw(bow, at, BABYLON.Vector3.Distance(bow, at) * 1.05, surface);
      } else { // à âncora: entra na água à frente da proa
        const reach = (craft.small ? 4 : 6.5) * craft.size;
        const { x, z } = seenFrom({ x: bow.x, z: bow.z, heading: craft.heading }, 0, reach);
        const at = v3(x, -1.6, z);
        cables.draw(bow, at, BABYLON.Vector3.Distance(bow, at) * 1.01, null);
      }
    } else if (craft.state === 'tow') {
      const at = point(craft.leader, craft.leader.shape.stern);
      const far = BABYLON.Vector3.Distance(bow, at);
      cables.draw(bow, at, Math.max(ropeOf(GAP) * 1.02, far * 1.012), surface);
    }
  }

  /** De noite: a branca do mastro, a vermelha a bombordo e a verde a estibordo, cada uma só do seu lado; e as luzes das cubas paradas. */
  function shine(craft, far, night, unit) {
    const fade = night * clamp(unit.age / 6, 0, 1);
    const big = (near, more) => (near * Math.sqrt(swell) + more * far) * fade;
    if (craft.kind !== 'cuba') {
      const top = point(craft, craft.kind === 'arte' ? [0, 4.1, 2.05] : [0, 2.1, -3.3]);
      glows.put('white', top.x, top.y, top.z, big(1.3, 0.013));
      const side = (eye.x - craft.x) * Math.cos(craft.heading) - (eye.z - craft.z) * Math.sin(craft.heading);
      for (const [tone, way] of [['red', -1], ['green', 1]]) {
        if (side * way < -0.05 * far) continue;
        const at = point(craft, [way * 1.15, 1.75, 2.1]);
        glows.put(tone, at.x, at.y, at.z, big(0.9, 0.009));
      }
      if (craft.kind === 'arte' && far < 190) glows.put('pool', craft.x, ocean.heightAt(craft.x, craft.z) + 0.25, craft.z, 15 * swell * fade);
      return;
    }
    if (!craft.lit) return;
    if (far < 120) for (const bulb of bulbs) {
      const at = point(craft, [bulb.x, bulb.y, bulb.z]);
      glows.put('lamp', at.x, at.y, at.z, 1.1 * swell * fade);
    }
    const at = point(craft, [0, 1.2, 0]);
    glows.put('lamp', at.x, at.y, at.z, big(far < 120 ? 2 : 3.5, 0.02));
    if (far < 260) glows.put('pool', craft.x, ocean.heightAt(craft.x, craft.z) + 0.22, craft.z, 30 * Math.sqrt(swell) * fade);
  }

  /** O peixe que está com elas vê-se a ferver, como o outro. */
  function boil(dt, sighted) {
    const near = sighted ? units.filter(({ fish }) => fish).sort((a, b) => toPlayer(a.fish) - toPlayer(b.fish))[0] : null;
    const shown = near && toPlayer(near.fish) < 420 ? near.fish : null;
    const { night, glow } = ocean.dusk;
    if (shown && toPlayer(shown) < 170) {
      const { dots, radius } = boilOf(shown);
      shimmer.show({ x: shown.x, z: shown.z, radius: Math.min(radius, shown.radius), dots, strength: 0.9, scatter: near.phase === 'set' ? 0.3 : 0.1, time, stride: { x: 0.1, z: 0.1 } }, boat, { night, glow });
    } else shimmer.show({ x: 0, z: 0, strength: 0 }, boat, { night, glow });
    leaps.update(dt, shown ? 40 : 0, shown ?? { x: 0, z: 0, radius: 1 }, eye);
    if (shown && !dark && sighted) {
      if (!flock.up || apart(flock, shown) > 300) flock.place(shown);
      flock.up = true;
      flock.head(shown);
      flock.update(dt, 0.9, eye, ocean);
    } else if (flock.up) {
      flock.up = false;
      flock.hide();
    }
  }

  const fleet = {
    get bodies() { return bodies; },
    get units() { return units; },
    /** Este peixe já é de outra rapa: está na luz dela ou dentro da rede. */
    holds: ({ x, z }, room = 0) => units.some(({ fish }) => fish && apart(fish, { x, z }) < fish.radius + room),
    /** O peixe delas mais perto daqui: { x, z, boxes, radius }, ou null. */
    nearest: (spot) => units.map(({ fish }) => fish).filter(Boolean).sort((a, b) => apart(a, spot) - apart(b, spot))[0] ?? null,
    /** Onde andam a pescar, para o peixe do jogador não nascer em cima delas. */
    get sites() { return units.filter(({ phase }) => FISHING.includes(phase)).map(({ site }) => site); },
    /** Outra arte a passar ao longe, já. */
    pass() { next = 0; },

    /** Os cascos delas ao pé deste ponto, para o dourado se desviar. */
    near: (spot) => bodies.filter((body) => body.unit && apart(body, spot) < 70).map(({ x, z, heading, half, beam, vx, vz }) => ({ x, z, heading, half, vx, vz, room: beam + 4.5 * swell })),

    /** hour e date: as do relógio; leg: a viagem ('', out, sea ou home); ashore: está-se em terra; hidden: vê-se a praia e a arte está longe, no mar. */
    update(dt, { hour, date, leg: now, ashore, camera, isDark, hidden }) {
      time += dt;
      eye = camera;
      dark = isDark;
      swell = boat.grow;
      if (place !== seed()) populate();
      // A hora delas anda um pouco mesmo com o relógio parado na boia; quando ele volta a andar, espera por ele.
      if (today !== date || hours === null || hour < clockWas - 0.01 || hour - clockWas > 0.7) {
        hours = hour;
        fresh = true;
      } else if (hour > hours) hours = hour;
      else if (now === '' && hours < hour + PORTO.ate) hours += PORTO.anda * dt;
      [today, clockWas] = [date, hour];
      if (Math.hypot(boat.position.x - was.x, boat.position.z - was.z) > 30) { // a arte mudou de sítio: o que se via ficou para trás
        for (const unit of units) if (unit.phase !== 'moored') vanish(unit);
        fresh = true;
      }
      was = { x: boat.position.x, z: boat.position.z };
      bodies = [...own(), ...units.flatMap((unit) => (unit.phase === 'gone' ? [] : unit.crafts.map(bodyOf)))];
      const here = ashore || now === '';
      if (here && !open) fresh = true;
      open = here;
      if (open) runPort(); else leavePort(dt);
      const landed = now === 'sea' && leg !== 'sea';
      if (now !== leg) next = Math.min(next, now === 'sea' ? 30 : 3);
      leg = now;
      if (leg === 'out' || leg === 'home' || leg === 'sea') runRoad(dt);
      if (leg === 'sea') runGround(dt, landed);
      else for (const unit of units) if (FISHING.includes(unit.phase) && toPlayer(unit.arte) > 330) vanish(unit);
      for (const unit of units) {
        if (unit.phase === 'gone') continue;
        unit.time += dt;
        unit.pace ??= 0.85 + 0.35 * Math.random();
        STEPS[unit.phase](unit, dt);
        // Os homens só largam os barcos longe da vista.
        if (unit.phase === 'moored' && unit.crewed && unit.time > 20 && Math.hypot(unit.arte.x - eye.x, unit.arte.z - eye.z) > 90) {
          unit.crewed = false;
          empty(unit);
        }
      }
      far = hidden;
      draw(dt, ocean.dusk.night);
      boil(dt, !hidden);
    },
  };

  /** O casco, para as batidas (ver bump.js). */
  function bodyOf(craft) {
    const [sin, cos] = [Math.sin(craft.heading), Math.cos(craft.heading)];
    const loose = craft.state === 'tow';
    return {
      craft, unit: craft.unit, kind: craft.kind, leader: craft.state === 'tow' ? craft.leader : craft.state === 'berth' && !craft.berth ? leadOf(craft.unit) : null,
      x: craft.x, z: craft.z, heading: craft.heading, half: halfOf(craft), beam: beamOf(craft),
      mass: MASS[craft.kind] * craft.size ** 3 * (1 + 0.8 * craft.fish), still: craft.state === 'berth',
      vx: (loose ? craft.vx : sin * craft.speed) + craft.push.x, vz: (loose ? craft.vz : cos * craft.speed) + craft.push.z, spin: loose ? craft.spin : craft.captain.helm.spin,
      move(dx, dz) {
        craft.x += dx;
        craft.z += dz;
        if (craft.state === 'berth') {
          craft.off.x += dx;
          craft.off.z += dz;
        }
      },
      kick(vx, vz, spin) {
        const ahead = vx * sin + vz * cos;
        if (!loose && craft.state !== 'berth' && craft.state !== 'post') craft.speed += ahead * 0.8; else { craft.push.x += sin * ahead; craft.push.z += cos * ahead; }
        craft.push.x += vx - sin * ahead;
        craft.push.z += vz - cos * ahead;
        craft.spin = clamp(craft.spin + spin, -0.9, 0.9);
        craft.roll.v += clamp(0.35 * (vx * cos - vz * sin), -1.2, 1.2);
      },
    };
  }
  return fleet;
}
