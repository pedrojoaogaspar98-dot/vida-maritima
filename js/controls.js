// Entrada do jogador: botões táteis e teclado. Só traduz toques em intenções.

const KEYS = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'reverse', ArrowDown: 'reverse',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

const TAP = 250; // ms: um toque curto conta pelo menos isto, para se notar sempre

export function createControls() {
  // Cada ação guarda as fontes (dedos/teclas) que a mantêm premida.
  const held = { forward: new Set(), reverse: new Set(), left: new Set(), right: new Set() };
  const since = { forward: 0, reverse: 0, left: 0, right: 0 }; // quando se carregou pela última vez
  const buttons = [...document.querySelectorAll('[data-action]')];
  const light = (action) => buttons.forEach((button) => button.dataset.action === action && button.classList.toggle('pressed', held[action].size > 0));
  const pad = document.querySelector('.pad');
  /** Os comandos só existem com a arte no mar: nos menus e nas janelas estão escondidos (ver .pad em style.css), e aí nem as teclas contam. */
  const away = () => pad.offsetParent === null;
  const press = (action, source) => {
    if (away()) return;
    if (!held[action].has(source)) since[action] = performance.now();
    held[action].add(source);
    light(action);
  };
  const release = (action, source) => {
    if (held[action].delete(source)) light(action);
  };

  for (const button of buttons) {
    const { action } = button.dataset;
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      press(action, e.pointerId);
      try { button.setPointerCapture(e.pointerId); } catch { /* o dedo já saiu: larga-se em baixo */ }
    });
  }
  // Ouve-se na página toda: mesmo que o botão se esconda com o dedo em cima, nunca fica preso.
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    window.addEventListener(type, (e) => Object.keys(held).forEach((action) => release(action, e.pointerId)), true);
  }

  const releaseAll = () => {
    Object.values(held).forEach((sources) => sources.clear());
    buttons.forEach((button) => button.classList.remove('pressed'));
  };

  window.addEventListener('keydown', (e) => {
    const action = KEYS[e.code];
    if (!action || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    press(action, e.code);
  });
  window.addEventListener('keyup', (e) => {
    if (KEYS[e.code]) release(KEYS[e.code], e.code);
  });
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', releaseAll);
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  /** Com os dois carregados, manda o último. */
  const axis = (plus, minus) => {
    const now = performance.now();
    const [a, b] = [plus, minus].map((action) => held[action].size > 0 || (since[action] > 0 && now - since[action] < TAP));
    return a && b ? (since[plus] > since[minus] ? 1 : -1) : a - b;
  };

  return {
    /** throttle: 1 acelera, -1 trava/ré. steer: 1 direita, -1 esquerda. */
    read: () => ({ throttle: axis('forward', 'reverse'), steer: axis('right', 'left') }),
  };
}
