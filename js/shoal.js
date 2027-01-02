// Cardume escondido: onde está, a que fundura anda, quando foge e como é o fundo do mar. Muda de sítio em cada saída.

import { here } from './bases.js';
import { weigh } from './fish.js';
import { COM_LUZ, PRESSA, VIRA } from './gap.js';
import { depthAt } from './scale.js';

const SPREAD = 1.3;         // rad para cada lado do largo (oeste)
const APART = 120;          // m, no mínimo, entre dois sítios
const FLIGHT = [100, 160];  // m que foge quando se assusta
const SEA = { maxX: -110, minZ: -600, maxZ: 150 }; // para não fugir para a praia nem para o porto
const WANDER = 4;           // m que o cardume se mexe à volta do seu sítio
const DEPTH = [2, 7];       // m a que anda o cimo do cardume, do mais perto da superfície ao mais fundo
const SHY = 0.6;            // parte do cardume, do cimo para baixo, que o susto faz afundar
const BELLY = [0.3, 0.85];  // até onde desce o cardume, em parte da fundura do sítio
const SHALLOWEST = 8;       // m: nunca menos do que isto, nem quando sobe à luz
const HUGE = [0.9, 24];     // o cardume grande é alto e cerrado, mas a rede quase sempre lhe chega
const SNUG = [4, 15];       // m, do cimo ao fundo, de um cardume à fundura certa para a rede
const LOW = 0.55;           // o peixe fundo começa a esta parte da fundura do sítio e vai até quase ao fundo
const SWIM = [3, 0.035];     // m que o cardume sobe e desce, devagar, e quão depressa (rad/s: uma volta em 3 minutos)
const STRIDE = [0.2, 0.4];   // m/s a que o cardume se desloca, enquanto se olha para ele de cima (ver ringview.js)
const BOLT = 0.3;           // m/s a mais, com ele assustado
const SWAY = [0.45, 0.045];  // rad que o rumo dele balança para cada lado, e quão depressa (rad/s)
const RADIUS = [15, 25];    // m do cardume à solta, do mais pequeno e junto ao maior e mais aberto
const COMPACT = [0.6, 0.95]; // quanto anda junto um cardume, de 0 a 1
const PLAIN = { fish: 1, compact: 0, loaded: 0, sink: 0 }; // mar aberto
const LOOSE = [0.1, 0.3];   // e o peixe espalhado
const SUNKEN = 0.5;         // quanto mais desce com a Lua Cheia (soma-se a dig)
const SINK = 1.2;           // s a desaparecer
const RISE = 5;             // s a voltar à superfície
const DEEPEST = 60;         // m
const SHELF = { part: 0.5, miles: 0.4 }; // junto à praia o fundo ainda é baixo: 5 m na boia, e os 10 só a estas milhas dela
const SWELLS = 0.08;        // parte da fundura que as lombas do fundo tiram ou põem

/** Fundura do mar em metros: é a distância verdadeira à costa que a dá (ver scale.js), com lombas, pedras e covas. base: a praia. miles: milhas da costa. */
export function seabedAt(x, z, base = here, miles = here.miles) {
  const coast = depthAt(0);
  const out = Math.min(1, miles / SHELF.miles);
  const sea = coast * (SHELF.part + (1 - SHELF.part) * out) + (depthAt(miles) - coast) * base.slope;
  z += base.shift;
  const bumps = 1.3 * Math.sin(x * 0.045 + z * 0.02) + 0.8 * Math.sin(z * 0.09 - x * 0.03) + 0.35 * Math.sin(x * 0.41 + z * 0.33);
  const swells = SWELLS * sea * Math.sin(x / 47 + 1.4 * Math.sin(z / 71));
  return Math.min(DEEPEST, sea + (swells + bumps) * out);
}

const between = ([from, to]) => from + (to - from) * Math.random();

/** Um cardume novo, conforme a sorte do dia: peso em caixas, quanto anda junto, raio em m e quanto desce, de 0 a 1 (mais vezes pouco do que muito).
 * zone: o que muda neste sítio (ver waters.js) e com o luar; sink: de 0 a 1, quanto o faz descer. layer: 'certo', junto e à fundura certa; 'fundo', fundo de mais; vazio, onde calhar. */
