// Mini-mapa: carta da costa em milhas verdadeiras. Norte sempre para cima; a costa fica a leste, à direita.
// Mostra 8 milhas de largura e abre aos poucos com a distância, para a costa e a arte caberem sempre.
import { MILE } from './scale.js';
import { createTrack } from './track.js';

const REFRESH = 0.1;     // s entre desenhos
const WIDTH = 8;         // milhas de largura, junto à costa
const REACH = 0.58;      // parte do mapa que pode haver entre a arte e a costa
const SPREAD = 0.7;      // o mesmo, de norte a sul, entre a arte e a boia
const SHORE = 0.8;       // onde fica a beira, da esquerda para a direita
const GRID = 2;          // milhas de cada quadrado e da barra
const DOT = 4;           // px entre pontos do rasto
const NEAR = 260;        // m a que ainda se mostram a boia e as cubas à volta da arte
const [RING, SPAN] = [11, 22]; // px da arte a que ficam: o mais perto, e quanto mais longe. Vê-se a cuba a afastar-se com a corrente
const CLOSE = 5;         // o mesmo para a boia de amarração, para não sair do mapa pelo lado da terra
const MOORED = 12;       // m da boia: mais perto, a arte está em cima dela
const COLORS = { sea: '#0b3f6b', grid: 'rgba(255, 255, 255, .13)', shallow: '#1b7f96', foam: '#e8f6f5', sand: '#e3c48d', green: '#5d7a34', bush: '#3f5c22', boat: '#e0261c', buoy: '#ef6a1f', light: '#fff1b0', calling: '#5fd38a' };

/** Recorte da costa: milhas para leste, a esta distância para norte da boia. Na boia é 0. */
const bend = (z) => 0.38 * (Math.sin(z * 0.8 + 2.2) - Math.sin(2.2)) + 0.13 * (Math.sin(z * 2.3 + 1) - Math.sin(1));

