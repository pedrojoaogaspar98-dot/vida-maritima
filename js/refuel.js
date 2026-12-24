// Abastecimento na praia e no cais: quando é possível, quanto custa e o que dizer ao jogador.
import { formatNumber } from './hud.js';

const PRICE = 250;        // Kz por litro
const MAX_DISTANCE = 12;  // m do centro do barco à margem
const SHOW_SPEED = 1;     // m/s: quase parado
const HIDE_SPEED = 1.5;   // m/s: folga para o botão não piscar

function distanceTo(area, { x, z }) {
  const dx = x - Math.max(area.minX, Math.min(area.maxX, x));
  const dz = z - Math.max(area.minZ, Math.min(area.maxZ, z));
  return Math.hypot(dx, dz);
}

/** Litros inteiros, iguais aos que o HUD mostra, para as contas baterem certo. */
function refuel(boat, player) {
  const missing = boat.fuelCapacity - Math.ceil(boat.fuel);
  if (missing <= 0) return { text: 'Tanque cheio', ok: true };

  const litres = Math.min(missing, Math.floor(player.money / PRICE));
  if (litres === 0) {
    return { text: `Dinheiro insuficiente: cada litro custa ${PRICE} Kz`, ok: false };
  }
  const cost = litres * PRICE;
  const full = litres === missing;
  player.money -= cost;
  boat.fuel = full ? boat.fuelCapacity : boat.fuel + litres;

  const summary = `${litres} L por ${formatNumber(cost)} Kz`;
  return full
    ? { text: `Abasteceste ${summary}`, ok: true }
    : { text: `Dinheiro insuficiente: abasteceste só ${summary}`, ok: false };
}

export function createRefuel(areas, boat, player, hud) {
  const button = document.getElementById('btn-refuel');
  button.addEventListener('click', () => {
    const { text, ok } = refuel(boat, player);
    hud.showMessage(text, ok);
  });

  return {
    update() {
      const limit = button.hidden ? SHOW_SPEED : HIDE_SPEED;
      const available = Math.abs(boat.speed) < limit && areas.some((area) => distanceTo(area, boat.position) < MAX_DISTANCE);
      if (button.hidden === available) button.hidden = !available;
    },
  };
}
