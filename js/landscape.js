// O jogo é sempre deitado. A moldura (frame.js) já o mostra assim; aqui prende-se o ecrã, depois de um toque.
const page = window.parent.document; // a moldura; aberto sem ela, é o próprio jogo

export const canFullscreen = Boolean(page.documentElement.requestFullscreen);
export const isFullscreen = () => Boolean(page.fullscreenElement);
export const leaveFullscreen = () => page.exitFullscreen();

/** Ecrã inteiro e preso na horizontal. O browser pode recusar: continua rodado pela moldura. */
export async function goLandscape() {
  try {
    if (!isFullscreen()) await page.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await window.parent.screen.orientation.lock('landscape');
  } catch { /* fica como está */ }
}