/** buoy: a boia da arte, { x, z }. shore: x da beira da água. */
export function createMinimap({ buoy, shore }) {
  const canvas = document.getElementById('minimap');
  const ctx = canvas.getContext('2d');
  const track = createTrack(buoy, shore);
  let elapsed = REFRESH;

  /** Ajusta a resolução ao tamanho no ecrã e devolve o lado em píxeis CSS. */
  function fit() {
    const size = canvas.clientWidth;
    const ratio = window.devicePixelRatio || 1;
    const pixels = Math.round(size * ratio);
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return size;
  }

  function dot(x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }

  /** Quadrados de 2 milhas, presos ao mar: andam com ele. */
  function drawGrid(size, scale, toX, toY) {
    ctx.beginPath();
    for (let x = toX(0) % (GRID * scale); x < size; x += GRID * scale) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
    }
    for (let y = toY(0) % (GRID * scale); y < size; y += GRID * scale) {
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
    }
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  /** A terra, do mar para dentro: água baixa, espuma, areia e verde. */
  function drawCoast(size, scale, toX, toY) {
    const line = [];
    for (let y = -4; y <= size + 4; y += 2) line.push([toX(track.beach + bend((toY(0) - y) / scale)), y]);
    const land = (inland, color, ripple = 0) => {
      ctx.beginPath();
      line.forEach(([x, y]) => ctx.lineTo(x + inland + ripple * Math.sin(y * 0.45), y));
      ctx.lineTo(size + 20, size + 4);
      ctx.lineTo(size + 20, -4);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    ctx.globalAlpha = 0.45;
    land(-7, COLORS.shallow);
    land(-4, COLORS.shallow);
    ctx.globalAlpha = 1;
    land(-1.2, COLORS.foam, 0.5);
    land(0, COLORS.sand);
    land(size * 0.095, COLORS.green, 1.2);
    for (let y = 3; y < size; y += 7) dot(toX(track.beach + bend((toY(0) - y) / scale)) + size * 0.14 + 3 * Math.sin(y), y, 2, COLORS.bush);
  }

  /** Pontinhos sempre à mesma distância uns dos outros, seja qual for a escala. */
  function drawTrail(toX, toY) {
    const points = [...track.trail, track.at];
    let left = DOT;
    for (let i = points.length - 1; i > 0; i--) {
      const [ax, ay, bx, by] = [toX(points[i].x), toY(points[i].z), toX(points[i - 1].x), toY(points[i - 1].z)];
      const length = Math.hypot(bx - ax, by - ay);
      for (; left <= length; left += DOT) dot(ax + ((bx - ax) * left) / length, ay + ((by - ay) * left) / length, 0.9, '#fff');
      left -= length;
    }
  }

  function drawBoat(x, y, heading) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.moveTo(0, -9.5);
    ctx.lineTo(6.5, 7);
    ctx.lineTo(0, 3.8);
    ctx.lineTo(-6.5, 7);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.fillStyle = COLORS.boat;
    ctx.fill();
    ctx.restore();
  }

  /** O que está a poucos metros cabe todo debaixo da seta: fica à volta dela, no lado certo. */
  function around(x, y, dx, dz, span = SPAN) {
    const metres = Math.hypot(dx, dz);
    const radius = RING + span * Math.min(1, metres / NEAR);
    return [x + (dx / metres) * radius, y - (dz / metres) * radius];
  }

  function write(text, x, y, size = 9) {
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(6, 30, 52, .75)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(text, x, y);
  }

  /** 0 a 2 milhas, com o tamanho verdadeiro. */
  function drawScale(size, scale) {
    const [x, y, length] = [6, size - 6, GRID * scale];
    ctx.beginPath();
    ctx.moveTo(x, y - 3);
    ctx.lineTo(x, y);
    ctx.lineTo(x + length, y);
    ctx.lineTo(x + length, y - 3);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.textAlign = 'left';
    write('0', x - 2, y - 8, 8);
    write(size < 84 ? '2' : '2 milhas', x + Math.max(length - 4, 5), y - 8, 8); // no mapa pequeno não cabe a palavra
    ctx.textAlign = 'center';
  }

  return {
    /** Milhas a norte da boia; a sul, negativas. */
    get at() { return track.at; },
    get north() { return track.at.z; },
    /** lights: as cubas que estão no mar com a luz; calling: a que já tem muito peixe. voyage: a viagem, só para ler. pushed: milhas que a corrente levou a arte. */
    update(dt, boat, lights = [], calling = null, voyage = null, pushed = null) {
      track.update(boat.position, voyage, pushed);
      elapsed += dt;
      if (elapsed < REFRESH) return;
      elapsed = 0;

      const size = fit();
      const { at, beach } = track;
      const width = Math.max(WIDTH, (beach - at.x) / REACH, Math.abs(at.z) / SPREAD);
      const scale = size / width;
      const toX = (x) => size * SHORE + (x - beach) * scale;
      const toY = (z) => size / 2 - (z - at.z / 2) * scale;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = COLORS.sea;
      ctx.fillRect(0, 0, size, size);
      drawGrid(size, scale, toX, toY);
      drawCoast(size, scale, toX, toY);
      drawTrail(toX, toY);
      write('N', size / 2, 7);
      write('S', size / 2, size - 6);
      write('E', size - 6, size / 2);
      write('O', 7, size / 2);
      drawScale(size, scale);

      // Junto à boia está a metros da areia: a seta desenha-se na água, e não em cima da terra, com lugar para a boia entre as duas.
      const away = voyage?.leg ? { x: -at.x * MILE, z: -at.z * MILE } : { x: buoy.x - boat.position.x, z: buoy.z - boat.position.z };
      const metres = Math.hypot(away.x, away.z);
      const room = metres > MOORED ? 12 * Math.max(0, 1 - metres / (GRID * MILE)) : 0;
      const [x, y] = [Math.min(toX(at.x), toX(beach + bend(at.z)) - 9 - room), toY(at.z)];
      drawBoat(x, y, boat.heading);
      // A boia de amarração: longe, no lugar dela; perto, à volta da seta.
      if (metres > MOORED) {
        const spot = [Math.min(toX(0), toX(beach + bend(0)) - 3), toY(0)];
        const [bx, by] = Math.hypot(spot[0] - x, spot[1] - y) > RING + CLOSE ? spot : around(x, y, away.x, away.z, CLOSE);
        dot(bx, by, 4.6, '#fff');
        dot(bx, by, 3.3, COLORS.buoy);
      }
      for (const light of lights) {
        const [lx, ly] = around(x, y, light.x - boat.position.x, light.z - boat.position.z);
        dot(lx, ly, 4.5, 'rgba(6, 30, 52, .75)');
        dot(lx, ly, 3.4, light === calling ? COLORS.calling : COLORS.light);
      }
    },
  };
}
