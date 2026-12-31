// Verifica, no próprio telemóvel, se a placa gráfica desenha bem o mar: há umas que se enganam nas contas e o deixam aos quadrados às cores.

const [WIDTH, HEIGHT] = [160, 90]; // px da imagem de prova
const EVERY = 4;     // s entre provas
const SOON = 0.25;   // s até tentar outra vez, se não havia mar na imagem
const ENOUGH = 2000; // px de mar que a prova precisa de ter
const WRONG = 0.006; // parte dos pontos estragados a partir da qual o mar não serve

/** Parte dos pontos em que o vermelho dá um salto e o azul não: na água verdadeira mudam sempre os dois. null: não há mar que chegue na imagem. */
export function brokenShare(pixels, width = WIDTH) {
  let [sea, wrong] = [0, 0];
  for (let i = 4; i < pixels.length; i += 4) {
    if ((i / 4) % width === 0 || pixels[i + 3] < 250 || pixels[i - 1] < 250) continue;
    sea += 1;
    if (Math.abs(pixels[i] - pixels[i - 4]) > 40 && Math.abs(pixels[i + 2] - pixels[i - 2]) < 8) wrong += 1;
  }
  return sea < ENOUGH ? null : wrong / sea;
}

/** spare: a receita de reserva, que não se verifica. */
export function createSeaCheck(scene, mesh, spare) {
  let bad = false; // esta placa gráfica engana-se: fica a receita de reserva em todas as vistas
  let wait = 0;
  let busy = false;
  let photo = null;

  async function look() {
    if (!photo) {
      photo = new BABYLON.RenderTargetTexture('sea-check', { width: WIDTH, height: HEIGHT }, scene, false);
      photo.renderList = [mesh];
      photo.clearColor = new BABYLON.Color4(0, 0, 0, 0);
    }
    photo.activeCamera = scene.activeCamera;
    photo.render();
    const share = brokenShare(await photo.readPixels());
    if (share === null) wait = SOON;
    else if (share > WRONG) bad = true;
  }

  return {
    get bad() { return bad; },
    update(dt) {
      wait -= dt;
      if (busy || bad || wait > 0 || mesh.material === spare || !scene.activeCamera) return;
      wait = EVERY;
      busy = true;
      look().catch(() => { wait = Infinity; }).finally(() => { busy = false; }); // sem prova, fica o mar normal
    },
  };
}
