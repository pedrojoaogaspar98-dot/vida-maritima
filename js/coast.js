// A costa a ficar para trás: em viagem, a praia, o cais e a lobá afastam-se à distância verdadeira, até se perderem de vista.
const SINK = [1200, 3000]; // m: o horizonte começa a tapar a costa, e já não se vê nada dela
const HEIGHT = 60;         // m que ela desce até desaparecer

/** Chama-se com tudo o que é de terra já feito: são as malhas soltas que nunca saem do sítio. */
export function createCoast(scene, ocean) {
  const land = scene.rootNodes.filter((node) => node instanceof BABYLON.Mesh && node.isWorldMatrixFrozen).map((mesh) => ({ mesh, x: mesh.position.x, y: mesh.position.y }));
  let shown = 0;
  let hidden = null; // o que estava à vista quando a costa desapareceu
  return {
    /** away: m a que ela está, a leste do lugar de sempre. */
    set(away) {
      if (away === shown) return;
      shown = away;
      ocean.setCoast(away);
      if (away >= SINK[1]) {
        hidden ??= land.filter(({ mesh }) => mesh.isEnabled());
        for (const { mesh } of hidden) mesh.setEnabled(false);
        return;
      }
      if (hidden) for (const { mesh } of hidden) mesh.setEnabled(true);
      hidden = null;
      const down = HEIGHT * Math.max(0, (away - SINK[0]) / (SINK[1] - SINK[0]));
      for (const { mesh, x, y } of land) {
        mesh.position.x = x + away;
        mesh.position.y = y - down;
        mesh.freezeWorldMatrix();
      }
    },
  };
}
