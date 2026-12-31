// A tua carreira: as quatro fases em lista, entre o menu e o jogo. A atual é maior e mostra a fama, o respeito e o caminho para os
// 100 milhões. Tocar nela pergunta, por cima, se é para continuar ou para começar um jogo novo. As outras ainda estão fechadas.
import { FAMA, RESPEITO, META_SAIR_DAS_RAPAS } from './afinar.js';
import { fameName, respectName } from './fame.js';
import { formatNumber } from './hud.js';
import { loadGame, restartGame, safeNumber } from './save.js';

const $ = (id) => document.getElementById(id);
const screen = $('career');

export const isCareerOpen = () => !screen.hidden;

/** onPlay: joga-se a fase de Mestre. onBack: volta ao menu. */
export function createCareer({ onPlay, onBack }) {
  const close = (then) => {
    screen.hidden = true;
    then();
  };

  /** A tela de cima: name, a carreira escolhida; sem name, fecha-se. */
  function pick(name) {
    screen.classList.toggle('picking', Boolean(name));
    $('pick').hidden = !name;
    if (!name) return;
    $('pick-name').textContent = name;
    $('pick-go').hidden = !loadGame(); // sem jogo guardado, só há um novo
    ask(false);
  }

  /** Onde vai o jogo guardado: a fama com nome e o caminho para os 100 milhões. */
  function progress() {
    const saved = loadGame();
    const money = safeNumber(saved?.money, 0, 1e12, 0);
    $('career-fame').textContent = fameName(safeNumber(saved?.job?.fame, 0, 100, FAMA.inicio));
    $('career-respect').textContent = saved && (!saved.job || saved.job.rapa) ? respectName(safeNumber(saved.job?.respect, 0, 100, RESPEITO.inicio)) : 'sem dono';
    $('career-money').textContent = `${formatNumber(Math.min(money, META_SAIR_DAS_RAPAS))} / ${formatNumber(META_SAIR_DAS_RAPAS)} Kz`;
    $('career-bar').style.width = `${Math.min(100, (money / META_SAIR_DAS_RAPAS) * 100)}%`;
  }

  /** Confirmar antes de apagar o que está guardado. */
  function ask(asking) {
    $('pick-choice').hidden = $('pick-back').hidden = asking;
    $('pick-ask').hidden = $('pick-sure').hidden = !asking;
  }

  $('career-mestre').addEventListener('click', () => pick('Mestre de Rapa'));
  $('career-back').addEventListener('click', () => close(onBack));
  $('pick-back').addEventListener('click', () => pick(null));
  $('pick-go').addEventListener('click', () => close(onPlay));
  $('pick-new').addEventListener('click', () => {
    if (loadGame()) ask(true);
    else close(onPlay);
  });
  $('pick-no').addEventListener('click', () => ask(false));
  $('pick-yes').addEventListener('click', restartGame);

  return {
    open() {
      pick(null);
      progress();
      screen.hidden = false;
    },
  };
}
