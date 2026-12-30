// Mini-mapa: norte para cima, barco sempre ao centro. Por baixo, o rumo escrito.

const RANGE = 260; // metros do centro à margem
const REFRESH = 0.05; // s entre desenhos
const COLORS = { water: '#12506b', land: '#b08a5c', quay: '#c9c9c4', beach: '#ecd9a4', destination: '#ffcf4a', buoy: '#ef6a1f', light: '#fff1b0', calling: '#5fd38a', boat: '#ffffff' };

const COURSES = ['norte', 'norte-nordeste', 'nordeste', 'este-nordeste', 'este', 'este-sudeste', 'sudeste', 'sul-sudeste', 'sul', 'sul-sudoeste', 'sudoeste', 'oeste-sudoeste', 'oeste', 'oeste-noroeste', 'noroeste', 'norte-noroeste'];
/** Rumo em radianos, com 0 a norte e a crescer para leste → um dos 16 rumos. */
export const courseOf = (heading) => COURSES[((Math.round((heading * 8) / Math.PI) % 16) + 16) % 16];

export function createMinimap({ areas, destination, buoy }, zones) {
  const canvas = document.getElementById('minimap');
  const ctx = canvas.getContext('2d');
  const course = document.getElementById('course');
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

  function drawDestination({ icon, name }, x, y) {
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, 2 * Math.PI);
    ctx.fillStyle = COLORS.destination;
    ctx.fill();
    ctx.font = '12px sans-serif';
    ctx.fillText(icon, x, y + 1);
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0a2c3d';
    ctx.strokeText(name, x, y + 15);
    ctx.fillStyle = '#fff';
    ctx.fillText(name, x, y + 15);
  }

  /** Boia de amarração da arte. */
  function drawBuoy(x, y) {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, 2 * Math.PI);
    ctx.fillStyle = COLORS.buoy;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  }

  /** Uma cuba com a luz; verde quando tem muito peixe. */
  function drawLight(x, y, calling) {
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, 2 * Math.PI);
    ctx.fillStyle = calling ? COLORS.calling : COLORS.light;
    ctx.fill();
    ctx.font = '11px sans-serif';
    ctx.fillStyle = '#000';
    ctx.fillText('💡', x, y + 1);
  }

  /** Círculo da zona e 🐟; apagado enquanto a zona descansa. */
  function drawZone(zone, x, y, markerX, markerY, radius) {
    ctx.globalAlpha = zone.cooldown > 0 ? 0.45 : 1;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgba(95, 211, 138, .55)';
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '13px sans-serif';
    ctx.fillText('🐟', markerX, markerY);
    ctx.globalAlpha = 1;
  }

  function drawBoat(center, heading) {
    ctx.save();
    ctx.translate(center, center);
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fillStyle = COLORS.boat;
    ctx.strokeStyle = '#c4302a';
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  return {
    /** lights: as cubas que estão no mar com a luz; calling: a que já tem muito peixe. coast: m a que a costa ficou para trás. */
    update(dt, boat, lights = [], calling = null, coast = 0) {
      elapsed += dt;
      if (elapsed < REFRESH) return;
      elapsed = 0;

      const words = `Rumo: ${courseOf(boat.heading)}`;
      if (course.textContent !== words) course.textContent = words;

      const size = fit();
      const center = size / 2;
      const scale = center / RANGE;
      const toX = (x) => center + (x - boat.position.x) * scale;
      const toY = (z) => center - (z - boat.position.z) * scale;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(0, 0, size, size);
      for (const area of areas) {
        ctx.fillStyle = COLORS[area.type];
        ctx.fillRect(toX(area.minX + coast), toY(area.maxZ),
          (area.maxX - area.minX) * scale, (area.maxZ - area.minZ) * scale);
      }

      // Longe, os marcadores ficam na margem a indicar a direção.
      const clamp = (value) => Math.max(10, Math.min(size - 10, value));
      const markerX = Math.max(17, Math.min(size - 17, toX(destination.x + coast)));
      const markerY = Math.max(24, Math.min(size - 24, toY(destination.z)));
      drawDestination(destination, markerX, markerY);
      for (const zone of zones) {
        const x = toX(zone.x);
        const y = toY(zone.z);
        drawZone(zone, x, y, clamp(x), clamp(y), zone.radius * scale);
      }
      drawBuoy(clamp(toX(buoy.x + coast)), clamp(toY(buoy.z)));
      for (const light of lights) drawLight(clamp(toX(light.x)), clamp(toY(light.z)), light === calling);
      drawBoat(center, boat.heading);

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText('N', center, 8);
    },
  };
}
