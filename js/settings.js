// Preferências do jogador, guardadas no telemóvel.

const KEY = 'vida-maritima-opcoes';
const defaults = { sound: true, vibration: true };

function load() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { ...defaults }; // armazenamento bloqueado ou estragado
  }
}

export const settings = load();

export function setSetting(name, value) {
  settings[name] = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch { /* fica só para esta sessão */ }
}
