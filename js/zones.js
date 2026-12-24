// Zonas de pesca no mar: posições, boias à volta e marcador 🐟 visível ao longe.

const RADIUS = 30; // m
const POSITIONS = [[-170, 60], [-250, -260], [-330, 330]]; // x, z
const BUOYS = 10;
const BUOY_RANGE = 400;   // m: mais longe não se veem, não vale a pena animar
const MARKER_SIZE = 7;    // m
const MARKER_NEAR = 110;  // m: a partir daqui o marcador cresce para continuar legível

function createMarkerMaterial(scene) {
  const size = 256;
  const texture = new BABYLON.DynamicTexture('zone-marker', size, scene, true);
  const ctx = texture.getContext();
  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 10, 0, 2 * Math.PI);
  ctx.fillStyle = 'rgba(8, 50, 72, .8)';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.font = '140px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText('🐟', size / 2, size / 2 + 8);
  texture.update();
  texture.hasAlpha = true;

  const material = new BABYLON.StandardMaterial('zone-marker', scene);
  material.diffuseTexture = texture;
  material.useAlphaFromDiffuseTexture = true;
  material.emissiveColor = BABYLON.Color3.White();
  material.disableLighting = true;
  material.fogEnabled = false;
  return material;
}

function createBuoySource(scene) {
  const material = new BABYLON.StandardMaterial('zone-buoy', scene);
  material.diffuseColor = BABYLON.Color3.FromHexString('#e8641f');
  const buoy = BABYLON.MeshBuilder.CreateSphere('zone-buoy', { diameter: 0.9, segments: 6 }, scene);
  buoy.material = material;
  buoy.isPickable = false;
  buoy.isVisible = false; // só serve de molde às instâncias
  return buoy;
}

export function createZones(scene) {
  const markerMaterial = createMarkerMaterial(scene);
  const buoySource = createBuoySource(scene);

  const zones = POSITIONS.map(([x, z]) => {
    const marker = BABYLON.MeshBuilder.CreatePlane('zone-marker', { size: 1 }, scene);
    marker.material = markerMaterial;
    marker.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    marker.isPickable = false;
    const buoys = Array.from({ length: BUOYS }, (_, i) => {
      const angle = (i / BUOYS) * 2 * Math.PI;
      const buoy = buoySource.createInstance('zone-buoy');
      buoy.position.set(x + Math.cos(angle) * RADIUS, 0, z + Math.sin(angle) * RADIUS);
      return buoy;
    });
    return { x, z, radius: RADIUS, cooldown: 0, marker, buoys };
  });

  return {
    list: zones,

    /** Zona onde está o ponto, ou undefined. */
    at: ({ x, z }) => zones.find((zone) => Math.hypot(x - zone.x, z - zone.z) < zone.radius),

    update(dt, boat, ocean) {
      for (const zone of zones) {
        zone.cooldown = Math.max(0, zone.cooldown - dt);
        const distance = Math.hypot(boat.position.x - zone.x, boat.position.z - zone.z);

        // Desvanece ao entrar na zona, para não tapar o barco.
        const size = MARKER_SIZE * Math.max(1, distance / MARKER_NEAR);
        const near = Math.max(0, Math.min(1, (distance - RADIUS) / RADIUS));
        zone.marker.scaling.setAll(size);
        zone.marker.position.set(zone.x, 4 + size / 2, zone.z);
        zone.marker.visibility = near * (zone.cooldown > 0 ? 0.4 : 1);

        const visible = distance < BUOY_RANGE;
        for (const buoy of zone.buoys) {
          buoy.setEnabled(visible);
          if (visible) buoy.position.y = ocean.heightAt(buoy.position.x, buoy.position.z) + 0.1;
        }
      }
    },
  };
}
