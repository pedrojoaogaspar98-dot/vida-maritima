// A moldura: mostra o jogo (jogo.html) sempre deitado. O Chrome não deixa prender o ecrã antes de um toque; até lá,
// com o telemóvel em pé, é a página que vai rodada (frame.css).
const SIDES = ['Top', 'Right', 'Bottom', 'Left'];
const upright = window.matchMedia('(orientation: portrait)');
const probe = document.createElement('div');
probe.id = 'insets';
const frame = document.createElement('iframe');
frame.title = 'Vida Marítima';
frame.allow = 'fullscreen; autoplay';
frame.src = `jogo.html${window.location.search}`;

/** Diz ao jogo onde estão os recortes do ecrã; em pé, o cimo do jogo é o lado direito. */
function tellInsets() {
  const style = getComputedStyle(probe);
  SIDES.forEach((side, i) => {
    const from = SIDES[(i + (upright.matches ? 1 : 0)) % 4];
    frame.contentDocument?.documentElement?.style.setProperty(`--safe-${side[0].toLowerCase()}`, style[`padding${from}`]);
  });
}

frame.addEventListener('load', () => {
  tellInsets();
  frame.contentWindow.focus(); // para o teclado
});
window.addEventListener('resize', tellInsets);
document.body.append(probe, frame);
