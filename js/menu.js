// Menu de abertura: Jogar (que passa pela carreira), Como jogar e Opções.
// Carrega antes do motor 3D, para os botões responderem logo.
import { createCareer, isCareerOpen } from './career.js';
import { goLandscape } from './landscape.js';
import { entersDirectly, eraseGame, loadGame } from './save.js';
import { settings, setSetting } from './settings.js';

const $ = (id) => document.getElementById(id);
const menu = $('menu');
const waiting = []; // o que começa quando se entra no jogo

const career = createCareer({
  onPlay: () => waiting.splice(0).forEach((action) => action()),
  onBack() { menu.hidden = false; },
});

if (entersDirectly()) menu.hidden = true;

$('menu-play').addEventListener('click', () => {
  menu.hidden = true;
  career.open();
  if (window.matchMedia('(pointer: coarse)').matches) goLandscape(); // no telemóvel, aproveita o ecrã todo
});

for (const input of document.querySelectorAll('[data-setting]')) {
  input.checked = settings[input.dataset.setting];
  input.addEventListener('change', () => setSetting(input.dataset.setting, input.checked));
}

// Começar de novo: apaga o progresso, só depois de um segundo toque.
const restart = $('restart');

export const openHelp = () => $('panel-help').showModal();
export function openOptions() {
  restart.hidden = !loadGame();
  $('panel-options').showModal();
}
$('menu-help').addEventListener('click', openHelp);
$('menu-options').addEventListener('click', openOptions);

restart.addEventListener('click', () => {
  if (!restart.classList.contains('sure')) {
    restart.classList.add('sure');
    restart.textContent = 'APAGAR TUDO? TOCA OUTRA VEZ';
    return;
  }
  eraseGame();
  window.location.reload();
});
$('panel-options').addEventListener('close', () => {
  restart.classList.remove('sure');
  restart.textContent = 'COMEÇAR DE NOVO';
});

/** Enquanto o menu ou a carreira estão abertos, o jogo fica parado. */
export const isMenuOpen = () => !menu.hidden || isCareerOpen();

/** Chama action quando se entra no jogo, ou já, se o menu estiver fechado. */
export function whenMenuCloses(action) {
  if (isMenuOpen()) waiting.push(action);
  else action();
}
