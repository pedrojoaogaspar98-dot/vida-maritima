// Sonda: uma faixa fina em baixo, de água escura, com o fundo do mar numa risca laranja só na base e, por cima, o peixe que passou por baixo da arte, em manchas difusas, nunca peixe a peixe. À direita é o agora.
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
const BED = 3.5;        // px que o fundo do mar ocupa, na base
const RISE = 2.5;       // px que ele sobe, no máximo, onde é mais baixo
const LEAST = 8;        // m, no mínimo, de cima até ao fundo
const SOFT = 11;        // px de largura de cada fatia da mancha: as vizinhas misturam-se
const LAP_REACH = 50;   // m a que apanha peixe durante a volta: ao centro do cerco dá sinal fraco; por baixo da rede, forte; longe, nada
const SURE = 1.6;       // s por cima do cardume até se ter a certeza; ao lado, mais
const BLUR = 0.35;      // parte da mancha que ainda se vê com a leitura no mínimo
const GAPS = 0.5;       // e quantas falhas ela ganha
const FADE = 8;         // s sem eco até deixar de marcar
const LOOSE = 0.6;      // parte dos pontos que se perde com o cardume assustado
const [GREEN, LIME, YELLOW, ORANGE, RED] = ['#2fe04a', '#b4ec3a', '#ffe23a', '#ff9a2e', '#ff4326'];
// A mancha de cada escalão: mass, que parte da altura do cardume é cheia; thick, quanto tapa; holes, que parte tem falhas; layers, as cores de fora para dentro;
// least, px do meio à beira, no mínimo, para a quantidade se ver numa faixa tão fina. No peixe espalhado há só manchinhas soltas, uma a cada tantos metros (specks).
const CLOUDS = {
  solto: { mass: 0, least: 0, thick: 0, holes: 1, specks: 9, layers: [GREEN] },
  ralo: { mass: 0.45, least: 3, thick: 0.4, holes: 0.4, specks: 26, layers: [GREEN] },
  medio: { mass: 0.75, least: 5, thick: 0.75, holes: 0.12, specks: 22, layers: [GREEN, LIME, YELLOW] },
  denso: { mass: 1, least: 8, thick: 0.95, holes: 0, specks: 18, layers: [GREEN, YELLOW, ORANGE, RED] },
};
// Como se vê cada fundo, do lodo à pedra: aspereza e traço em px, e cor. A pedra devolve um segundo eco, por baixo.
const FLOORS = [
  { rough: 0.3, thick: 1, color: '#8a5a24' },
  { rough: 0.5, thick: 1.4, color: '#f0962e' },
  { rough: 1.6, thick: 1.8, color: '#ff7a2a' },
  { rough: 3, thick: 2.2, color: '#ff4a26' },
];
const SECOND = 3;       // px do primeiro ao segundo eco

const $ = (id) => document.getElementById(id);
const setText = (element, text) => { if (element.textContent !== text) element.textContent = text; };
/** Um borrão redondo desta cor, que se desfaz para fora. */
function softSpot(color) {
  const spot = document.createElement('canvas');
  spot.width = spot.height = 32;
  const ctx = spot.getContext('2d');
  const fade = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  [[0, 'ff'], [0.35, 'c0'], [0.7, '48'], [1, '00']].forEach(([at, alpha]) => fade.addColorStop(at, color + alpha));
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 32, 32);
  return spot;
}
/** Força do eco: 0 longe do peixe, 1 em cima dele. reach: m a que a sonda ainda apanha peixe. */
const echoAt = (distance, reach) => Math.max(0, Math.min(1, 1 - (distance - 8) / (reach - 8)));

