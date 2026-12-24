// Informação no ecrã: velocidade, combustível, dinheiro, avisos e ecrã inteiro.

const MESSAGE_TIME = 4000; // ms que uma mensagem fica no ecrã
const LOW_FUEL = 0.2; // fração do depósito

const $ = (id) => document.getElementById(id);

/** 30000 → "30.000" */
export const formatNumber = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function setupFullscreen(button) {
  const root = document.documentElement;
  if (!root.requestFullscreen) {
    button.hidden = true;
    return;
  }
  button.addEventListener('click', () => {
    const change = document.fullscreenElement
      ? document.exitFullscreen()
      : root.requestFullscreen({ navigationUI: 'hide' });
    change.catch(() => {}); // o browser pode recusar; o jogo continua normal
  });
}

export function createHud() {
  const speed = $('hud-speed');
  const fuel = $('hud-fuel');
  const fuelBar = $('hud-fuel-bar');
  const money = $('hud-money');
  const fish = $('hud-fish');
  const notice = $('notice');
  setupFullscreen($('btn-fullscreen'));
  let message = null;

  /** A mensagem temporária tem prioridade sobre o aviso de combustível. */
  function currentNotice(state) {
    if (message && performance.now() < message.until) return message;
    message = null;
    if (state.fuel <= 0) return { text: 'Sem combustível: motor de reserva, só devagar' };
    if (state.fuel / state.fuelCapacity < LOW_FUEL) return { text: 'Combustível baixo: menos de 20%' };
    return null;
  }

  return {
    showMessage(text, ok) {
      message = { text, ok, until: performance.now() + MESSAGE_TIME };
    },

    update(state) {
      const ratio = state.fuel / state.fuelCapacity;
      setText(speed, state.knots.toFixed(1).replace('.', ','));
      setText(fuel, String(Math.ceil(state.fuel)));
      setText(money, formatNumber(state.money));
      setText(fish, String(state.fish));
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
