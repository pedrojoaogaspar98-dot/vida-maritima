// Sonda: fundura, temperatura da água, fundo do mar e ecos de peixe a passar da direita para a esquerda.
// Não diz nada por palavras: só mostra o sinal, mais forte ou mais fraco.
// Dá uma leitura nova de poucos em poucos segundos e entre elas fica parada, para dar tempo de a ler. Ao chegar perto do peixe os ecos passam de verde a laranja; por cima dele são vermelhos, grossos e juntos.
import { here } from './bases.js';
import { MIXED, ROCK, groundAt } from './ground.js';
import { seabedAt } from './shoal.js';

const SPAN = 24;        // s que cabem no ecrã da sonda: seis leituras
const READ = 4;         // s entre leituras
const SLIDE = 0.35;     // s que o ecrã demora a andar para a leitura nova
const SLOW = SPAN / 13; // quanto se alargam os ecos e o recorte do fundo, para a mancha não encolher
const SCALES = [30, 60]; // m no fundo do ecrã, conforme a fundura
const CHANGE = [25, 28]; // m a que muda para a escala menor e para a maior
const ARC = { lone: 14, shoal: 9 }; // px, meia largura de um arco: peixe solto e peixe do cardume
const APART = { lone: 3.2, shoal: 1.8 }; // quanto se afastam os ecos, para se verem os arcos
const LAP_REACH = 50;   // m a que apanha peixe durante a volta: ao centro do cerco dá sinal fraco; por baixo da rede, forte; longe, nada
const SURE = 1.6;       // s por cima do cardume até se ter a certeza; ao lado, mais
// Como se vê cada fundo, do lodo à pedra: aspereza em m, traço e cor. A pedra devolve um segundo eco, mais abaixo.
const FLOORS = [
  { rough: 0.15, thick: 1.5, color: '#b9853a' },
  { rough: 0.35, thick: 3, color: '#ffc43a' },
  { rough: 0.9, thick: 4, color: '#ff9a3a' },
  { rough: 1.8, thick: 5.5, color: '#ff5a2e' },
];
const SECOND = 1.22;    // fundura do segundo eco, comparada com a do primeiro
const LOOSE = 2;         // quanto o cardume se abre quando está assustado
const FADE = 8;         // s sem eco até deixar de marcar

const $ = (id) => document.getElementById(id);
const setText = (element, text) => { if (element.textContent !== text) element.textContent = text; };

/** Cor do eco, do fraco ao forte. */
const colorOf = (strength) => (strength < 0.3 ? '#46e05a' : strength < 0.6 ? '#ffa52e' : '#ff3b22');

/** Força do eco: 0 longe do peixe, 1 em cima dele. reach: m a que a sonda ainda apanha peixe. */
/** Tempo entre ecos: menos com muito peixe e bem junto, mais com pouco e aberto. */
const crowd = ({ boxes, compact }) => Math.max(0.6, 1.7 - boxes / 48) * (1.6 - 0.75 * compact);
const echoAt = (distance, reach) => Math.max(0, Math.min(1, 1 - (distance - 8) / (reach - 8)));