export function rollFish({ scattered = false, quiet = false, luck = 'normal', layer = '', zone = PLAIN } = {}) {
  const { boxes, big } = weigh({ scattered, luck, zone });
  const compact = scattered ? between(LOOSE) : big || layer === 'certo' ? COMPACT[1] : Math.max(COMPACT[0], Math.min(COMPACT[1], between(COMPACT) + zone.compact));
  const spread = Math.max(RADIUS[0], Math.min(RADIUS[1], 13 + 0.125 * boxes + 12 * (1 - compact)));
  return { scattered, quiet, big, boxes, compact, spread, dig: Math.min(1, Math.random() ** 1.4 + SUNKEN * (zone.sink ?? 0)), layer };
}

/** Até que fundura vai o peixe neste sítio, em m. */
export function bellyAt({ x, z, dig = 0.5, big = false, layer = '' }) {
  const sea = seabedAt(x, z);
  if (layer) return Math.min(sea - 1.5, layer === 'certo' ? SNUG[1] : sea);
  const reach = big ? Math.min(HUGE[1], sea * HUGE[0]) : sea * (BELLY[0] + (BELLY[1] - BELLY[0]) * dig);
  return Math.min(sea - 1.5, Math.max(SHALLOWEST, reach));
}

/** A que fundura anda o cimo deste peixe, em m. depth: a que andaria perto da superfície. */
export function topAt({ x, z, layer = '' }, depth) {
  return layer === 'fundo' ? LOW * seabedAt(x, z) + depth / 2 : layer === 'certo' ? Math.max(SNUG[0], depth) : depth;
}

