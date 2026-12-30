// Sonda: fundura, temperatura da água, fundo do mar e o peixe que passou por baixo da arte. À direita é o agora; o resto é o que já ficou para trás.
// Rola com o andamento da arte: parada, não rola. Não diz nada por palavras.
// A nuvem mostra o que o lanço pode dar: a cor e a densidade vêm da quantidade de peixe (ver yield.js). Ao lado do cardume é mais rala, mas da mesma cor.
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
const MARGIN = 1.16;    // o fundo do ecrã fica esta parte abaixo do fundo do mar
const LEAST = 34;       // m, no mínimo, de cima a baixo
const LAP_REACH = 50;   // m a que apanha peixe durante a volta: ao centro do cerco dá sinal fraco; por baixo da rede, forte; longe, nada
const SURE = 1.6;       // s por cima do cardume até se ter a certeza; ao lado, mais
const FADE = 8;         // s sem eco até deixar de marcar
const LOOSE = 0.6;      // parte dos pontos que se perde com o cardume assustado
const [GREEN, LIME, YELLOW, ORANGE] = ['#2fe04a', '#9be83a', '#ffe23a', '#ff8a2e'];
// A nuvem de cada escalão: pontos por metro de caminho, metros entre arcos e que parte é de cada cor; core: o miolo, só amarelo e laranja.
const CLOUDS = {
  solto: { dots: 0, arcs: 9, colors: [GREEN] },
  ralo: { dots: 9, arcs: 26, colors: [GREEN, GREEN, '#22b83c'] },
  medio: { dots: 24, arcs: 22, colors: [GREEN, GREEN, LIME, YELLOW] },
  denso: { dots: 46, arcs: 18, colors: [GREEN, LIME, YELLOW], core: [YELLOW, YELLOW, ORANGE] },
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
  const [depthText, waterText] = [$('sonar-depth'), $('sonar-water')];
  const floor = [];    // { way, depth, kind }
  let dots = [];       // { way, depth, color, big }: a nuvem e o ruído
  let arcs = [];       // { way, depth, size, strong }
  let way = 0;         // m andados
  let read = 0;        // até onde já se leu
  let last = null;
  let scale = LEAST;   // m de cima a baixo do ecrã
  let since = REFRESH;
  let nextArc = 4;     // m até ao próximo arco do cardume
  let nextStray = 12;  // e até ao próximo peixe solto
  let certain = 0;     // 0 a 1: quanto os ecos já mostram que é cardume
  let marks = false;

  /** O fundo neste metro do caminho, com a aspereza dele. */
  const bottom = (depth, kind, at) => depth + FLOORS[kind].rough * (0.5 * Math.sin(at * 0.9) + 0.3 * Math.sin(at * 2.3 + 1) + 0.2 * Math.sin(at * 5.1));

  /** Os pontos deste troço de m metros. */
  function cloud(fish, strength, depth, at, m, out) {
    const look = CLOUDS[tierOf(fish)];
    const [top, belly] = [Math.max(1.2, fish.top), Math.min(depth - 0.5, Math.max(fish.top + 2, fish.belly))];
    const half = (belly - top) / 2;
    const middle = top + half + 0.25 * half * Math.sin(at * 0.16); // a nuvem ondula
    const thick = strength ** 0.7 * (1 - LOOSE * (fish.alarm ?? 0)) * (0.75 + 0.25 * Math.sin(at * 0.37 + 2));
    let count = look.dots * thick * m;
    count = Math.floor(count) + (Math.random() < count % 1 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const off = bell();
      const core = look.core && Math.abs(off) < 0.42;
      out.push({ way: at - Math.random() * m, depth: Math.max(0.8, Math.min(depth - 0.4, middle + off * half)), color: pick(core ? look.core : look.colors), big: Math.random() < 0.25 });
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
      const { look, top, belly } = cloud(fish, strength, depth, read, STEP, dots);
      nextArc -= STEP * (0.4 + 0.6 * strength);
      if (nextArc <= 0) {
        nextArc = look.arcs * (0.6 + 0.8 * Math.random());
        arcs.push({ way: read, depth: top + Math.random() * (belly - top), size: 0.6 + 0.9 * Math.random(), strong: look.dots > CLOUDS.ralo.dots && strength > 0.6 && Math.random() < 0.6 });
      }
    }
    nextStray -= STEP * (passing ? 3 : 1);
    if (nextStray <= 0) { // peixe solto, que não é cardume
      nextStray = 25 + 40 * Math.random();
      if (depth > 5) arcs.push({ way: read, depth: 2 + Math.random() * (depth - 4), size: 0.4 + 0.3 * Math.random(), strong: false });
    }
    if (Math.random() < 0.6) dots.push({ way: read, depth: Math.random() * depth, color: 'rgba(120, 180, 230, .35)', big: false }); // ruído
  }

  function trim() {
    const old = way - SPAN - 6;
    while (floor.length > 2 && floor[1].way < old) floor.shift();
    if (dots.length && dots[0].way < old - 10) dots = dots.filter((dot) => dot.way > old);
    if (arcs.length && arcs[0].way < old - 10) arcs = arcs.filter((arc) => arc.way > old);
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

    for (const dot of dots) paint(toX(dot.way), toY(dot.depth), dot);
    // A faixa do agora: mexe sempre, mesmo com a arte parada.
    if (strength > 0) {
      const live = [];
      cloud(fish, strength, depth, way, 3, live);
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
    sand.addColorStop(0, '#b35c14');
    sand.addColorStop(0.35, '#6d340c');
    sand.addColorStop(1, '#241004');
    ctx.fillStyle = sand;
    ctx.fill();
    drawFloor(toX, toY, width, depth);

    ctx.lineCap = 'round';
    for (const { way: at, depth: m, size, strong } of arcs) {
      const r = 13 * size;
      const [x, y] = [toX(at), Math.max(r, toY(m))];
      ctx.beginPath();
      ctx.moveTo(x - r, y + r * 0.6);
      ctx.quadraticCurveTo(x, y - r * 0.9, x + r, y + r * 0.6);
      ctx.lineWidth = 1.4 + 1.8 * size;
      if (strong) {
        const heat = ctx.createLinearGradient(x - r, 0, x + r, 0);
        heat.addColorStop(0, YELLOW);
        heat.addColorStop(0.5, '#ffb52e');
        heat.addColorStop(1, '#ff4326');
        ctx.strokeStyle = heat;
      } else ctx.strokeStyle = GREEN;
      ctx.stroke();
    }
    drawScale(width, height, toY);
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

  /** 10, 20, 30... à direita, discreta. */
  function drawScale(width, height, toY) {
    ctx.font = '600 8px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(2, 12, 36, .8)';
    ctx.fillStyle = 'rgba(175, 210, 245, .9)';
    const last = Math.floor((scale - 2) / 10) * 10;
    for (let m = 10; m <= last; m += 10) {
      const text = m === last ? `${m} m` : `${m}`;
      ctx.strokeText(text, width - NOW - 4, toY(m));
      ctx.fillText(text, width - NOW - 4, toY(m));
      ctx.fillRect(width - NOW - 2, toY(m) - 0.5, 4, 1);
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
      setText(waterText, `${Math.round(26 - depth * 0.12)} °C`);
      draw(fish, strength, depth);
    },
  };
}
