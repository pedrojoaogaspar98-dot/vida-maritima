// Abastecimento na praia e no cais: quando é possível. O que se gasta paga-se nas contas (ledger.js).
const MAX_DISTANCE = 12;  // m do centro do barco à margem
const SHOW_SPEED = 1;     // m/s: quase parado
const HIDE_SPEED = 1.5;   // m/s: folga para o botão não piscar

function distanceTo(area, { x, z }) {
  const dx = x - Math.max(area.minX, Math.min(area.maxX, x));
  const dz = z - Math.max(area.minZ, Math.min(area.maxZ, z));
  return Math.hypot(dx, dz);
}

export function createRefuel(areas, boat) {
  const button = document.getElementById('btn-refuel');
  button.addEventListener('click', () => boat.fill());

  return {
    update() {
      const limit = button.hidden ? SHOW_SPEED : HIDE_SPEED;
      const available = Math.abs(boat.speed) < limit && areas.some((area) => distanceTo(area, boat.position) < MAX_DISTANCE);
      if (button.hidden === available) button.hidden = !available;
    },
  };
}
