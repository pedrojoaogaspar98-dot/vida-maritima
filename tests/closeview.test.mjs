import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ABRE, ESPACO, fit } from '../js/closeview.js';

const ring = (radius, x = 0, z = 0) => Array.from({ length: 40 }, (_, i) => [x + radius * Math.cos(i * 0.157), 0, z + radius * Math.sin(i * 0.157)]);
const view = { yaw: 0.6, tilt: 0.64, fov: ABRE, aspect: 2.24, space: ESPACO };

/** Onde cada ponto aparece no ecrã, de -1 a 1. */
function project(points, { eye, aim }, { fov, aspect }) {
  const norm = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };
  const dot = (a, b) => a.reduce((s, c, i) => s + c * b[i], 0);
  const f = norm(aim.map((c, i) => c - eye[i]));
  const r = norm([f[2], 0, -f[0]]);
  const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
  const tall = Math.tan(fov / 2);
  return points.map((p) => {
    const d = p.map((c, i) => c - eye[i]);
    return [dot(d, r) / (dot(d, f) * tall * aspect), dot(d, u) / (dot(d, f) * tall)];
  });
}

test('cabe tudo no espaço livre, e toca-lhe na borda', () => {
  for (const radius of [50, 20, 4]) {
    const seen = project(ring(radius, 30, -12), fit(ring(radius, 30, -12), view), view);
    const [wide, high, low] = [Math.max(...seen.map(([x]) => Math.abs(x))), Math.max(...seen.map(([, y]) => y)), Math.min(...seen.map(([, y]) => y))];
    assert.ok(wide <= ESPACO.lado + 1e-6 && high <= ESPACO.cima + 1e-6 && low >= -ESPACO.baixo - 1e-6);
    assert.ok(Math.abs(wide - ESPACO.lado) < 1e-6 || (Math.abs(high - ESPACO.cima) < 1e-6 && Math.abs(low + ESPACO.baixo) < 1e-6));
    assert.ok(Math.abs(Math.max(...seen.map(([x]) => x)) + Math.min(...seen.map(([x]) => x))) < 0.08); // ao meio
  }
});

test('chega-se à medida que a rede encolhe, sem saltos', () => {
  let before = fit(ring(50), view).eye;
  for (let radius = 49.5; radius > 3; radius -= 0.5) {
    const { eye } = fit(ring(radius), view);
    assert.ok(eye[1] < before[1]);
    assert.ok(Math.hypot(...eye.map((c, i) => c - before[i])) < 1.5);
    before = eye;
  }
});