/** upgrades.reach: só apanha o que está quase por baixo da arte. */
export function createSonar(upgrades) {
  const canvas = $('sonar-screen');
  const ctx = canvas.getContext('2d');
  const depthText = $('sonar-depth');
  const spots = Object.fromEntries([GREEN, LIME, YELLOW, ORANGE, RED].map((color) => [color, softSpot(color)]));
  const floor = [];    // { way, depth, kind }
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
  let clarity = 1;     // quanto se lê, conforme o andamento (ver patrol.js)

  /** A aspereza do fundo neste metro do caminho, em px. */
  const bump = (kind, at) => FLOORS[kind].rough * (0.5 * Math.sin(at * 0.9) + 0.3 * Math.sin(at * 2.3 + 1) + 0.2 * Math.sin(at * 5.1));

  /** A fatia da mancha neste metro do caminho. */
  function cloud(fish, echo, depth, at, slices) {
    const strength = echo * (BLUR + (1 - BLUR) * clarity); // devagar, a mancha engrossa e fecha-se; depressa, fica rala e aos bocados
    const look = CLOUDS[tierOf(fish)];
    const [top, belly] = [Math.max(1.2, fish.top), Math.min(depth - 0.5, Math.max(fish.top + 2, fish.belly))];
    const half = (belly - top) / 2;
    const middle = top + half + 0.2 * half * Math.sin(at * 0.16); // ondula
    const packed = strength ** 0.6 * (1 - LOOSE * (fish.alarm ?? 0));
    const hole = 0.5 + 0.5 * Math.sin(at * 0.9 + 2 * Math.sin(at * 0.37)) < look.holes + GAPS * (1 - clarity);
    if (look.mass > 0 && !hole) {
      const ragged = 0.86 + 0.14 * Math.sin(at * 1.7) + 0.16 * (Math.random() - 0.5);
      slices.push({ way: at, middle, whole: half, half: half * look.mass, body: strength ** 1.1 * ragged, least: look.least, thick: look.thick * packed, layers: look.layers });
    }
    return { look, top, belly };
  }

  function step(position, fish, passing) {
    read += STEP;
    const kind = groundAt(position.x, position.z);
    const depth = seabedAt(position.x, position.z, here, here.out);
    floor.push({ way: read, depth, kind });
    const strength = echoAt(fish.distance, fish.circled ? LAP_REACH : upgrades.reach);
    if (strength > 0) {
      const { look, top, belly } = cloud(fish, strength, depth, read, columns);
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
  }

  function trim() {
    const old = way - SPAN - 6;
    while (floor.length > 2 && floor[1].way < old) floor.shift();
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
    const base = height - BED;
    const toY = (m) => top + (m / scale) * (base - top);
    /** O fundo fica sempre junto à base: só ondula um pouco com a fundura e com a dureza. */
    const bedAt = ({ way: at, depth: m, kind }) => Math.min(height - 1.5, base - Math.min(RISE, Math.max(0, base - toY(m))) - bump(kind, at));

    const water = ctx.createLinearGradient(0, 0, 0, height);
    water.addColorStop(0, '#05204a');
    water.addColorStop(1, '#020a1e');
    ctx.fillStyle = water;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(150, 205, 255, .3)'; // a superfície
    ctx.fillRect(0, top - 1, width, 1);

    for (const column of columns) slice(toX(column.way), toY, base, column);
    for (const speck of specks) blot(toX(speck.way), toY(speck.depth), speck);
    // A faixa do agora: mexe sempre, mesmo com a arte parada.
    if (strength > 0) {
      const now = [];
      cloud(fish, strength, depth, way, now);
      for (const column of now) for (let x = right; x < width; x += 2) slice(x, toY, base, column);
    }

    // O fundo: claro na linha, mais escuro para baixo.
    const line = floor.map((spot) => ({ x: toX(spot.way), y: bedAt(spot), kind: spot.kind }));
    line.push({ x: width, y: bedAt(floor.at(-1)), kind: floor.at(-1).kind });
    ctx.beginPath();
    for (const { x, y } of line) ctx.lineTo(x, y);
    ctx.lineTo(width, height);
    ctx.lineTo(line[0].x, height);
    ctx.closePath();
    const sand = ctx.createLinearGradient(0, base - RISE, 0, height);
    sand.addColorStop(0, '#e8862a');
    sand.addColorStop(1, '#8a430c');
    ctx.fillStyle = sand;
    ctx.fill();
    drawFloor(line);
  }

  /** Uma fatia da mancha: um véu a toda a altura do peixe e, dentro dele, as cores umas dentro das outras, a mais quente no meio. */
  function slice(x, toY, base, { middle, whole, half, body, least, thick, layers }) {
    const y = toY(middle);
    const smear = (color, tall, alpha) => {
      const [up, down] = [Math.max(3, y - tall), Math.min(base, y + tall)];
      if (down <= up) return;
      ctx.globalAlpha = alpha;
      ctx.drawImage(spots[color], x - SOFT / 2, up, SOFT, down - up);
    };
    const [tall, veil] = [(m) => (m / scale) * (base - 3), 1.7]; // a beira desfaz-se: por isso passa um pouco para fora
    smear(GREEN, Math.max(tall(whole), least) * veil, thick * 0.22);
    layers.forEach((color, i) => smear(color, Math.max(tall(half), least) * body * veil * (1 - i / layers.length), thick * (i ? 0.8 : 0.6)));
    ctx.globalAlpha = 1;
  }

  /** Uma manchinha solta, sem beira. */
  function blot(x, y, { size, strong }) {
    ctx.globalAlpha = 0.8;
    ctx.drawImage(spots[strong ? ORANGE : GREEN], x - 11 * size, y - 5 * size, 22 * size, 10 * size);
    ctx.globalAlpha = 1;
  }

  /** A linha do fundo, com o traço de cada dureza; em pedra e misto, o segundo eco. */
  function drawFloor(line) {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const { thick, color } = FLOORS[b.kind];
      const stroke = (down) => {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y + down);
        ctx.lineTo(b.x, b.y + down);
        ctx.stroke();
      };
      ctx.strokeStyle = color;
      ctx.lineWidth = thick;
      stroke(0);
      if (b.kind < MIXED) continue;
      ctx.globalAlpha = b.kind === ROCK ? 0.7 : 0.3;
      stroke(SECOND);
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
    /** fish: o que está mais perto, { distance, top, belly, scattered, boxes, alarm, circled }; boxes: as que o lanço pode apanhar; alarm: quanto está assustado; circled: a arte anda à volta dele, a arrear; top e belly: m do cimo e do fundo do cardume. passing: há uma luz a chamar peixe, e passa mais do solto. reading: quanto se lê a este andamento, de 0 a 1. */
    update(dt, position, fish, passing, reading = 1) {
      clarity = reading;
      if (!floor.length) { // a sonda já vinha ligada
        const kind = groundAt(position.x, position.z);
        const depth = seabedAt(position.x, position.z, here, here.out);
        for (let at = -SPAN - 6; at <= 0; at += STEP) floor.push({ way: at, depth, kind });
      }
      const moved = last ? Math.hypot(position.x - last.x, position.z - last.z) : 0;
      last = { x: position.x, z: position.z };
      if (moved > IDLE && moved < JUMP) way += moved;
      while (read + STEP <= way) step(position, fish, passing);
      trim();

      const strength = echoAt(fish.distance, fish.circled ? LAP_REACH : upgrades.reach);
      certain = Math.max(0, Math.min(1, certain + (strength > 0 ? (dt * strength * clarity) / SURE : -dt / FADE)));
      if (certain >= 1) marks = true;
      else if (certain === 0) marks = false;

      since += dt;
      if (since < REFRESH) return;
      const deepest = Math.max(...floor.map(({ depth }) => depth));
      scale += (Math.max(LEAST, deepest) - scale) * Math.min(1, since * 2);
      since = 0;
      // O número é o do fundo desenhado à direita.
      const { depth } = floor.at(-1);
      setText(depthText, `${Math.round(depth)} m`);
      draw(fish, strength, depth);
    },
  };
}
