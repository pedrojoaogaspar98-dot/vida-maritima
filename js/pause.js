// Pausa: pára o jogo todo e dá acesso à ajuda, às opções e ao menu de abertura.
import { isMenuOpen, openHelp, openOptions } from './menu.js';

const $ = (id) => document.getElementById(id);
const panel = $('pause');
const leave = $('pause-leave');

/** Em pausa, o jogo não anda nem se desenha. */
export const isPaused = () => panel.open;

/** Só com o jogo a andar: noutra janela aberta já há onde parar. */
function pause() {
  if (isMenuOpen() || !$('loading').hidden || document.querySelector('dialog[open]')) return;
  panel.showModal();
}

$('btn-pause').addEventListener('click', pause);
$('pause-go').addEventListener('click', () => panel.close());
$('pause-help').addEventListener('click', openHelp);
$('pause-options').addEventListener('click', openOptions);

// Voltar ao menu: o progresso grava-se ao sair da página. Só ao segundo toque.
leave.addEventListener('click', () => {
  if (leave.classList.contains('sure')) {
    window.location.reload();
    return;
  }
  leave.classList.add('sure');
  leave.textContent = 'SAIR? TOCA OUTRA VEZ';
});
panel.addEventListener('close', () => {
  leave.classList.remove('sure');
  leave.textContent = 'MENU INICIAL';
});

// Uma chamada ou outra aplicação: ao voltar, o jogo está à espera.
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('keydown', (e) => { if (e.code === 'KeyP' && !e.repeat) (panel.open ? panel.close() : pause()); });
