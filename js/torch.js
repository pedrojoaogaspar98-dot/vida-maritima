// A lanterna do mestre: de noite, com a rede a sair e o cerco ainda aberto, aponta-a à abertura, entre a cabeça da rede e a arte. O feixe cai na água e o peixe que lá chega volta para trás (ver gap.js).
// O feixe e a mancha são duas folhas de luz por cima da água, sem mais contas no mar, e por isso servem também para o de reserva.
import { boatMaterials, createWorkshop } from './arte.js';
import { glowMaterial } from './lamps.js';

// ===== VALORES PARA AFINAR =====
/** Metros do meio à beira da mancha na água, ao comprido do feixe e de lado, e quanto brilha; feixe: quanto se vê no ar. */
export const MANCHA = { longa: 17, larga: 12, brilho: 0.95, feixe: 0.95 };
/** Por segundo, a lanterna a seguir a abertura. */
export const SEGUE = 2.2;
// ===============================

const FADE = 0.5;  // s a acender e a apagar
const STEPS = 8;   // troços do feixe
const CELLS = 10;  // quadrados de lado da mancha, para ir com a onda
const ABOVE = 0.25; // m acima da água

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

function lightMaterial(scene, name, size, paint) {
  const texture = new BABYLON.DynamicTexture(name, { width: size, height: size }, scene, false);
  paint(texture.getContext(), size);
  texture.update();
  texture.wrapU = texture.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
  const material = new BABYLON.StandardMaterial(name, scene);
  material.emissiveTexture = texture;
  material.diffuseColor = material.specularColor = BABYLON.Color3.Black();
  material.disableLighting = true;
  material.disableDepthWrite = true;
  material.backFaceCulling = false;
  material.fogEnabled = false;
  material.alphaMode = BABYLON.Constants.ALPHA_ADD;
  material.alpha = 0.99; // só assim se soma ao que está por trás
  return material;
}

/** Luz redonda, com o miolo claro e a água a tremer nela. */
function paintPool(ctx, size) {
  const half = size / 2;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  const light = ctx.createRadialGradient(half, half, 0, half, half, half);
  [[0, '#d9f2d6'], [0.14, '#9fdcc6'], [0.34, '#4b9c92'], [0.58, '#1c5153'], [0.8, '#08201f'], [1, '#000000']].forEach(([at, color]) => light.addColorStop(at, color));
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, size, size);
  // Riscas de onda: umas mais claras e outras mais escuras, mais fracas para a beira.
  for (let i = 0; i < 90; i++) {
    const [angle, away] = [i * 2.4, half * 0.86 * Math.sqrt((i + 0.5) / 90)];
    const [x, y] = [half + Math.cos(angle) * away, half + Math.sin(angle) * away];
    const fade = 1 - away / half;
    ctx.strokeStyle = i % 3 ? `rgba(0,28,34,${0.4 * fade + 0.1})` : `rgba(225,255,240,${0.35 * fade})`;
    ctx.lineWidth = 1.5 + (i % 4);
    ctx.beginPath();
    ctx.ellipse(x, y, 7 + (i % 5) * 2, 2 + (i % 3), 0.3 * Math.sin(i * 1.7), 0, Math.PI);
    ctx.stroke();
  }
}

/** O feixe: forte ao pé da lanterna, apagado dos lados e a desvanecer para o fim. */
function paintBeam(ctx, size) {
  for (let y = 0; y < size; y++) {
    const side = ctx.createLinearGradient(0, 0, size, 0);
    const k = y / (size - 1);
    const power = Math.round(255 * (0.3 + 0.7 * (1 - k) ** 1.5) * Math.min(1, (1 - k) * 3));
    const tone = (part) => `rgb(${[1, 0.94, 0.72].map((c) => Math.round(power * part * c)).join()})`;
    [[0, 0], [0.25, 0.22], [0.5, 1], [0.75, 0.22], [1, 0]].forEach(([at, part]) => side.addColorStop(at, tone(part)));
    ctx.fillStyle = side;
    ctx.fillRect(0, size - 1 - y, size, 1);
  }
}

function sheet(scene, name, material, across, along) {
  const mesh = new BABYLON.Mesh(name, scene);
  const [positions, uvs, indices] = [[], [], []];
  for (let j = 0; j <= along; j++) {
    for (let i = 0; i <= across; i++) {
      positions.push(0, 0, 0);
      uvs.push(i / across, j / along);
      if (i === across || j === along) continue;
      const a = j * (across + 1) + i;
      indices.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1);
    }
  }
  const data = new BABYLON.VertexData();
  Object.assign(data, { positions, uvs, indices });
  data.applyToMesh(mesh, true);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.setEnabled(false);
  return { mesh, positions };
}

