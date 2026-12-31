// A tua carreira: as quatro fases, entre o menu e o jogo. Só a de Mestre de Rapa está aberta. Tocar num cartão marca-o; se estiver
// aberto, pergunta-se por cima se é para continuar ou para começar um jogo novo.
import { loadGame, restartGame } from './save.js';

const $ = (id) => document.getElementById(id);
const screen = $('career');
const cards = [...screen.querySelectorAll('.card')];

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

  /** Confirmar antes de apagar o que está guardado. */
  function ask(asking) {
    $('pick-choice').hidden = $('pick-back').hidden = asking;
    $('pick-ask').hidden = $('pick-sure').hidden = !asking;
  }

  for (const card of cards) {
    card.addEventListener('click', () => {
      for (const other of cards) other.classList.toggle('picked', other === card);
      if (card.classList.contains('open')) pick(card.querySelector('strong').textContent);
    });
  }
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
      screen.hidden = false;
    },
  };
}
