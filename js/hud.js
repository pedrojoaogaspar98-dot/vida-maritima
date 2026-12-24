// Informação no ecrã: velocidade, combustível, dinheiro, avisos e ecrã inteiro.

const LOW_FUEL = 0.2; // fração do depósito

const $ = (id) => document.getElementById(id);
const groupThousands = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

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
  const notice = $('notice');
  setupFullscreen($('btn-fullscreen'));

  return {
    update(state) {
      const ratio = state.fuel / state.fuelCapacity;
      setText(speed, state.knots.toFixed(1).replace('.', ','));
      setText(fuel, String(Math.ceil(state.fuel)));
      setText(money, groupThousands(state.money));
      fuelBar.style.transform = `scaleX(${ratio.toFixed(3)})`;
      fuelBar.classList.toggle('low', ratio < LOW_FUEL);
      notice.hidden = ratio >= LOW_FUEL;
      setText(notice, state.fuel > 0
        ? 'Combustível baixo: menos de 20%'
        : 'Sem combustível: motor de reserva, só devagar');
    },
  };
}
