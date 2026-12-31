// Botões que se mantêm premidos, cada um com o seu dedo.

/** ids: botões da página. read() diz quais estão premidos, pela mesma ordem. */
export function createHoldButtons(ids) {
  const buttons = ids.map((id) => document.getElementById(id));
  const held = buttons.map(() => new Set());
  buttons.forEach((button, i) => {
    const release = (e) => {
      held[i].delete(e.pointerId);
      button.classList.toggle('pressed', held[i].size > 0);
    };
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      held[i].add(e.pointerId);
      button.classList.add('pressed');
      try { button.setPointerCapture(e.pointerId); } catch { /* o dedo já saiu */ }
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, release);
  });
  const drop = () => held.forEach((set, i) => {
    set.clear();
    buttons[i].classList.remove('pressed');
  });
  window.addEventListener('blur', drop);
  return { read: () => held.map((set) => set.size > 0), drop };
}
