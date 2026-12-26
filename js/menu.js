// Menu de abertura: Jogar, Como jogar e Opções.
// Carrega antes do motor 3D, para os botões responderem logo.
import { goLandscape } from './landscape.js';
import { settings, setSetting } from './settings.js';

const $ = (id) => document.getElementById(id);
const menu = $('menu');

$('menu-play').addEventListener('click', () => {
  menu.hidden = true;
  if (window.matchMedia('(pointer: coarse)').matches) goLandscape(); // no telemóvel, aproveita o ecrã todo
});
$('menu-help').addEventListener('click', () => $('panel-help').showModal());
$('menu-options').addEventListener('click', () => $('panel-options').showModal());

for (const input of document.querySelectorAll('[data-setting]')) {
  input.checked = settings[input.dataset.setting];
  input.addEventListener('change', () => setSetting(input.dataset.setting, input.checked));
}

/** Enquanto o menu está aberto, o jogo fica parado. */
export const isMenuOpen = () => !menu.hidden;

/** Chama action quando se toca em Jogar, ou já, se o menu estiver fechado. */
export function whenMenuCloses(action) {
  if (isMenuOpen()) $('menu-play').addEventListener('click', action, { once: true });
  else action();
}
