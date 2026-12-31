import test from 'node:test';
import assert from 'node:assert/strict';
import { brokenShare } from '../js/seacheck.js';

const picture = (paint) => {
  const pixels = new Uint8Array(160 * 90 * 4);
  for (let i = 0; i < 160 * 90; i++) pixels.set(paint(i), i * 4);
  return pixels;
};

test('mar bom: o vermelho e o azul mudam juntos', () => {
  assert.equal(brokenShare(picture((i) => (i % 7 ? [20, 85, 120, 255] : [200, 220, 230, 255]))), 0);
});
test('mar aos quadrados: o vermelho salta e o azul fica', () => {
  assert.ok(brokenShare(picture((i) => (Math.floor(i / 8) % 3 ? [20, 85, 120, 255] : [255, 255, 121, 255]))) > 0.05);
});
test('sem mar à vista não se decide nada', () => {
  assert.equal(brokenShare(picture(() => [0, 0, 0, 0])), null);
});
