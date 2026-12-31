// A fervura: centenas de peixes a brilhar à superfície, vistos de cima. Cada um aparece, brilha, mexe-se e desaparece noutro sítio; alguns saltam.
// É a placa gráfica que os mexe todos: aqui só se diz onde está o cardume, quanto peixe tem e quanto se espalhou.

// ===== VALORES PARA AFINAR =====
/** Pontos com pouco peixe e com o maior cardume. */
export const PONTOS = [70, 1000];
/** Tamanho de um peixe, em m, do mais pequeno ao maior; os que saltam crescem mais um pouco. */
const TAMANHO = [0.26, 0.52];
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
  return (1.0 + 0.11 * sin(t * 0.55)) * (1.0 + 0.6 * scatter)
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
varying float vSeen;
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
  // Juntos: mais cerrados ao meio.
  vec2 at = school.xy + outward * pow(r.y, 1.2) * school.z * edgeOf(angle, mood.x, mood.y)
    + way * (f - 0.5) * (mix(1.1, 3.2, jumper) + 4.0 * mood.y + 2.4 * length(swim));
  vShine = sin(3.14159 * f) * (0.6 + 0.4 * sin(mood.x * 19.0 + seed * 400.0));
  vSeen = school.w * smoothstep(0.0, 0.2, f) * smoothstep(1.0, 0.8, f);
  float size = mix(${TAMANHO[0].toFixed(2)}, ${TAMANHO[1].toFixed(2)}, r.x) * (1.0 + 0.35 * jumper);
  // Nunca por cima da arte.
  vec2 d = (at - boat.xy) / grow;
  float side = abs(d.x * boat.w - d.y * boat.z);
  float ahead = d.x * boat.z + d.y * boat.w;
  if (uv.x > mood.z || (side < 2.3 && abs(ahead) < 5.6)) size = 0.0;
  vAt = position.xz;
  vec3 middle = vec3(at.x, mood.w + 0.3 + jumper * 1.9 * sin(3.14159 * f), at.y);
  // De longe desenham-se maiores, para se verem; de perto, quase do tamanho deles.
  size *= clamp((viewProjection * vec4(middle, 1.0)).w / 70.0, 0.35, 1.4);
  // O que salta sai de cabeça para cima, dá a volta e entra de cabeça, visto de lado; os outros vão deitados na água.
  float pitch = jumper * 1.15 * cos(3.14159 * f);
  vec3 along = vec3(way.x * cos(pitch), sin(pitch), way.y * cos(pitch));
  vec3 across = normalize(mix(vec3(-way.y, 0.0, way.x), vec3(-way.x * sin(pitch), cos(pitch), -way.y * sin(pitch)), 0.35 + 0.35 * jumper));
  gl_Position = viewProjection * vec4(middle + size * (along * position.x * 1.9 + across * position.z * 0.95), 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 vAt;
varying float vShine;
varying float vSeen;
uniform float night;
uniform float glow;
void main() {
  // Um peixe visto de lado: corpo afilado e rabo em leque.
  float body = 0.46 * sqrt(max(0.0, 1.0 - (vAt.x - 0.18) * (vAt.x - 0.18) / 0.67));
  float tail = (0.1 + 1.5 * (-0.55 - vAt.x)) * step(vAt.x, -0.5);
  float broad = max(body, tail);
  float away = abs(vAt.y);
  float a = smoothstep(broad + 0.12, broad - 0.06, away) * smoothstep(1.0, 0.92, abs(vAt.x)) * vSeen;
  if (a < 0.03) discard;
  // Lombo azul, barriga de prata, e o clarão do sol quando ele se vira.
  vec3 color = mix(vec3(0.46, 0.62, 0.72), vec3(0.92, 0.97, 1.0), smoothstep(0.32, -0.12, vAt.y));
  color = mix(color, vec3(1.0), smoothstep(0.55, 0.9, vShine));
  color *= mix(vec3(1.0), mix(vec3(0.55, 0.66, 0.72), vec3(0.30, 0.95, 0.85), glow), night);
  gl_FragColor = vec4(color, min(1.0, a * 1.1));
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
