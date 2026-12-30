// Informação no ecrã: dia e hora, combustível, velocidade, avisos e ecrã inteiro.
import { canFullscreen, goLandscape, isFullscreen, leaveFullscreen } from './landscape.js';

const MESSAGE_TIME = 4000; // ms que uma mensagem fica no ecrã
const LOW_FUEL = 0.2; // fração do depósito

const $ = (id) => document.getElementById(id);

/** 30000 → "30.000" */
export const formatNumber = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');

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
  const fuelBar = $('hud-fuel-bar');
  const day = $('hud-day');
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
