// Informação no ecrã: velocidade, combustível, dinheiro, avisos e ecrã inteiro.
import { canFullscreen, goLandscape, isFullscreen, leaveFullscreen } from './landscape.js';

const DRUMS = 6; // bidões que vão na arte
const MESSAGE_TIME = 4000; // ms que uma mensagem fica no ecrã
const LOW_FUEL = 0.2; // fração do depósito

const $ = (id) => document.getElementById(id);

/** 30000 → "30.000" */
export const formatNumber = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');

/** 11.8 → "11,8 bidões"; 1 → "1 bidão" */
function formatDrums(count) {
  const rounded = Math.round(count * 10) / 10;
  return `${String(rounded).replace('.', ',')} ${rounded === 1 ? 'bidão' : 'bidões'}`;
}

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function setupFullscreen(button) {
  if (!canFullscreen) {
    button.hidden = true;
    return;
  }
  button.addEventListener('click', () => {
    const change = isFullscreen()
      ? leaveFullscreen()
      : goLandscape();
    change.catch(() => {}); // o browser pode recusar; o jogo continua normal
  });
}

export function createHud() {
  const speed = $('hud-speed');
  const fuel = $('hud-fuel');
  const drums = $('hud-drums');
  const fuelBar = $('hud-fuel-bar');
  const money = $('hud-money');
  const fish = $('hud-fish');
  const day = $('hud-day');
  const unit = $('hud-unit');
  const notice = $('notice');
  setupFullscreen($('btn-fullscreen'));
  let message = null;

  /** A mensagem temporária tem prioridade sobre o aviso de combustível. */
  function currentNotice(state) {
    if (message && performance.now() < message.until) return message;
    message = null;
    if (state.fuel <= 0) return { text: 'Sem combustível: o motor parou' };
    if (state.fuel / state.fuelCapacity < LOW_FUEL) return { text: 'Combustível baixo: menos de 20%' };
    return null;
  }

  return {
    clearMessage() { message = null; },

    showMessage(text, ok) {
      message = { text, ok, until: performance.now() + MESSAGE_TIME };
    },

    /** day: ícone e dia, com a hora quando a há. */
    update(state) {
      const ratio = state.fuel / state.fuelCapacity;
      setText(speed, state.knots.toFixed(1).replace('.', ','));
      setText(fuel, String(Math.ceil(state.fuel)));
      setText(drums, formatDrums((DRUMS * Math.ceil(state.fuel)) / state.fuelCapacity));
      setText(money, formatNumber(state.money));
      setText(fish, String(state.fish));
      setText(unit, state.unit);
      setText(day, state.day);
      fuelBar.style.transform = `scaleX(${ratio.toFixed(3)})`;
      fuelBar.classList.toggle('low', ratio < LOW_FUEL);

      const shown = currentNotice(state);
      notice.hidden = !shown;
      if (shown) {
        setText(notice, shown.text);
        notice.classList.toggle('ok', Boolean(shown.ok));
      }
    },
  };
}
