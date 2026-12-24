// Pesca com rede numa zona: botão, progresso, captura e tempo de espera.

const DURATION = 3;     // s
const COOLDOWN = 10;    // s por zona
const CATCH_MIN = 5;    // kg
const CATCH_MAX = 25;   // kg
const SHOW_SPEED = 1;   // m/s: quase parado
const HIDE_SPEED = 1.5; // m/s: folga para o botão não piscar
const HOLD_FULL = 'Porão cheio, volta ao porto';

const randomCatch = () => CATCH_MIN + Math.floor(Math.random() * (CATCH_MAX - CATCH_MIN + 1));

export function createFishing(zones, boat, hold, hud) {
  const button = document.getElementById('btn-fish');
  const progress = document.getElementById('fishing-progress');
  const bar = document.getElementById('fishing-bar');
  let zone = null;      // zona onde se pode pescar agora
  let remaining = 0;    // s que faltam para recolher a rede

  button.addEventListener('click', () => {
    if (!zone || remaining > 0 || zone.cooldown > 0) return;
    if (hold.fish >= hold.capacity) hud.showMessage(HOLD_FULL, false);
    else remaining = DURATION;
  });

  function finish() {
    const caught = Math.min(randomCatch(), hold.capacity - hold.fish);
    hold.fish += caught;
    zone.cooldown = COOLDOWN;
    if (hold.fish >= hold.capacity) hud.showMessage(`+${caught} kg. ${HOLD_FULL}`, false);
    else hud.showMessage(`Apanhaste ${caught} kg de peixe`, true);
  }

  function render() {
    const fishing = remaining > 0;
    progress.hidden = !fishing;
    if (fishing) bar.style.transform = `scaleX(${(1 - remaining / DURATION).toFixed(3)})`;

    button.hidden = !zone || fishing;
    if (!zone) return;
    const waiting = zone.cooldown > 0;
    const label = waiting ? `⏳ Espera ${Math.ceil(zone.cooldown)} s` : '🕸️ PESCAR';
    button.disabled = waiting;
    if (button.textContent !== label) button.textContent = label;
  }

  return {
    /** A rede está a ser puxada. */
    isHauling: () => remaining > 0,

    update(dt) {
      const limit = zone ? HIDE_SPEED : SHOW_SPEED;
      zone = (Math.abs(boat.speed) < limit && zones.at(boat.position)) || null;

      if (remaining > 0) {
        if (!zone) {
          remaining = 0;
          hud.showMessage('Pesca interrompida: fica parado na zona', false);
        } else {
          remaining = Math.max(0, remaining - dt);
          if (remaining === 0) finish();
        }
      }
      render();
    },
  };
}
