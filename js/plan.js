// Plano do lanço visto de cima: rede, cardume, boia, arte, corrente e velocidade certa para largar.
import { RINGS } from './seine.js';

const REFRESH = 0.08;   // s
const VIEW = 131;       // m que cabem na altura
const KNOTS = 12;       // fim do mostrador

const $ = (id) => document.getElementById(id);
const setText = (element, text) => { if (element.textContent !== text) element.textContent = text; };

export function createPlan() {
  const canvas = $('plan-screen');
  const ctx = canvas.getContext('2d');
  const [netText, ringText, currentText] = ['plan-net', 'plan-rings', 'plan-current'].map($);
  let elapsed = 0;

  // Rede e argolas são as que o arguleiro conta.
  /** state: { seine, ringman, safa, shoal, boat, start: { x, z, heading, radius }, current: { x, z, knots }, best: [min, max] nós } */
  return {
    update(dt, { pulls, seine, ringman, safa, shoal, boat, start, current, best, adrift = null }) {
      elapsed += dt;
      if (elapsed < REFRESH) return;
      elapsed = 0;
      setText(netText, `${Math.round(ringman.metres)} m`);
      setText(ringText, `${ringman.counted}/${RINGS}`);
      setText(currentText, `${current.knots.toFixed(1).replace('.', ',')} nós`);

      const [width, height] = [canvas.clientWidth, canvas.clientHeight];
      if (!width) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
      if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = '#0a2c4e';
      ctx.fillRect(0, 0, width, height);

      // Rumo da largada para cima; o cerco fica à esquerda da arte, a bombordo.
      const scale = height / VIEW;
      const [sin, cos] = [Math.sin(start.heading), Math.cos(start.heading)];
      const middle = { x: start.x - cos * start.radius, z: start.z + sin * start.radius };
      const [centerX, centerY] = [width - height * 0.55, height / 2];
      const to = ({ x, z }) => {
        const [dx, dz] = [x - middle.x, z - middle.z];
        return [centerX + (dx * cos - dz * sin) * scale, centerY - (dx * sin + dz * cos) * scale];
      };
      const dot = (at, radius, color) => {
        ctx.beginPath();
        ctx.arc(...to(at), radius, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
      };

      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, .35)';
      ctx.beginPath();
      ctx.arc(centerX, centerY, start.radius * scale, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.setLineDash([]);

      if (shoal.surface > 0.3) dot(shoal, shoal.radius * scale, 'rgba(120, 230, 150, .55)');
      const line = seine.nodes.filter((n) => n.age >= 0);
      if (line.length > 1) {
        ctx.beginPath();
        line.forEach((n, i) => (i ? ctx.lineTo(...to(n)) : ctx.moveTo(...to(n))));
        ctx.lineTo(...to(boat.position));
        ctx.strokeStyle = '#ffd23a';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      if (safa.out) {
        // O rabicho, da cabeça da rede (ou da arte) à boia.
        ctx.beginPath();
        ctx.moveTo(...to(seine.out && !seine.closed ? seine.head : boat.position));
        ctx.lineTo(...to(safa.buoy));
        ctx.strokeStyle = 'rgba(255, 255, 255, .7)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        dot(safa.buoy, 4.5, '#ff6a1f');
      }

      if (adrift) dot(adrift, 4.5, '#ff4d3a'); // a ponta da rede que se soltou

      ctx.save();
      ctx.translate(...to(boat.position));
      ctx.rotate(boat.heading - start.heading);
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(5, 6);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.restore();

      drawCurrent(current, sin, cos, height);
      if (!seine.closed) drawSpeed(boat.knots, best, height);
      else drawPulls(pulls, height);
    },
  };

  function drawCurrent(current, sin, cos, height) {
    const [x, y] = [152, height - 24];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(current.x * cos - current.z * sin, current.x * sin + current.z * cos));
    ctx.strokeStyle = current.knots > 0.35 ? '#ff9a5a' : '#8fd0ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 13);
    ctx.lineTo(0, -12);
    ctx.moveTo(-6, -5);
    ctx.lineTo(0, -13);
    ctx.lineTo(6, -5);
    ctx.stroke();
    ctx.restore();
  }

  /** Mostrador da velocidade, com a faixa certa a verde. */
  function drawSpeed(knots, [low, high], height) {
    const [x, y, w] = [12, height - 15, 118];
    const at = (n) => x + (Math.min(KNOTS, n) / KNOTS) * w;
    ctx.fillStyle = 'rgba(255, 255, 255, .22)';
    ctx.fillRect(x, y, w, 7);
    ctx.fillStyle = '#4fc25a';
    ctx.fillRect(at(low), y, at(high) - at(low), 7);
    ctx.fillStyle = knots > high ? '#ff5a3a' : '#fff';
    ctx.fillRect(at(knots) - 2, y - 5, 4, 17);
  }

  /** Quanto já entrou do cabo da safa, ou da artinida por cada ponta. */
  function drawPulls(pulls, height) {
    pulls.forEach((pull, i) => {
      const y = height - 27 + i * 14;
      ctx.fillStyle = 'rgba(255, 255, 255, .22)';
      ctx.fillRect(12, y, 118, 8);
      ctx.fillStyle = '#4fc25a';
      ctx.fillRect(12, y, 118 * pull, 8);
    });
  }
}