/** from: de onde a arte sai. range(): m, de e até, a que está hoje o peixe. */
export function createShoal(from, range) {
  let home = { x: Infinity, z: Infinity };
  let refuge = null; // para onde vai, enquanto foge
  let time = 0;
  let calm = false;
  let lured = null;  // de onde vem, enquanto há uma luz a chamá-lo
  let held = false;  // preso na rede
  let rising = 1;    // quanto sobe à superfície
  let course = 0;    // para onde nada
  let pace = STRIDE[0];
  let hemmed = null; // cercado: para onde quer ir (ver gap.js)
  let loose = { compact: 0.8, spread: RADIUS[0] }; // como anda sem luz nenhuma

  /** Um sítio ao largo, a esta distância da partida e longe dos outros. aim: { heading, width }, para que lado, em rad; não cabendo aí, procura-se mais ao largo. */
  function pickSpot(others, aim = null) {
    const [near, far] = range();
    let spot;
    let apart = APART;
    let width = aim?.width ?? SPREAD;
    do {
      const angle = Math.max(-SPREAD, Math.min(SPREAD, (aim ? aim.heading + Math.PI / 2 : 0) + (Math.random() * 2 - 1) * width));
      width = Math.min(2 * SPREAD, width * 1.02);
      const distance = near + Math.random() * (far - near);
      apart *= 0.98; // se não couberem todos, ficam mais juntos
      spot = { x: from.x - Math.cos(angle) * distance, z: from.z + Math.sin(angle) * distance };
    } while (spot.x > SEA.maxX || spot.z < SEA.minZ || spot.z > SEA.maxZ || others.some((o) => Math.hypot(spot.x - o.x, spot.z - o.z) < apart));
    return spot;
  }

  /** Um rumo e uma pressa só seus. */
  function setOff() {
    course = Math.random() * 2 * Math.PI;
    pace = between(STRIDE);
  }

  /** Nada para onde ia; ao chegar a pouco fundo, ou ao fim do mar, dá a volta. */
  function swimOn(dt) {
    hemmed = shoal.hem?.(shoal) ?? null;
    if (hemmed) course += Math.max(-1, Math.min(1, Math.atan2(Math.sin(hemmed.way - course), Math.cos(hemmed.way - course)))) * hemmed.force * VIRA * dt;
    const { x, z } = shoal.stride;
    const [ahead, side] = [home.x + x * 40, home.z + z * 40];
    const open = ahead < SEA.maxX && side > SEA.minZ && side < SEA.maxZ && seabedAt(ahead, side) > SHALLOWEST + 1;
    if (!open && !hemmed) course += 0.25 * dt;
    home = { x: home.x + x * dt, z: home.z + z * dt };
  }

  const shoal = {
    x: 0,
    z: 0,
    radius: RADIUS[0], // m, agora: menos do que spread quando está apertado no saco
    spread: RADIUS[0], // m à solta
    boxes: 0,       // peso, em caixas de 25 kg
    compact: 0.8,   // quanto anda junto, de 0 a 1
    depth: DEPTH[1], // m a que anda o cimo
    dig: 0.5,       // quanto desce (ver bellyAt)
    belly: SHALLOWEST, // m até onde vai
    shallow: 0,     // 0: peixe mais fundo; 1: à superfície
    layer: '',      // fundura fora do costume: 'certo' ou 'fundo' (ver rollFish)
    scattered: false, // peixe espalhado, e não um cardume
    big: false,     // cardume grande, raro
    quiet: false,   // sem aves nem água a ferver: só a sonda o encontra
    hem: null,      // (peixe) => para onde o cerco o empurra (ver gap.js e launch.js)
    roam: false,    // desloca-se de verdade, e não só à volta do seu sítio
    /** Como se desloca agora, em m/s; debaixo da luz ou preso na rede, nada; mas a luz não o segura quando a rede o cerca. */
    get stride() {
      if (held || (lured && !hemmed) || refuge || calm) return { x: 0, z: 0 };
      const heading = course + SWAY[0] * Math.sin(time * SWAY[1]);
      const speed = (pace + BOLT * shoal.alarm + PRESSA * (hemmed?.urge ?? 0)) * (lured ? COM_LUZ : 1);
      return { x: Math.sin(heading) * speed, z: Math.cos(heading) * speed };
    },
    alarm: 0,       // quanto está assustado, de 0 a 1 (ver alarm.js)
    lift: 0,        // m a mais que a luz do fundo o faz subir
    surface: 1,     // quanto se nota à superfície; 0 enquanto foge
    pickSpot,
    /** O que este peixe é, onde quer que esteja. */
    get traits() {
      const { scattered, quiet, big, boxes, dig, layer } = shoal;
      return { scattered, quiet, big, boxes, ...loose, dig, layer };
    },
    /** Um sítio ao largo, a esta distância [de, até] deste ponto e aceite por fits; null se não houver. aim: { heading, width }, só para esse lado. */
    spotNear({ x, z }, [from, to], fits, { heading, width } = { heading: 0, width: Math.PI }) {
      for (let i = 0; i < 40; i++) {
        const [angle, away] = [heading + (Math.random() * 2 - 1) * width, from + Math.random() * (to - from)];
        const spot = { x: x + Math.sin(angle) * away, z: z + Math.cos(angle) * away };
        if (spot.x < SEA.maxX && spot.z > SEA.minZ && spot.z < SEA.maxZ && fits(spot)) return spot;
      }
      return null;
    },
    /** Não dá sinal nenhum no mar, enquanto não está preso na rede nem vem à luz. */
    get hushed() { return shoal.quiet && !held && !lured; },
    get fleeing() { return refuge !== null; },

    /** Outro cardume, noutro sítio, longe do anterior. fishAt({ x, z }): o que ele é nesse sítio (ver rollFish). */
    move(fishAt, others, aim) {
      home = pickSpot([home, ...others], aim);
      Object.assign(shoal, fishAt(home));
      loose = { compact: shoal.compact, spread: shoal.spread };
      setOff();
      refuge = lured = null;
      calm = false;
      rising = 1;
      shoal.radius = shoal.spread;
      held = false;
      shoal.surface = 1;
      shoal.update(0);
    },

    /** Outro peixe, já parado neste sítio, que vem à superfície: { x, z } e o que ele é (ver traits). */
    settle({ x, z, scattered, quiet = false, big, boxes, compact, spread, dig, layer = '' }) {
      Object.assign(shoal, { scattered, quiet, big, boxes, compact, spread, dig, layer });
      loose = { compact, spread };
      setOff();
      home = { x, z };
      refuge = lured = null;
      calm = false;
      rising = 1;
      shoal.radius = shoal.spread;
      held = false;
      shoal.surface = 0;
      shoal.update(0);
    },

    /** Preso na rede: fica neste sítio, neste raio. */
    keepIn({ x, z }, radius) {
      home = { x, z };
      held = true;
      shoal.radius = radius;
    },

    /** A luz chama-o para este sítio. k: 0 ainda onde estava; 1 todo debaixo da luz, à superfície. */
    lure({ x, z }, k) {
      lured ??= { x: shoal.x, z: shoal.z };
      refuge = null;
      const near = Math.min(1, k / 0.6);
      const ease = near * near * (3 - 2 * near);
      home = { x: lured.x + (x - lured.x) * ease, z: lured.z + (z - lured.z) * ease };
      rising = Math.max(0, (k - 0.6) / 0.4);
    },

    /** Assustou-se debaixo da luz: afunda, mas não se vai embora. */
    sink() {
      lured = { ...home };
      rising = 0;
    },

    /** Junta-se mais, debaixo da luz. more: quanto se soma à união que tem sem ela. */
    tighten(more) {
      shoal.compact = Math.min(0.98, loose.compact + more);
      shoal.spread = Math.max(RADIUS[0], loose.spread - 12 * more);
      if (!held) shoal.radius = shoal.spread;
    },

    /** Já não há peixe: a água acalma até o cardume mudar de sítio. */
    calm() { calm = true; },

    /** Vai com a corrente. */
    drift(dx, dz) { home = { x: home.x + dx, z: home.z + dz }; },

    /** Assustou-se: afunda e foge para longe do barco. Devolve o sítio para onde vai. */
    flee({ x, z }) {
      const away = Math.atan2(shoal.x - x, shoal.z - z);
      let spot;
      let width = 0.8;
      do {
        const angle = away + (Math.random() * 2 - 1) * width;
        const distance = FLIGHT[0] + Math.random() * (FLIGHT[1] - FLIGHT[0]);
        spot = { x: shoal.x + Math.sin(angle) * distance, z: shoal.z + Math.cos(angle) * distance };
        width = Math.min(Math.PI, width + 0.1);
      } while (spot.x > SEA.maxX || spot.z < SEA.minZ || spot.z > SEA.maxZ);
      refuge = spot;
      return spot;
    },

    update(dt) {
      time += dt;
      if (refuge) {
        shoal.surface = Math.max(0, shoal.surface - dt / SINK);
        if (shoal.surface === 0) {
          home = refuge;
          refuge = null;
        }
      } else if (calm || shoal.surface > rising) shoal.surface = Math.max(calm ? 0 : rising, shoal.surface - dt / SINK);
      else shoal.surface = Math.min(rising, shoal.surface + dt / RISE);
      if (shoal.roam && !refuge) swimOn(dt);
      else hemmed = null;
      const wander = held || lured ? 0 : WANDER;
      shoal.x = home.x + wander * Math.sin(time * 0.05);
      shoal.z = home.z + wander * Math.sin(time * 0.037 + 1);
      shoal.shallow = 0.5 + 0.5 * Math.sin(time * 0.3);
      shoal.depth = topAt(shoal, DEPTH[1] + (DEPTH[0] - DEPTH[1]) * shoal.shallow);
      // Debaixo da luz, sobe todo; assustado, o cimo afunda.
      const swim = lured ? 0 : SWIM[0] * Math.sin(time * SWIM[1] + 40 * shoal.dig);
      shoal.depth = Math.max(1.5, shoal.depth + swim);
      const belly = Math.min(seabedAt(shoal.x, shoal.z) - 1, Math.max(shoal.depth + 3, bellyAt(shoal) + swim));
      shoal.belly = lured ? belly + (Math.min(belly, SHALLOWEST) - belly) * rising : belly;
      if (lured) shoal.belly = Math.max(shoal.depth + 3, shoal.belly - shoal.lift * rising);
      shoal.depth += SHY * shoal.alarm * Math.max(0, shoal.belly - shoal.depth);
    },
  };
  return shoal;
}
