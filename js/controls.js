// Entrada do jogador: botões táteis e teclado. Só traduz toques em intenções.

const KEYS = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'reverse', ArrowDown: 'reverse',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function createControls() {
  // Cada ação guarda as fontes (dedos/teclas) que a mantêm premida.
  const held = { forward: new Set(), reverse: new Set(), left: new Set(), right: new Set() };
  const buttons = [...document.querySelectorAll('[data-action]')];

  for (const button of buttons) {
    const sources = held[button.dataset.action];
    const release = (e) => {
      sources.delete(e.pointerId);
      button.classList.toggle('pressed', sources.size > 0);
    };
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      sources.add(e.pointerId);
      button.classList.add('pressed');
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  }

  const releaseAll = () => {
    Object.values(held).forEach((sources) => sources.clear());
    buttons.forEach((button) => button.classList.remove('pressed'));
  };

  window.addEventListener('keydown', (e) => {
    const action = KEYS[e.code];
    if (!action || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    held[action].add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    if (KEYS[e.code]) held[KEYS[e.code]].delete(e.code);
  });
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', releaseAll);
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  const axis = (plus, minus) => (held[plus].size > 0) - (held[minus].size > 0);

  return {
    /** throttle: 1 acelera, -1 trava/ré. steer: 1 direita, -1 esquerda. */
    read: () => ({ throttle: axis('forward', 'reverse'), steer: axis('right', 'left') }),
  };
}
