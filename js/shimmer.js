// A fervura: centenas de peixes a brilhar à superfície, vistos de cima. Cada ponto aparece, brilha, mexe-se e desaparece noutro sítio.
// É a placa gráfica que os mexe todos: aqui só se diz onde está o cardume, quanto peixe tem e quanto se espalhou.

// ===== VALORES PARA AFINAR =====
/** Pontos com pouco peixe e com o maior cardume. */
export const PONTOS = [70, 1000];
/** Tamanho de um peixe, em m, do mais pequeno ao maior; os que saltam crescem mais um pouco. */
const TAMANHO = [0.28, 0.62];
/** Tamanho da zona, em vezes o raio do cardume: com pouco peixe e com muito. */
const ZONA = [0.5, 1];
// ===============================

const FULL_SWIM = 0.45; // m/s: daqui para cima, todos os pontos vão com o cardume
const MOST = 160; // caixas do maior cardume

/** Quantos pontos e que zona tem um cardume: quanto mais peixe, mais e maior. */
export function boilOf({ boxes, radius }) {
  const k = Math.max(0, Math.min(1, boxes / MOST));
  return {
    dots: Math.round(PONTOS[0] + (PONTOS[1] - PONTOS[0]) * k ** 0.85),
    radius: radius * (ZONA[0] + (ZONA[1] - ZONA[0]) * Math.sqrt(k)),
  };
}

/** A beira do cardume, viva: muda de forma, aperta e alarga; assustado, abre-se. Igual para os pontos e para a sombra na água (ver ocean.js). */
export const EDGE = `
float edgeOf(float a, float t, float scatter) {
  return (1.0 + 0.11 * sin(t * 0.55)) * (1.0 + 0.9 * scatter)
    * (1.0 + 0.20 * sin(2.0 * a + t * 0.31) + 0.13 * sin(3.0 * a - t * 0.43 + 1.0) + 0.06 * sin(5.0 * a + t * 0.7));
}`;

const VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 viewProjection;
uniform vec4 school;   // x, z, raio e quanto se vê
uniform vec4 mood;     // tempo, quanto se espalhou, parte dos pontos que há e altura da água
uniform vec4 boat;     // x, z, seno e cosseno do rumo
uniform vec2 swim;     // para onde o cardume nada e com que pressa, até 1
uniform float grow;    // vezes que a arte está maior
varying vec2 vAt;
varying float vShine;
${EDGE}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float seed = uv.y;
  float jumper = step(0.86, fract(seed * 7.31));
  float q = mood.x / mix(0.55, 1.5, fract(seed * 3.7)) + seed * 31.0;
  float turn = mod(floor(q), 97.0);
  float f = fract(q);
  vec2 r = vec2(hash(vec2(seed * 91.7, turn)), hash(vec2(turn * 1.7, seed * 57.3)));
  float angle = r.x * 6.28318;
  vec2 outward = vec2(cos(angle), sin(angle));
  float course = 6.28318 * hash(vec2(turn, seed * 13.1));
  // Andam quase todos para onde o cardume vai: é assim que se lê o rumo dele.
  vec2 way = normalize(mix(vec2(cos(course), sin(course)), outward, 0.85 * mood.y) + 1.7 * swim);
  vec2 at = school.xy + outward * pow(r.y, 0.58) * school.z * edgeOf(angle, mood.x, mood.y)
    + way * (f - 0.5) * (mix(1.1, 2.8, jumper) + 7.0 * mood.y + 2.4 * length(swim));
  vShine = sin(3.14159 * f) * (0.6 + 0.4 * sin(mood.x * 19.0 + seed * 400.0)) * school.w;
  float size = mix(${TAMANHO[0].toFixed(2)}, ${TAMANHO[1].toFixed(2)}, r.x) * (1.0 + 0.6 * jumper * sin(3.14159 * f));
  // Nunca por cima da arte.
  vec2 d = (at - boat.xy) / grow;
  float side = abs(d.x * boat.w - d.y * boat.z);
  float ahead = d.x * boat.z + d.y * boat.w;
  if (uv.x > mood.z || (side < 2.3 && abs(ahead) < 5.6)) size = 0.0;
  vAt = position.xz;
  vec2 p = at + size * (way * position.x * 1.9 + vec2(-way.y, way.x) * position.z);
  gl_Position = viewProjection * vec4(p.x, mood.w + 0.35 + jumper * 1.2 * sin(3.14159 * f), p.y, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 vAt;
varying float vShine;
uniform float night;
uniform float glow;
void main() {
  float a = smoothstep(1.0, 0.25, length(vAt)) * vShine;
  if (a < 0.02) discard;
  vec3 color = mix(vec3(0.70, 0.84, 0.90), vec3(1.0), smoothstep(0.35, 0.8, vShine));
  color = mix(color, mix(vec3(0.42, 0.54, 0.60), vec3(0.30, 0.95, 0.85), glow), night);
  gl_FragColor = vec4(color, min(1.0, a * 1.25));
}`;

export function createShimmer(scene, ocean) {
  const material = new BABYLON.ShaderMaterial('shimmer', scene, { vertexSource: VERTEX, fragmentSource: FRAGMENT }, {
    attributes: ['position', 'uv'],
    uniforms: ['viewProjection', 'school', 'mood', 'boat', 'swim', 'grow', 'night', 'glow'],
    needAlphaBlending: true,
  });
  material.backFaceCulling = false;
  const count = PONTOS[1];
  const [positions, uvs, indices] = [[], [], []];
  for (let i = 0; i < count; i++) {
    const seed = (i * 0.61803 + 0.137) % 1;
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      positions.push(x, 0, z);
      uvs.push((i + 0.5) / count, seed);
    }
    indices.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const mesh = new BABYLON.Mesh('shimmer', scene);
  Object.assign(new BABYLON.VertexData(), { positions, uvs, indices }).applyToMesh(mesh);
  mesh.material = material;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.isPickable = false;
  mesh.setEnabled(false);
  const swim = new BABYLON.Vector2(0, 0);
  const [school, mood, place] = Array.from({ length: 3 }, () => new BABYLON.Vector4(0, 0, 0, 0));

  return {
    /** Onde está, quantos pontos, quanto se vê e quanto se espalhou, de 0 a 1. time: o mesmo da sombra. stride: m/s a que nada, { x, z }. */
    show({ x, z, radius, dots, strength, scatter, time, stride }, boat, { night, glow }) {
      mesh.setEnabled(strength > 0.01);
      if (strength <= 0.01) return;
      material.setVector4('school', school.set(x, z, radius, strength));
      material.setVector4('mood', mood.set(time, scatter, dots / count, ocean.heightAt(x, z)));
      material.setVector4('boat', place.set(boat.position.x, boat.position.z, Math.sin(boat.heading), Math.cos(boat.heading)));
      const fast = Math.max(FULL_SWIM, Math.hypot(stride.x, stride.z));
      swim.set(swim.x + 0.03 * (stride.x / fast - swim.x), swim.y + 0.03 * (stride.z / fast - swim.y)); // vira aos poucos
      material.setVector2('swim', swim);
      material.setFloat('grow', boat.grow);
      material.setFloat('night', night);
      material.setFloat('glow', glow);
    },
  };
}
