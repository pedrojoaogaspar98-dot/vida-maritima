// O progresso do jogador, guardado no telemóvel: dinheiro, dia, peixe, combustível, avarias e castigos.
// Ao voltar, a arte está na boia. Um lanço a meio não se guarda.

const KEY = 'vida-maritima-jogo';
const ALL = [KEY, 'vida-maritima-lancos', 'vida-maritima-tripulacao', 'vida-maritima-cabo']; // as opções ficam
const VERSION = 1;
const EVERY = 2; // s entre gravações

let erased = false; // apagado: já não se volta a gravar até recarregar

const read = () => {
  try { return localStorage.getItem(KEY); } catch { return null; }
};

/** O que ficou guardado, ou null se não há nada ou está estragado. */
export function loadGame() {
  try {
    const saved = JSON.parse(read());
    return saved?.version === VERSION ? saved : null;
  } catch {
    return null;
  }
}

/** Apaga o progresso, para começar de novo. */
export function eraseGame() {
  erased = true;
  try { ALL.forEach((key) => localStorage.removeItem(key)); } catch { /* bloqueado: não há nada guardado */ }
}

const ENTER = 'vida-maritima-entrar';

/** Jogo novo por cima de outro: apaga o progresso e recarrega, entrando logo no jogo. */
export function restartGame() {
  eraseGame();
  try { sessionStorage.setItem(ENTER, '1'); } catch { /* bloqueado: volta ao menu */ }
  window.location.reload();
}

/** Vem de um jogo novo: salta o menu. Só vale uma vez. */
export function entersDirectly() {
  try {
    const enters = sessionStorage.getItem(ENTER) !== null;
    sessionStorage.removeItem(ENTER);
    return enters;
  } catch {
    return false;
  }
}

/** snapshot(): o que há a guardar, ou null se agora não se pode (no menu ou a meio de uma venda). */
export function createAutosave(snapshot) {
  let last = read();
  let wait = EVERY;

  function save() {
    wait = EVERY;
    const state = !erased && snapshot();
    if (!state) return;
    const text = JSON.stringify({ version: VERSION, ...state });
    if (text === last) return;
    try {
      localStorage.setItem(KEY, text);
      last = text;
    } catch { /* sem espaço ou bloqueado: fica só para esta sessão */ }
  }

  // O Android pode fechar a página sem avisar: grava-se logo que ela sai da vista.
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);
  return { update(dt) { if ((wait -= dt) <= 0) save(); } };
}

/** Número guardado, entre low e high; se estiver estragado, fallback. */
export const safeNumber = (n, low, high, fallback) => (Number.isFinite(n) ? Math.max(low, Math.min(high, n)) : fallback);
