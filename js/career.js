// A tua carreira: as quatro fases, entre o menu e o jogo. Só a de Mestre está aberta; as outras têm cadeado.
import { DAYS } from './calendar.js';
import { formatNumber } from './hud.js';
import { loadGame, safeNumber } from './save.js';

const $ = (id) => document.getElementById(id);
const screen = $('career');
const WORKDAYS = DAYS.length - 1; // o domingo é folga

/** Onde o jogador ficou, em poucas palavras. */
function progress() {
  const saved = loadGame();
  if (!saved) return 'Começa aqui';
  const worked = Math.floor(safeNumber(saved.calendar?.worked, 0, 1e6, 0));
  return `Semana ${Math.floor(worked / WORKDAYS) + 1} · ${DAYS[worked % WORKDAYS].replace('-feira', '')} · ${formatNumber(Math.floor(safeNumber(saved.money, 0, 1e12, 0)))} Kz`;
}

export const isCareerOpen = () => !screen.hidden;

/** onPlay: joga-se a fase de Mestre. onBack: volta ao menu. */
export function createCareer({ onPlay, onBack }) {
  for (const [id, then] of [['career-play', onPlay], ['career-back', onBack]]) {
    $(id).addEventListener('click', () => {
      screen.hidden = true;
      then();
    });
  }
  return {
    open() {
      $('career-progress').textContent = progress();
      screen.hidden = false;
    },
  };
}
