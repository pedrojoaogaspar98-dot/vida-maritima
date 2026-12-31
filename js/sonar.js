// Sonda: uma faixa fina em baixo, com o fundo do mar em laranja e, por cima dele, o peixe que passou por baixo da arte, em manchas. À direita é o agora.
// Rola com o andamento da arte: parada, não rola. Só tem um número, a fundura; o resto vê-se.
// Mancha grande e densa é muito peixe; rala e pequena é pouco (ver yield.js). A altura dela é a fundura a que o peixe anda.
import { here } from './bases.js';
import { MIXED, ROCK, groundAt } from './ground.js';
import { seabedAt } from './shoal.js';
import { tierOf } from './yield.js';

const SPAN = 110;       // m de caminho que cabem no ecrã
const STEP = 0.5;       // m entre leituras
const IDLE = 0.004;     // m por imagem: menos do que isto é balanço, e a arte está parada
const JUMP = 20;        // m: mudou de sítio sem navegar
const REFRESH = 0.066;  // s entre desenhos
const NOW = 9;          // px da faixa do agora, à direita
const MARGIN = 1.18;    // o fundo do ecrã fica esta parte abaixo do fundo do mar
const LEAST = 34;       // m, no mínimo, de cima a baixo
const LAP_REACH = 50;   // m a que apanha peixe durante a volta: ao centro do cerco dá sinal fraco; por baixo da rede, forte; longe, nada
const SURE = 1.6;       // s por cima do cardume até se ter a certeza; ao lado, mais
const FADE = 8;         // s sem eco até deixar de marcar
const LOOSE = 0.6;      // parte dos pontos que se perde com o cardume assustado
const [GREEN, LIME, YELLOW, ORANGE, RED] = ['#2fe04a', '#b4ec3a', '#ffe23a', '#ff9a2e', '#ff4326'];
// A mancha de cada escalão: mass, que parte da altura do cardume é cheia; thick, quanto tapa; holes, que parte tem falhas; layers, as cores de fora para dentro;
// least, px do meio à beira, no mínimo, para a quantidade se ver numa faixa tão fina; dots, pontos por metro de caminho, em toda a altura onde há peixe. No peixe espalhado há só manchinhas soltas, uma a cada tantos metros (specks).
const CLOUDS = {
  solto: { mass: 0, least: 0, thick: 0, holes: 1, dots: 0, specks: 9, layers: [GREEN] },
  ralo: { mass: 0.45, least: 3, thick: 0.5, holes: 0.4, dots: 3, specks: 26, layers: [GREEN] },
  medio: { mass: 0.7, least: 6, thick: 0.75, holes: 0.12, dots: 6, specks: 22, layers: [GREEN, LIME, YELLOW] },
  denso: { mass: 1, least: 9.5, thick: 0.95, holes: 0, dots: 9, specks: 18, layers: [GREEN, YELLOW, ORANGE, RED] },
};
// Como se vê cada fundo, do lodo à pedra: aspereza em m, traço e cor. A pedra devolve um segundo eco, mais abaixo.
const FLOORS = [
  { rough: 0.1, thick: 1.2, color: '#8a5a24' },
  { rough: 0.2, thick: 2, color: '#f0962e' },
  { rough: 0.6, thick: 2.6, color: '#ff7a2a' },
  { rough: 1.2, thick: 3.4, color: '#ff4a26' },
];
const SECOND = 1.2;     // fundura do segundo eco, comparada com a do primeiro

const $ = (id) => document.getElementById(id);
const setText = (element, text) => { if (element.textContent !== text) element.textContent = text; };
const pick = (list) => list[Math.floor(Math.random() * list.length)];
/** À volta de 0, quase sempre entre -1 e 1. */
const bell = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.1;
/** Força do eco: 0 longe do peixe, 1 em cima dele. reach: m a que a sonda ainda apanha peixe. */
const echoAt = (distance, reach) => Math.max(0, Math.min(1, 1 - (distance - 8) / (reach - 8)));

