// Jogar sem internet: depois de aberto uma vez com rede, o jogo fica guardado no telemóvel (ver sw.js).
const FRAME = ['./', 'index.html', 'css/frame.css', 'js/frame.js', 'manifest.webmanifest', 'assets/porto.webp', 'assets/barco.webp']; // a moldura, que se lê fora desta página, e os fundos de ecrãs que ainda não se abriram

const here = (url) => new URL(url, document.baseURI);

/** Tudo o que esta página já leu do próprio site. */
function used() {
  const read = performance.getEntriesByType('resource').map(({ name }) => name);
  const pictures = [...document.images].map(({ src }) => src);
  const files = [...FRAME, window.location.pathname, ...read, ...pictures].map(here).filter(({ origin }) => origin === window.location.origin);
  return [...new Set(files.map(({ origin, pathname }) => origin + pathname))];
}

async function keep() {
  try {
    await navigator.serviceWorker.register(here('sw.js'));
    const { active } = await navigator.serviceWorker.ready;
    active.postMessage(used());
  } catch { /* o telemóvel não deixa: o jogo continua a precisar de rede */ }
}

if ('serviceWorker' in navigator) {
  if (document.readyState === 'complete') keep();
  else window.addEventListener('load', keep, { once: true });
}