export function createTorch({ scene, boat, ocean }) {
  const mats = boatMaterials(scene);
  const body = new BABYLON.TransformNode('torch', scene);
  body.parent = boat.root;
  const shop = createWorkshop(scene);
  shop.cylinder(mats.metal, [0.07, 0.07, 0.24], [0, 0, 0], [Math.PI / 2, 0, 0], 8);
  shop.cylinder(mats.white, [0.15, 0.09, 0.1], [0, 0, 0.16], [Math.PI / 2, 0, 0], 10);
  shop.finish(body);
  body.setEnabled(false);
  const glow = BABYLON.MeshBuilder.CreatePlane('torch-glow', { size: 1 }, scene);
  glow.material = glowMaterial(scene);
  glow.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
  glow.isPickable = false;
  glow.setEnabled(false);
  const pool = sheet(scene, 'torch-pool', lightMaterial(scene, 'torch-pool', 128, paintPool), CELLS, CELLS);
  const beam = sheet(scene, 'torch-beam', lightMaterial(scene, 'torch-beam', 64, paintBeam), 2, STEPS);
  const from = v3(0, 0, 0);
  let lit = 0;     // 0 apagada, 1 acesa
  let spot = null; // onde a luz bate na água

  /** A mancha, ao comprido do feixe e a subir e descer com a onda. */
  function layPool(way) {
    const [sin, cos] = [Math.sin(way), Math.cos(way)];
    for (let j = 0, n = 0; j <= CELLS; j++) {
      for (let i = 0; i <= CELLS; i++, n += 3) {
        const [a, b] = [(i / CELLS * 2 - 1) * MANCHA.larga, (j / CELLS * 2 - 1) * MANCHA.longa];
        const [x, z] = [spot.x + a * cos + b * sin, spot.z - a * sin + b * cos];
        pool.positions[n] = x;
        pool.positions[n + 1] = ocean.heightAt(x, z) + ABOVE;
        pool.positions[n + 2] = z;
      }
    }
    pool.mesh.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pool.positions);
  }

  /** O feixe, sempre de frente para quem vê. */
  function layBeam(eye) {
    const to = v3(spot.x, ABOVE, spot.z);
    const along = to.subtract(from);
    const side = BABYLON.Vector3.Cross(along, eye.subtract(from)).normalize();
    for (let j = 0, n = 0; j <= STEPS; j++) {
      const k = j / STEPS;
      const half = 0.4 + (MANCHA.larga * 0.55 - 0.4) * k;
      for (let i = -1; i <= 1; i++, n += 3) {
        for (const [axis, key] of ['x', 'y', 'z'].entries()) beam.positions[n + axis] = from[key] + along[key] * k + side[key] * half * i;
      }
    }
    beam.mesh.updateVerticesData(BABYLON.VertexBuffer.PositionKind, beam.positions);
  }

  return {
    /** Acesa e a bater na água. */
    get lit() { return lit > 0.5; },
    /** at: o sítio da abertura para onde o mestre aponta; null: apagada. night: quanto é noite, de 0 a 1. */
    update(dt, at, night, eye) {
      const on = at !== null && night > 0;
      lit = Math.max(0, Math.min(1, lit + (on ? dt : -dt) / FADE));
      const shown = lit > 0;
      for (const part of [body, glow, pool.mesh, beam.mesh]) part.setEnabled(shown);
      if (!on) boat.aim = null;
      if (!shown) {
        spot = null;
        return;
      }
      if (at) {
        const k = spot ? 1 - Math.exp(-SEGUE * dt) : 1;
        spot = { x: (spot?.x ?? 0) + (at.x - (spot?.x ?? 0)) * k, z: (spot?.z ?? 0) + (at.z - (spot?.z ?? 0)) * k };
        const [dx, dz] = [spot.x - boat.position.x, spot.z - boat.position.z];
        boat.aim = Math.atan2(dx, dz) - boat.heading; // para onde o mestre se vira, a partir da proa
      }
      body.position.copyFrom(boat.torchAt());
      body.rotation.set(0.12, boat.aim ?? body.rotation.y, 0);
      BABYLON.Vector3.TransformCoordinatesToRef(body.position, boat.root.getWorldMatrix(), from);
      glow.position.copyFrom(from);
      glow.scaling.setAll(boat.grow * 1.3);
      const power = lit * night;
      pool.mesh.material.emissiveTexture.level = MANCHA.brilho * power;
      beam.mesh.material.emissiveTexture.level = MANCHA.feixe * power;
      layPool(Math.atan2(spot.x - from.x, spot.z - from.z));
      layBeam(eye);
    },
  };
}
