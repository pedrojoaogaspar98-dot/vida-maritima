// Sombras em terra: abrigos, redes, lobá, barcos na areia e gente. As da arte fazem-se em arte.js e as que caem na água em ocean.js.
const MAP = 2048;                                        // pontos do mapa de sombras
const AREA = { x: 86, z: -205, half: 88 };               // m: a parte da praia onde há coisas a fazer sombra
const YARD = { half: 34, out: 14 };                      // m: durante a venda, o mapa todo para a gente dela; out: do barco para terra
const SUN = [0.42, 1.0];                                 // rad de altura do sol, de manhã cedo e ao meio-dia
const FAR = 220;                                         // m do meio da praia até onde está a luz
const GROUND = ['beach-sand', 'beach-cliff', 'port-earth', 'loba-floor']; // recebem sombra, mas não a fazem
const PALMS = ['port-concreteDark', 'port-green'];       // só fazem sombra
const STILL = /^(beach-|loba-)/;                         // o que nunca sai do sítio
const SETTLE = 3;                                        // s, ao abrir, a refazer as sombras até tudo estar pronto
const EVERY = 0.4;                                       // s entre duas contagens de quem está em terra

/** Chama-se com a praia e a lobá já feitas. sun: a luz do sol, que estas malhas trocam por outra igual, com sombras. */
export function createShade(scene, sun) {
  const nameOf = (mesh) => (mesh.name.startsWith('port-') ? mesh.name : mesh.material?.name ?? '');
  const still = scene.meshes.filter((mesh) => STILL.test(nameOf(mesh)) || GROUND.includes(nameOf(mesh)));
  const casters = [...still.filter((mesh) => !GROUND.includes(nameOf(mesh))), ...scene.meshes.filter((mesh) => PALMS.includes(mesh.name))];

  const light = new BABYLON.DirectionalLight('shore-sun', sun.direction, scene);
  light.includedOnlyMeshes = still;
  sun.excludedMeshes = still;

  const shadows = new BABYLON.ShadowGenerator(MAP, light);
  shadows.usePercentageCloserFiltering = true;
  shadows.filteringQuality = BABYLON.ShadowGenerator.QUALITY_LOW;
  shadows.normalBias = 0.03;
  shadows.setDarkness(0.2);

  /** Aponta a luz: de que lado vem é sempre o do sol; a altura, a da hora. around: { x, z }, a venda, ou null. */
  let aimed = '';
  function aim(height, around) {
    const spot = around ? { x: around.x + YARD.out, z: around.z, half: YARD.half } : AREA;
    const key = [height, Math.round(spot.x / 4), Math.round(spot.z / 4)].join();
    if (key === aimed) return;
    aimed = key;
    const { x, z } = sun.direction;
    const [flat, up] = [Math.hypot(x, z), SUN[0] + (SUN[1] - SUN[0]) * height];
    light.direction = new BABYLON.Vector3((x / flat) * Math.cos(up), -Math.sin(up), (z / flat) * Math.cos(up));
    light.position = new BABYLON.Vector3(spot.x, 0, spot.z).subtract(light.direction.scale(FAR));
    light.shadowFrustumSize = spot.half * 2;
    light.shadowMinZ = FAR - spot.half * 1.3;
    light.shadowMaxZ = FAR + spot.half * 1.3;
    shadows.bias = 0.09 / (spot.half * 2.6); // 9 cm, para a sombra sair dos pés
  }
  aim(0.5, null);

  const map = shadows.getShadowMap();
  const { REFRESHRATE_RENDER_ONCE: ONCE, REFRESHRATE_RENDER_ONEVERYTWOFRAMES: OFTEN } = BABYLON.RenderTargetTexture;
  map.renderList = casters;
  map.refreshRate = OFTEN;
  for (const mesh of still) mesh.receiveShadows = true;

  let busy = false; // há gente em terra à vista
  let wait = 0;
  let settling = SETTLE;

  /** Quem está agora na praia, além do que lá está sempre. */
  function visitors() {
    const yard = scene.getTransformNodeByName('yard');
    return scene.meshes.filter((mesh) => {
      if (still.includes(mesh) || casters.includes(mesh) || !mesh.isEnabled() || !mesh.getTotalVertices() || mesh.name === 'ocean' || mesh.name === 'sky' || mesh.name === 'swash') return false;
      if (yard && mesh.parent === yard && !/glow|fish/.test(mesh.name)) return true; // gente e caixas, que se desenham longe do sítio delas
      const { centerWorld: at, radiusWorld } = mesh.getBoundingInfo().boundingSphere;
      return radiusWorld < 25 && Math.abs(at.x - AREA.x) < AREA.half && Math.abs(at.z - AREA.z) < AREA.half;
    });
  }

  return {
    /** ashore: a câmara está em terra; só então as sombras se mexem, para no mar não pesarem nada. height: altura do sol, de 0 a 1; around: onde é a venda, ou null. */
    update(dt, ashore, height, around) {
      light.intensity = sun.intensity;
      light.diffuse = sun.diffuse;
      if (settling > 0 && (settling -= dt) <= 0 && !busy) map.refreshRate = ONCE;
      if (ashore !== busy) {
        busy = ashore;
        if (!busy) aim(height, null);
        wait = 0;
        map.renderList = casters;
        map.refreshRate = busy || settling > 0 ? OFTEN : ONCE;
      }
      if (busy) aim(height, around);
      if (!busy || (wait -= dt) > 0) return;
      wait = EVERY;
      map.renderList = [...casters, ...visitors()];
    },
  };
}
