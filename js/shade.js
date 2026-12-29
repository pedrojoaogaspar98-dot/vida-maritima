// Sombras em terra: abrigos, redes, lobá, barcos na areia e gente. As da arte fazem-se em arte.js e as que caem na água em ocean.js.
const MAP = 2048;                                        // pontos do mapa de sombras
const AREA = { x: 86, z: -205, half: 88 };               // m: a parte da praia onde há coisas a fazer sombra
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
  light.position = new BABYLON.Vector3(AREA.x, 0, AREA.z).subtract(sun.direction.scale(FAR));
  light.shadowFrustumSize = AREA.half * 2;
  light.shadowMinZ = 20;
  light.shadowMaxZ = FAR * 2;
  light.includedOnlyMeshes = still;
  sun.excludedMeshes = still;

  const shadows = new BABYLON.ShadowGenerator(MAP, light);
  shadows.usePercentageCloserFiltering = true;
  shadows.filteringQuality = BABYLON.ShadowGenerator.QUALITY_LOW;
  shadows.bias = 0.0015;
  shadows.normalBias = 0.03;
  shadows.setDarkness(0.2);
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
    return scene.meshes.filter((mesh) => {
      if (still.includes(mesh) || casters.includes(mesh) || !mesh.isEnabled() || !mesh.getTotalVertices() || mesh.name === 'ocean' || mesh.name === 'sky') return false;
      const { centerWorld: at, radiusWorld } = mesh.getBoundingInfo().boundingSphere;
      return radiusWorld < 25 && Math.abs(at.x - AREA.x) < AREA.half && Math.abs(at.z - AREA.z) < AREA.half;
    });
  }

  return {
    /** ashore: a câmara está em terra; só então as sombras se mexem, para no mar não pesarem nada. */
    update(dt, ashore) {
      light.intensity = sun.intensity;
      light.diffuse = sun.diffuse;
      if (settling > 0 && (settling -= dt) <= 0 && !busy) map.refreshRate = ONCE;
      if (ashore !== busy) {
        busy = ashore;
        wait = 0;
        map.renderList = casters;
        map.refreshRate = busy || settling > 0 ? OFTEN : ONCE;
      }
      if (!busy || (wait -= dt) > 0) return;
      wait = EVERY;
      map.renderList = [...casters, ...visitors()];
    },
  };
}
