// A beira da água: a espuma que sobe e desce na areia, a película de água que ela traz e a areia molhada, mais escura, até onde chegou.
// É uma tira fina pousada na areia, por cima do sítio onde o mar acaba, para nunca se ver um corte a direito.

const SPAN = [-3.2, 4.6];  // m: do mar para terra, a contar da linha da água
const RISE = 0.03;         // m acima da areia
const AFLOAT = 0.17;       // m acima do nível do mar, do lado da água, para a ondulação não a tapar
const STEPS = 26;

const VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec2 spot;
varying vec3 at;
void main() {
  vec4 p = world * vec4(position, 1.0);
  spot = uv;
  at = p.xyz;
  gl_Position = viewProjection * p;
}`;

// spot.x: m para terra desde a linha da água; spot.y: m ao longo da praia.
const FRAGMENT = `
precision highp float;
varying vec2 spot;
varying vec3 at;
uniform sampler2D ripples;
uniform float time;
uniform float light;
uniform float fogDensity;
uniform vec3 eye;

void main() {
  vec3 a = texture2D(ripples, vec2(spot.y * 0.031, spot.x * 0.045 + time * 0.006)).xyz;
  vec3 b = texture2D(ripples, vec2(spot.y * 0.13 - time * 0.01, spot.x * 0.17)).xyz;
  vec3 c = texture2D(ripples, vec2(spot.x * 0.61, spot.y * 0.47) + b.xy * 0.25).xyz;
  // Até onde a onda chega agora, em línguas desencontradas.
  float turn = time * 0.62 + spot.y * 0.09 + a.z * 5.0;
  float scallop = (a.x - 0.5) * 1.5 + (b.z - 0.5) * 0.9;
  float reach = 1.5 + 1.0 * sin(turn) + scallop;
  float gap = reach - spot.x;
  float going = 0.5 - 0.5 * cos(turn); // a recuar deixa a espuma rota para trás
  // Areia molhada, até onde as maiores chegam.
  float damp = 0.5 * (1.0 - smoothstep(1.7, 3.9, spot.x - scallop * 0.7)) * smoothstep(-1.0, 0.2, spot.x);
  vec3 color = vec3(0.20, 0.13, 0.06);
  float alpha = damp;
  // A película de água.
  float film = smoothstep(0.0, 0.12, gap) * mix(0.8, 0.16, smoothstep(0.3, 2.2, spot.x));
  color = mix(color, vec3(0.42, 0.68, 0.66), film / max(film + alpha * (1.0 - film), 0.001));
  alpha = film + alpha * (1.0 - film);
  // A espuma: cheia na frente da onda, em renda para trás, e a rebentação na linha da água.
  float web = 1.0 - min(1.0, 4.5 * min(abs(b.x - 0.5), abs(c.y - 0.5)));
  float front = smoothstep(0.0, 0.07, gap) * (1.0 - smoothstep(0.18, 0.75 + 0.5 * b.y, gap));
  float trail = smoothstep(0.0, 0.1, gap) * (1.0 - smoothstep(0.8, 3.4, gap)) * smoothstep(0.35, 0.8, web + 0.35 * going);
  float surf = (1.0 - smoothstep(0.5, 1.7, abs(spot.x + 0.75) + (b.z - 0.5) * 1.6)) * smoothstep(0.32, 0.62, 0.45 * web + 0.5 * c.z + 0.3 * a.z);
  float foam = clamp(max(front * (0.6 + 0.5 * c.z), max(trail * 0.55, surf * 0.7)), 0.0, 0.92);
  color = mix(color, vec3(0.96, 0.98, 0.97), foam / max(foam + alpha * (1.0 - foam), 0.001));
  alpha = foam + alpha * (1.0 - foam);
  float away = distance(eye, at) * fogDensity;
  alpha *= smoothstep(${SPAN[0].toFixed(1)}, ${(SPAN[0] + 1.6).toFixed(1)}, spot.x) * exp(-away * away);
  gl_FragColor = vec4(color * light, alpha);
}`;

/** profile(z): a areia em z, do mar para terra, [[x, altura], ...], com os mesmos nós da malha dela; nodes: os z desses nós; ripples: a ondulação do mar. */
export function createSwash(scene, { profile, nodes }, ripples) {
  const [positions, uvs, indices] = [[], [], []];
  for (const [n, z] of nodes.entries()) {
    const rows = profile(z);
    const sandAt = (x) => {
      const next = Math.max(1, rows.findIndex(([px]) => px >= x));
      const [[ax, ay], [bx, by]] = [rows[next - 1], rows[next]];
      return ay + ((by - ay) * (x - ax)) / (bx - ax);
    };
    let edge = rows[0][0];
    while (sandAt(edge) < 0) edge += 0.02;
    for (let i = 0; i <= STEPS; i++) {
      const s = SPAN[0] + ((SPAN[1] - SPAN[0]) * i) / STEPS;
      positions.push(edge + s, Math.max(sandAt(edge + s) + RISE, AFLOAT), z);
      uvs.push(s, z);
      if (n && i) {
        const at = n * (STEPS + 1) + i;
        indices.push(at, at - 1, at - STEPS - 1, at - 1, at - STEPS - 2, at - STEPS - 1);
      }
    }
  }
  const mesh = new BABYLON.Mesh('swash', scene);
  Object.assign(new BABYLON.VertexData(), { positions, uvs, indices }).applyToMesh(mesh);
  const material = new BABYLON.ShaderMaterial('swash', scene, { vertexSource: VERTEX, fragmentSource: FRAGMENT }, {
    attributes: ['position', 'uv'],
    uniforms: ['world', 'viewProjection', 'time', 'light', 'fogDensity', 'eye'],
    samplers: ['ripples'],
    needAlphaBlending: true,
  });
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  material.setTexture('ripples', ripples);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix(); // é de terra: afasta-se com ela (ver coast.js)
  let time = 0;
  return {
    /** night e sun: escuridão e altura do sol, de 0 a 1. */
    update(dt, night, sun) {
      if (!mesh.isEnabled()) return;
      time = (time + dt) % 6283;
      material.setFloat('time', time);
      material.setFloat('light', (0.8 + 0.2 * sun) * (1 - 0.7 * night));
      material.setFloat('fogDensity', scene.fogDensity);
      material.setVector3('eye', scene.activeCamera.globalPosition);
    },
  };
}