/** upgrades.reach: só apanha o que está quase por baixo da arte. */
export function createSonar(upgrades) {
  const canvas = $('sonar-screen');
  const ctx = canvas.getContext('2d');
  const [depthText, waterText] = [$('sonar-depth'), $('sonar-water')];
  const floor = [];    // { time, depth, kind }
  const echoes = [];   // { time, depth, size, thick, color }
  let time = 0;
  let elapsed = READ;  // s desde a última leitura; a primeira é logo
  let [from, shown] = [0, 0]; // hora da leitura anterior e da que está no ecrã
  let wide = null;     // está na escala maior
  let scale = SCALES[0]; // m no fundo do ecrã
  let drawnWidth = 0;
  let nextEcho = 0;
  let nextStray = 2;
  let certain = 0;     // 0 a 1: quanto os ecos já mostram que é cardume
  let marks = false;

  function record(dt, position, fish, passing) {
    time += dt;
    const depth = seabedAt(position.x, position.z, here, here.out);
    const kind = groundAt(position.x, position.z);
    if (!floor.length) for (let t = SPAN + READ; t > 0; t -= 0.1 * SLOW) floor.push({ time: time - t, depth: depth + 0.25 * Math.sin((t * 9) / SLOW), kind }); // a sonda já vinha ligada
    if (time - floor[floor.length - 1].time > 0.09 * SLOW) {
      const rough = FLOORS[kind].rough * (0.55 * Math.sin((time * 9) / SLOW) + 0.45 * Math.sin((time * 23) / SLOW));
      floor.push({ time, depth: depth + rough, kind });
    }
    const strength = echoAt(fish.distance, fish.circled ? LAP_REACH : upgrades.reach);
    certain = Math.max(0, Math.min(1, certain + (strength > 0 ? (dt * strength) / SURE : -dt / FADE)));
    if (certain >= 1) marks = true;
    else if (certain === 0) marks = false;
    nextEcho -= dt;
    if (strength > 0 && nextEcho <= 0) {
      // O cardume faz uma mancha cerrada; o peixe espalhado, ecos soltos em várias funduras.
      // Vai do cimo até onde o peixe desce: vê-se se a rede lhe chega.
      const [top, belly] = [Math.max(1.5, fish.scattered ? 2 : fish.top - 1.5), Math.max(fish.top + 1, fish.belly)];
      // Alta ou baixa, a mancha é igualmente junta; quanto mais peixe e mais unido, mais cerrada.
      const packed = fish.scattered ? 1 : Math.max(0.35, Math.min(1, 9 / (belly - top))) * crowd(fish) * (1 + LOOSE * (fish.alarm ?? 0));
      nextEcho = ((fish.scattered ? 0.2 : 0.06) + 1.1 * (1 - strength) ** 2) * packed * SLOW * (fish.scattered ? APART.lone : APART.shoal);
      echoes.push({
        time,
        depth: Math.min(depth - 1, top + Math.random() * (belly - top)),
        size: 0.7 + 0.4 * Math.random() + 0.3 * strength,
        thick: (fish.scattered ? 3 : 2) + strength,
        lone: Boolean(fish.scattered),
        color: colorOf(strength + 0.25 * (Math.random() - 0.5)),
      });
    }
    // Peixe solto, que não é cardume.
    nextStray -= dt;
    if (nextStray <= 0) {
      nextStray = (3 + Math.random() * 5) * SLOW * (passing ? 0.3 : 1);
      if (depth > 5) echoes.push({ time, depth: 2 + Math.random() * (depth - 4), size: 1.1, thick: 3.5, lone: true, color: '#35c94f' });
    }
    while (floor.length > 2 && time - floor[1].time > SPAN + READ) floor.shift();
    while (echoes.length && time - echoes[0].time > SPAN + READ + 1) echoes.shift();
    return depth;
  }

  /** now: hora que fica à direita do ecrã. */
  function draw(now) {
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    drawnWidth = width;
    if (!width) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const toX = (t) => width - ((now - t) / SPAN) * width;
    const toY = (depth) => (depth / scale) * height;

    const water = ctx.createLinearGradient(0, 0, 0, height);
    water.addColorStop(0, '#0b2f6b');
    water.addColorStop(1, '#041331');
    ctx.fillStyle = water;
    ctx.fillRect(0, 0, width, height);

    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(90, 160, 230, .22)';
    const step = wide ? 20 : 10;
    for (let depth = step; depth < scale - 2; depth += step) {
      ctx.beginPath();
      ctx.moveTo(0, toY(depth));
      ctx.lineTo(width, toY(depth));
      ctx.stroke();
    }

    drawEchoes(false, toX, toY);
    if (floor.length > 1) {
      ctx.beginPath();
      floor.forEach(({ time: at, depth }, i) => (i ? ctx.lineTo(toX(at), toY(depth)) : ctx.moveTo(toX(at), toY(depth))));
      ctx.lineTo(width, toY(floor[floor.length - 1].depth));
      ctx.lineTo(width, height);
      ctx.lineTo(toX(floor[0].time), height);
      ctx.closePath();
      const sand = ctx.createLinearGradient(0, height * 0.2, 0, height);
      sand.addColorStop(0, '#c9741a');
      sand.addColorStop(1, '#3a1c08');
      ctx.fillStyle = sand;
      ctx.fill();
      drawFloor(toX, toY);
    }
    drawEchoes(true, toX, toY);
  }

  /** Os arcos. O cardume fica por trás do fundo, que nunca se tapa; o peixe solto, por cima, para se ver inteiro. */
  function drawEchoes(solo, toX, toY) {
    ctx.lineCap = 'round';
    for (const { time: at, depth, size, thick, lone, color } of echoes) {
      if (lone !== solo) continue;
      const wing = lone ? ARC.lone : ARC.shoal;
      const [x, y, r] = [toX(at), Math.max(wing, toY(depth)), wing * size];
      ctx.beginPath();
      ctx.moveTo(x - r, y + r * 0.7);
      ctx.quadraticCurveTo(x, y - r * 0.8, x + r, y + r * 0.7);
      ctx.strokeStyle = '#061c3f'; // um contorno escuro separa cada arco do vizinho
      ctx.lineWidth = thick + 2;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = thick;
      ctx.stroke();
    }
  }

  /** O fundo, com o traço de cada dureza; em pedra e misto, o segundo eco. */
  function drawFloor(toX, toY) {
    for (let i = 1; i < floor.length; i++) {
      const [a, b] = [floor[i - 1], floor[i]];
      const { thick, color } = FLOORS[b.kind];
      const line = (down) => {
        ctx.beginPath();
        ctx.moveTo(toX(a.time), toY(a.depth * down));
        ctx.lineTo(toX(b.time), toY(b.depth * down));
        ctx.stroke();
      };
      ctx.strokeStyle = color;
      ctx.lineWidth = thick;
      line(1);
      if (b.kind < MIXED) continue;
      ctx.globalAlpha = b.kind === ROCK ? 0.75 : 0.35;
      ctx.lineWidth = thick * 0.6;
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
    /** fish: o que está mais perto, { distance, top, belly, scattered, boxes, compact, alarm, circled }; alarm: quanto está assustado; circled: a arte anda à volta dele, a arrear; top e belly: m do cimo e do fundo do cardume. passing: há uma luz a chamar peixe, e passa mais do solto. */
    update(dt, position, fish, passing) {
      const depth = record(dt, position, fish, passing);
      const sliding = elapsed < SLIDE;
      elapsed += dt;
      if (elapsed >= READ) {
        elapsed = 0;
        [from, shown] = [shown, time];
        wide = depth > CHANGE[wide ? 0 : 1];
        scale = SCALES[wide ? 1 : 0];
        setText(depthText, `${Math.round(depth)} m`);
        setText(waterText, `${Math.round(26 - depth * 0.12)} °C`);
      }
      // Fora disso só se volta a desenhar se o ecrã mudou de tamanho.
      if (sliding || elapsed === 0 || canvas.clientWidth !== drawnWidth) draw(from + (shown - from) * Math.min(1, elapsed / SLIDE));
    },
  };
}
