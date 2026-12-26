// O jogo só se joga deitado: com o telemóvel em pé, um aviso tapa tudo e o jogo espera.
const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const notice = $('rotate');
const upright = window.matchMedia('(orientation: portrait)');

/** Ecrã inteiro e preso na horizontal. Devolve se o telemóvel aceitou. */
export async function goLandscape() {
  try {
    if (!document.fullscreenElement) await root.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation.lock('landscape');
    return true;
  } catch {
    return false; // o browser pode recusar: fica o aviso para rodar à mão
  }
}

/** Com o telemóvel em pé, o jogo fica parado. */
export const isUpright = () => upright.matches;

function check() {
  if (notice.open) notice.close(); // reabre, para ficar por cima de qualquer outra janela
  if (upright.matches) notice.showModal();
  else $('rotate-help').hidden = true;
}

notice.addEventListener('cancel', (e) => e.preventDefault());
notice.addEventListener('close', () => { if (!notice.open) check(); }); // voltar atrás não o fecha em pé
$('rotate-go').addEventListener('click', async () => {
  const done = await goLandscape();
  if (!done && upright.matches) $('rotate-help').hidden = false;
});
upright.addEventListener('change', check);
document.addEventListener('fullscreenchange', () => { if (upright.matches) check(); });
check();