/** upgrades.reach: só apanha o que está quase por baixo da arte. */
export function createSonar(upgrades) {
  const canvas = $('sonar-screen');
  const ctx = canvas.getContext('2d');
  const depthText = $('sonar-depth');
  const floor = [];    // { way, depth, kind }
  let dots = [];       // { way, depth, color, big }: peixe solto da mancha e ruído
  let columns = [];    // { way, middle, half, thick, layers }: a mancha, às fatias
  let specks = [];     // { way, depth, size, strong }: manchinhas soltas
  let way = 0;         // m andados
  let read = 0;        // até onde já se leu
  let last = null;
  let scale = LEAST;   // m de cima a baixo do ecrã
  let since = REFRESH;
  let nextSpeck = 4;   // m até à próxima manchinha do cardume
  let nextStray = 12;  // e até ao próximo peixe solto
  let certain = 0;     // 0 a 1: quanto os ecos já mostram que é cardume
  let marks = false;

  /** O fundo neste metro do caminho, com a aspereza dele. */
  const bottom = (depth, kind, at) => depth + FLOORS[kind].rough * (0.5 * Math.sin(at * 0.9) + 0.3 * Math.sin(at * 2.3 + 1) + 0.2 * Math.sin(at * 5.1));

  /** A fatia da mancha neste troço de m metros, e os pontos à volta dela. */
  function cloud(fish, strength, depth, at, m, spots, slices) {
    const look = CLOUDS[tierOf(fish)];
    const [top, belly] = [Math.max(1.2, fish.top), Math.min(depth - 0.5, Math.max(fish.top + 2, fish.belly))];
    const half = (belly - top) / 2;
    const middle = top + half + 0.2 * half * Math.sin(at * 0.16); // ondula
    const packed = strength ** 0.6 * (1 - LOOSE * (fish.alarm ?? 0));
    const hole = 0.5 + 0.5 * Math.sin(at * 0.9 + 2 * Math.sin(at * 0.37)) < look.holes;
    if (look.mass > 0 && !hole) {
      const ragged = 0.86 + 0.14 * Math.sin(at * 1.7) + 0.16 * (Math.random() - 0.5);
      slices.push({ way: at, middle, half: half * look.mass, body: strength ** 1.1 * ragged, least: look.least, sea: depth, thick: look.thick * packed, layers: look.layers });
    }
    let count = look.dots * packed * m;
    count = Math.floor(count) + (Math.random() < count % 1 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      spots.push({ way: at - Math.random() * m, depth: Math.max(0.8, Math.min(depth - 0.4, middle + bell() * half)), color: pick(look.layers), big: Math.random() < 0.25 });
    }
    return { look, top, belly };
  }

  function step(position, fish, passing) {
    read += STEP;
    const kind = groundAt(position.x, position.z);
    const depth = bottom(seabedAt(position.x, position.z, here, here.out), kind, read);
    floor.push({ way: read, depth, kind });
    const strength = echoAt(fish.distance, fish.circled ? LAP_REACH : upgrades.reach);
    if (strength > 0) {
      const { look, top, belly } = cloud(fish, strength, depth, read, STEP, dots, columns);
      nextSpeck -= STEP * (0.4 + 0.6 * strength);
      if (nextSpeck <= 0) {
        nextSpeck = look.specks * (0.6 + 0.8 * Math.random());
        specks.push({ way: read, depth: top + Math.random() * (belly - top), size: 0.6 + 0.9 * Math.random(), strong: look.mass > CLOUDS.ralo.mass && strength > 0.6 && Math.random() < 0.6 });
      }
    }
    nextStray -= STEP * (passing ? 3 : 1);
    if (nextStray <= 0) { // peixe solto, que não é cardume
      nextStray = 25 + 40 * Math.random();
      if (depth > 5) specks.push({ way: read, depth: 2 + Math.random() * (depth - 4), size: 0.4 + 0.3 * Math.random(), strong: false });
    }
    if (Math.random() < 0.6) dots.push({ way: read, depth: Math.random() * depth, color: 'rgba(120, 180, 230, .35)', big: false }); // ruído
  }

  function trim() {
    const old = way - SPAN - 6;
    while (floor.length > 2 && floor[1].way < old) floor.shift();
    if (dots.length && dots[0].way < old - 10) dots = dots.filter((dot) => dot.way > old);
    if (columns.length && columns[0].way < old - 10) columns = columns.filter((column) => column.way > old);
    if (specks.length && specks[0].way < old - 10) specks = specks.filter((speck) => speck.way > old);
  }

  function draw(fish, strength, depth) {
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    if (!width) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const right = width - NOW;
    const toX = (at) => right - ((way - at) / SPAN) * right;
    const top = 3;
    const toY = (m) => top + (m / scale) * (height - top);

    const water = ctx.createLinearGradient(0, 0, 0, height);
    water.addColorStop(0, '#06265c');
    water.addColorStop(1, '#020c24');
    ctx.fillStyle = water;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(150, 205, 255, .6)'; // a superfície
    ctx.fillRect(0, top - 1, width, 1);
    ctx.fillStyle = 'rgba(90, 160, 230, .16)';
    for (let m = 10; m < scale - 2; m += 10) ctx.fillRect(0, toY(m), width, 1);

    const wide = (STEP / SPAN) * right + 0.6;
    for (const column of columns) slice(toX(column.way) - wide, wide, toY, column);
    for (const dot of dots) paint(toX(dot.way), toY(dot.depth), dot);
    for (const speck of specks) blot(toX(speck.way), toY(speck.depth), speck);
    // A faixa do agora: mexe sempre, mesmo com a arte parada.
    if (strength > 0) {
      const [live, now] = [[], []];
      cloud(fish, strength, depth, way, 1, live, now);
      for (const column of now) slice(right, NOW, toY, column);
      for (const dot of live) paint(right + Math.random() * NOW, toY(dot.depth), dot);
    }

    // O fundo: claro na linha, mais escuro para baixo.
    ctx.beginPath();
    for (const { way: at, depth: m } of floor) ctx.lineTo(toX(at), toY(m));
    ctx.lineTo(width, toY(depth));
    ctx.lineTo(width, height);
    ctx.lineTo(toX(floor[0].way), height);
    ctx.closePath();
    const sand = ctx.createLinearGradient(0, toY(depth * 0.9), 0, height);
    sand.addColorStop(0, '#e8862a');
    sand.addColorStop(0.5, '#b9590f');
    sand.addColorStop(1, '#6d2f08');
    ctx.fillStyle = sand;
    ctx.fill();
    drawFloor(toX, toY, width, depth);

  }

  /** Uma fatia da mancha: as cores umas dentro das outras, a mais quente no meio. */
  function slice(x, wide, toY, { middle, half, body, least, sea, thick, layers }) {
    const [surface, ground] = [toY(0) + 1, toY(sea) - 1];
    const tall = Math.max(toY(half) - toY(0), least) * body;
    layers.forEach((color, i) => {
      const part = tall * (1 - i / layers.length);
      const [up, down] = [Math.max(surface, toY(middle) - part), Math.min(ground, toY(middle) + part)];
      ctx.globalAlpha = thick * (i ? 0.85 : 0.6);
      ctx.fillStyle = color;
      if (down > up) ctx.fillRect(x, up, wide, down - up);
    });
    ctx.globalAlpha = 1;
  }

  /** Uma manchinha solta. */
  function blot(x, y, { size, strong }) {
    ctx.beginPath();
    ctx.ellipse(x, y, 5.5 * size, 2.4 * size, 0, 0, 2 * Math.PI);
    ctx.fillStyle = strong ? ORANGE : GREEN;
    ctx.fill();
  }

  function paint(x, y, { color, big }) {
    ctx.fillStyle = color;
    const size = big ? 1.7 : 1.1;
    ctx.fillRect(x, y, size, size);
  }

  /** A linha do fundo, com o traço de cada dureza; em pedra e misto, o segundo eco. */
  function drawFloor(toX, toY, width, depth) {
    const now = { way: way + SPAN, depth, kind: floor.at(-1).kind };
    for (let i = 1; i <= floor.length; i++) {
      const [a, b] = [floor[i - 1], floor[i] ?? now];
      const { thick, color } = FLOORS[b.kind];
      const line = (down) => {
        ctx.beginPath();
        ctx.moveTo(toX(a.way), toY(a.depth * down));
        ctx.lineTo(b === now ? width : toX(b.way), toY(b.depth * down));
        ctx.stroke();
      };
      ctx.strokeStyle = color;
      ctx.lineWidth = thick;
      line(1);
      if (b.kind < MIXED) continue;
      ctx.globalAlpha = b.kind === ROCK ? 0.6 : 0.25;
      line(SECOND);
      ctx.globalAlpha = 1;
    }
  }

  return {
    /** A sonda marca peixe: há peixe por baixo ou mesmo ao lado. */
    get marks() { return marks; },
    /** O cardume mudou de sítio. */
    forget() {
      certain = 0;
      marks = false;
    },
    /** fish: o que está mais perto, { distance, top, belly, scattered, boxes, alarm, circled }; boxes: as que o lanço pode apanhar; alarm: quanto está assustado; circled: a arte anda à volta dele, a arrear; top e belly: m do cimo e do fundo do cardume. passing: há uma luz a chamar peixe, e passa mais do solto. */
    update(dt, position, fish, passing) {
      if (!floor.length) { // a sonda já vinha ligada
        const kind = groundAt(position.x, position.z);
        const depth = seabedAt(position.x, position.z, here, here.out);
        for (let at = -SPAN - 6; at <= 0; at += STEP) floor.push({ way: at, depth: bottom(depth, kind, at), kind });
      }
      const moved = last ? Math.hypot(position.x - last.x, position.z - last.z) : 0;
      last = { x: position.x, z: position.z };
      if (moved > IDLE && moved < JUMP) way += moved;
      while (read + STEP <= way) step(position, fish, passing);
      trim();

      const strength = echoAt(fish.distance, fish.circled ? LAP_REACH : upgrades.reach);
      certain = Math.max(0, Math.min(1, certain + (strength > 0 ? (dt * strength) / SURE : -dt / FADE)));
      if (certain >= 1) marks = true;
      else if (certain === 0) marks = false;

      since += dt;
      if (since < REFRESH) return;
      const deepest = Math.max(...floor.map(({ depth }) => depth));
      scale += (Math.max(LEAST, deepest * MARGIN) - scale) * Math.min(1, since * 2);
      since = 0;
      // O número é o do fundo desenhado à direita.
      const { depth } = floor.at(-1);
      setText(depthText, `${Math.round(depth)} m`);
      draw(fish, strength, depth);
    },
  };
}
