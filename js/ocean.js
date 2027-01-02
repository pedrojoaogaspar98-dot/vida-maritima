// Oceano: ondas partilhadas entre a GPU (malha) e a CPU (flutuação do barco).
import { here } from './bases.js';
import { MARKS } from './ringview.js';
import { EDGE } from './shimmer.js';
import { LINE, PLUME } from './waters.js';
import { createSeaCheck } from './seacheck.js';
import { CUBA } from './weight.js';

const FAR = 8000; // m: fora de vista
const SHELF = 0.0087; // por m: da areia (0) à boia da arte (1) a água escurece com o fundo (SEABED, em beach.js)
const SHORE = { x: 46.5, north: -88 }; // m: onde a água acaba na areia (wanderAt, em beach.js) e onde a praia dá lugar ao cais

const GRAVITY = 9.81;
const CELL = 2;            // tamanho da célula perto do barco (m)
const HALF_CELLS = 64;     // células para cada lado
const UNIFORM_CELLS = 32;  // células de tamanho fixo antes de começarem a crescer
const GROWTH = 1.16;

const LULL = 0.8; // parte da altura que a vaga perde na beira, durante a venda
// Direção (x, z), comprimento de onda (m) e amplitude (m).
const WAVES = [
  { dir: [0.80, 0.60], length: 62, amp: 0.34 },
  { dir: [0.96, -0.28], length: 37, amp: 0.20 },
  { dir: [0.28, 0.96], length: 23, amp: 0.11 },
  { dir: [-0.60, 0.80], length: 14, amp: 0.05 },
].map(({ dir, length, amp }) => {
  const k = (2 * Math.PI) / length;
  return { kx: dir[0] * k, kz: dir[1] * k, amp, calm: amp, omega: Math.sqrt(GRAVITY * k), phase: 0 };
});

const VERTEX = `
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
uniform vec2 center;
uniform vec4 waves[${WAVES.length}];
varying vec3 vPos;
varying float vFade;
void main() {
  vec3 p = (world * vec4(position, 1.0)).xyz;
  vFade = 1.0 - smoothstep(90.0, 450.0, distance(p.xz, center));
  float h = 0.0;
  for (int i = 0; i < ${WAVES.length}; i++) {
    h += waves[i].z * sin(dot(waves[i].xy, p.xz) - waves[i].w);
  }
  p.y += h * vFade;
  vPos = p;
  gl_Position = viewProjection * vec4(p, 1.0);
}`;

const glsl = (n) => n.toFixed(3); // número com ponto, como a GPU pede

// O que a página diz ao mar, igual para todas as receitas.
const DECLARATIONS = `
precision highp float;
varying vec3 vPos;
varying float vFade;
uniform vec4 waves[${WAVES.length}];
uniform vec4 ripple;      // deslocamento das duas camadas de ondulação fina
uniform vec3 eye;
uniform vec3 sunDir;
uniform vec3 horizonColor;
uniform vec3 zenithColor;
uniform float fogDensity;
uniform vec4 boat;        // x, z, sin(rumo), cos(rumo)
uniform vec4 boatFit;     // escala, nível, inclinação e adorno
uniform float boatSpeed;
uniform vec4 moored;      // dourado, na beira: x, z, sin(rumo), cos(rumo)
uniform vec4 mooredFit;
uniform vec4 laden[2];    // as cubas com peixe, que afundam: o mesmo
uniform vec4 ladenFit[2];
uniform vec4 shoal;       // cardume: x, z, água a ferver (0 a 1) e mancha escura (0 a 1)
uniform float shoalTime;
uniform float shoalSize;   // raio do cardume, em vezes 9 m
uniform vec4 mouth;        // foz: x e z do meio, m para fora e ao comprido
uniform float line;        // x da linha de corrente
uniform float coast;       // m a que a praia ficou para trás
uniform float night;       // 0 de dia, 1 de noite
uniform vec3 sunlight;     // cor do clarão do sol, ou da lua
uniform vec3 sparkle;      // cor das cintilações
uniform float moonlight;   // 0 na Lua Nova, 1 na Cheia
uniform float silver;      // quanto a mancha do cardume é prateada, de 0 a 1
uniform float glow;        // fogo na água, de 0 a 1: brilha onde se mexe
uniform vec4 fire;         // cardume a brilhar: x, z, raio e força
uniform vec4 lamps[3];     // luz das duas cubas e das lanternas da arte na água: x, z, força e a da luz do fundo
// A vista de cerco (ver ringview.js).
uniform vec4 school;       // cardume: x, z, raio e força da sombra
uniform vec2 mood;         // tempo e quanto se espalhou
uniform vec4 trail[${MARKS + 1}]; // espuma da arte, da mais velha até à popa: x, z, largura e força
uniform float aloft;       // quanto se está na vista de cima
uniform vec3 tint;         // a luz da hora na água: mais clara e azul ao meio-dia
uniform sampler2D ripples;
${EDGE}`;

// A água que fica dentro dos barcos, que não se desenha.
const HULLS = `
// A largura e a altura da cuba, face ao comprimento dela: não é uma arte pequena, é mais larga e mais baixa.
const vec2 CUBA = vec2(${glsl(CUBA.wide / CUBA.long)}, ${glsl(CUBA.high / CUBA.long)});
// Este sítio está ao pé deste casco? Só um de cada vez pode ter a água por dentro.
bool near(vec4 place, vec4 fit, float wide) {
  vec2 d = (vPos.xz - place.xy) / fit.x;
  return abs(d.x * place.z + d.y * place.w) < 4.2 && abs(d.x * place.w - d.y * place.z) < 1.4 * wide;
}

// Dentro do casco (arte, dourado ou cuba), à altura desta água? Segue as medidas de SECTIONS, em arte.js.
bool insideHull(vec4 place, vec4 fit, vec2 shape) {
  vec2 d = (vPos.xz - place.xy) / fit.x;
  float a = d.x * place.z + d.y * place.w;
  if (a < -4.15 || a > 4.1) return false;
  float side = d.x * place.w - d.y * place.z;
  float y = (vPos.y / fit.x - fit.y + fit.z * a - fit.w * side) / shape.y;
  side /= shape.x;
  if (abs(side) > 1.4) return false;
  // As pontas são inclinadas: procura a secção que passa aqui a esta altura.
  float z = a;
  float t = 0.0;
  float beam = 0.0;
  for (int i = 0; i < 7; i++) {
    float fore = clamp(z, 0.0, 4.2) / 4.2;
    float aft = clamp(z, -4.5, 0.0) / 4.5;
    beam = 1.38 * (1.0 - pow(fore, 2.4)) - 0.14 * aft * aft;
    float keel = -0.62 + 0.92 * pow(fore, 2.2) + 0.32 * aft * aft;
    float rail = 1.16 + 0.5 * fore * fore;
    if (i == 6 && y < keel + 0.12) return false; // por baixo do fundo chato há água
    t = 0.25 + 0.75 * clamp((y - keel) / (rail - keel), 0.0, 1.0);
    z = a + (1.0 - t) * (1.1 * pow(clamp((z - 1.59) / 2.61, 0.0, 1.0), 1.5) - 0.22 * clamp((-3.3 - z) / 1.2, 0.0, 1.0));
  }
  return abs(side) < beam * (0.6 + 0.533 * (t - 0.25)) - 0.1;
}

bool insideBoat() {
  vec4 place = boat;
  vec4 fit = boatFit;
  vec2 shape = vec2(1.0);
  if (near(moored, mooredFit, 1.0)) { place = moored; fit = mooredFit; }
  if (near(laden[0], ladenFit[0], CUBA.x)) { place = laden[0]; fit = ladenFit[0]; shape = CUBA; }
  if (near(laden[1], ladenFit[1], CUBA.x)) { place = laden[1]; fit = ladenFit[1]; shape = CUBA; }
  if (near(boat, boatFit, 1.0)) { place = boat; fit = boatFit; shape = vec2(1.0); }
  return insideHull(place, fit, shape);
}`;

const FRAGMENT = `${DECLARATIONS}
// Espuma rendilhada: fios e bolhas, mais cheia quanto maior for amount (0 a 1).
float lace(vec2 p, float amount) {
  vec3 u = texture2D(ripples, p * 0.083 + vec2(shoalTime * 0.004, 0.0)).xyz;
  vec3 v = texture2D(ripples, p.yx * 0.21 + u.xy * 0.45).xyz;
  vec3 w = texture2D(ripples, p * 0.57 + v.yx * 0.3).xyz;
  float web = 1.0 - min(1.0, 5.0 * min(abs(v.x - 0.5), abs(w.y - 0.5)));
  float n = 0.5 * web + 0.3 * w.z + 0.35 * u.z - 0.08;
  return smoothstep(1.0 - amount, 1.32 - 0.9 * amount, n) * min(1.0, amount * 2.5);
}

// Um raio que sai da água nesta direção bate no casco? Devolve quanto (x) e a que altura, da água à borda (y).
vec2 meetsHull(vec3 way, vec4 place, vec4 fit) {
  vec2 o = (vPos.xz - place.xy) / fit.x;
  if (dot(o, o) > 400.0) return vec2(0.0);
  vec2 size = vec2(1.3, 4.1);
  vec2 p = vec2(o.x * place.w - o.y * place.z, o.x * place.z + o.y * place.w) / size;
  vec2 d = vec2(way.x * place.w - way.z * place.z, way.x * place.z + way.z * place.w) / size;
  float a = max(dot(d, d), 1e-5);
  float b = dot(p, d);
  float c = dot(p, p) - 1.0;
  float room = b * b - a * c;
  float met = step(0.0, room) * step(min(b, c), 0.0);
  float t = max(0.0, (-b - sqrt(max(room, 0.0))) / a);
  vec2 at = p + d * t;
  float rail = fit.y + 1.16 + 0.45 * max(at.y, 0.0) * max(at.y, 0.0);
  float high = vPos.y / fit.x + way.y * t;
  return vec2(met * smoothstep(0.0, 0.12, room / a) * (1.0 - smoothstep(rail - 0.12, rail + 0.12, high)), clamp(high / rail, 0.0, 1.0));
}

${HULLS}
// Metros deste sítio à linha de água de um casco, com a proa em bico e a popa a direito; por dentro, menos de 0. at: para estibordo e para a proa, em vezes o tamanho dele.
float hullEdge(vec2 at) {
  float beam = 1.16 * (1.0 - pow(clamp(at.y, 0.0, 3.8) / 3.8, 2.3)) - 0.22 * (1.0 - smoothstep(-4.2, -1.5, at.y));
  return max(abs(at.x) - beam, max(at.y - 3.8, -4.1 - at.y));
}

// A sombra que ele deita na água: tem a forma dele, colada ao costado, e desfaz-se para fora.
float hullShade(vec4 place, vec4 fit) {
  vec2 d = (vPos.xz - place.xy) / fit.x;
  vec2 at = vec2(d.x * place.w - d.y * place.z, d.x * place.z + d.y * place.w);
  vec2 way = vec2(sunDir.x * place.w - sunDir.z * place.z, sunDir.x * place.z + sunDir.z * place.w);
  float shade = 0.0;
  for (int i = 0; i < 4; i++) shade += 1.0 - smoothstep(-0.55, 0.75, hullEdge(at + way * (0.25 + 0.5 * float(i))));
  return shade * 0.25;
}

void main() {
  // Primeiro, sozinha, a conta mais pesada: a água dentro dos barcos, que são abertos. É uma só, para o casco que está aqui.
  bool dry = insideBoat();
  // Dos dois barcos grandes, o que está mais perto: é dele a sombra e o reflexo.
  vec4 place = boat;
  vec4 fit = boatFit;
  if (distance(vPos.xz, moored.xy) / mooredFit.x < distance(vPos.xz, boat.xy) / boatFit.x) { place = moored; fit = mooredFit; }
#ifdef ABOVE
  float enter = clamp(2.0 * aloft - 1.0, 0.0, 1.0) / max(aloft, 0.01); // o que é só de cima aparece da metade para a frente
#else
  float leave = clamp(1.0 - 2.0 * aloft, 0.0, 1.0); // e o que é só da proa já se apagou
#endif

  vec3 toEye = eye - vPos;
  float dist = length(toEye);
  vec3 V = toEye / dist;

  vec2 slope = vec2(0.0);
  for (int i = 0; i < ${WAVES.length}; i++) {
    slope += waves[i].xy * waves[i].z * cos(dot(waves[i].xy, vPos.xz) - waves[i].w);
  }
  vec3 a = texture2D(ripples, vPos.xz * 0.045 + ripple.xy).xyz - 0.5;
  vec3 b = texture2D(ripples, vPos.zx * 0.131 + ripple.zw).xyz - 0.5;
  slope = slope * vFade + (a.xy * 0.55 + b.xy * 0.4) * (0.25 + 0.75 * exp(-dist * 0.006));
  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));

  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  float fresnel = 0.03 + 0.75 * pow(clamp(1.0 - dot(N, V), 0.0, 1.0), 5.0);
  vec3 sky = mix(horizonColor, zenithColor, pow(R.y, 0.55));
  vec3 water = mix(vec3(0.07, 0.27, 0.38), vec3(0.20, 0.52, 0.60), clamp(0.45 + vPos.y * 0.5 + a.z * 0.5, 0.0, 1.0));
  // Longe da terra o mar é fundo e azul-escuro; de cima, sem o céu a espelhar, ainda mais.
  float deep = smoothstep(150.0, 2500.0, coast);
  float swell = clamp(0.4 + vPos.y * 0.55 + (a.z * 0.55 + b.z * 0.35) * (1.0 - 0.5 * aloft), 0.0, 1.0);
  water = mix(water, mix(vec3(0.012, 0.125, 0.205), vec3(0.055, 0.31, 0.40), swell), deep * 0.9);
  water = mix(water, mix(vec3(0.004, 0.085, 0.175), vec3(0.03, 0.235, 0.36), swell), aloft * (0.35 + 0.6 * deep));
  water *= mix(vec3(1.0), tint, 0.2 + 0.8 * deep);
  // Água barrenta da foz e linha de corrente, nos mesmos sítios de waters.js.
  vec2 fromMouth = (vPos.xz - mouth.xy) / mouth.zw;
  float mud = 1.0 - smoothstep(${glsl(PLUME.edge)}, 1.0, length(fromMouth) + (texture2D(ripples, vPos.xz * 0.006).z - 0.5) * 0.35);
  water = mix(water, mix(vec3(0.42, 0.38, 0.24), vec3(0.15, 0.27, 0.22) * (0.4 + 0.6 * tint.y), deep) * (0.8 + 0.4 * a.z + vPos.y * 0.15), mud * 0.8);
  float fromLine = vPos.x - line - ${glsl(LINE.sway)} * sin(vPos.z / ${glsl(LINE.bend)});
  float stream = 1.0 - smoothstep(${glsl(LINE.half[0])}, ${glsl(LINE.half[1])}, abs(fromLine));
  water = mix(water, vec3(0.09, 0.24, 0.32) * (0.3 + 0.7 * tint.z), stream * 0.45);
  // A cor diz o fundo: clara no raso, onde o dourado fundeia, e mais escura na boia da arte.
  float beach = 1.0 - smoothstep(${glsl(SHORE.north - 8)}, ${glsl(SHORE.north + 6)}, vPos.z);
  float edge = (${glsl(SHORE.x)} + sin(vPos.z * 0.045) * 1.6 + sin(vPos.z * 0.11 + 1.0) * 0.7) + coast - vPos.x; // m até à areia
  float shelf = clamp(edge * ${glsl(SHELF)}, 0.0, 1.0);
  water *= 1.0 - 0.3 * shelf * (1.0 - deep);
  water = mix(water, vec3(0.33, 0.66, 0.64), beach * (1.0 - shelf) * (1.0 - shelf) * 0.82);
  // A luz atravessa a crista da onda virada contra o sol.
  float through = pow(max(dot(-V, sunDir), 0.0), 3.0) * clamp(vPos.y + 0.25, 0.0, 1.0);
  water += vec3(0.05, 0.22, 0.18) * through;
  // Sombra e reflexo dos dois barcos.
  float shadow = distance(vPos.xz, place.xy) < 9.5 * fit.x ? hullShade(place, fit) : 0.0;
  water *= 1.0 - 0.5 * shadow;
#ifndef ABOVE
  vec2 mirror = meetsHull(R, place, fit); // de cima, o reflexo do casco não se vê
  mirror.x *= leave;
  sky = mix(sky, mix(vec3(0.42, 0.10, 0.08), vec3(0.06, 0.40, 0.45), smoothstep(0.02, 0.16, mirror.y)) * mix(1.0, 0.25, night), mirror.x * 0.7);
  fresnel = mix(fresnel, max(fresnel, 0.3), mirror.x);
#endif
  vec3 color;
  float day = mix(1.0, 0.3, night);
  color = mix(water * mix(1.0, mix(0.34, 0.46, moonlight) + 0.26 * aloft, night) + vec3(0.004, 0.018, 0.055) * night, sky, fresnel); // de noite, azul-escuro que se lê, nunca preto
#ifndef ABOVE
  // O clarão do sol, só com multiplicações: a potência 220 baralhava placas gráficas de telemóvel. As cores vêm já feitas (ver setNight).
  float s2 = clamp(dot(R, sunDir), 0.0, 1.0);
  s2 *= s2;
  float s4 = s2 * s2;
  float s8 = s4 * s4;
  float s16 = s8 * s8;
  float s64 = s16 * s16 * s16 * s16;
  float flare = (s64 * s64 * s64 * s16 * s8 * s4 + 0.22 * s16 * s8 * s4) * 0.6 * (1.0 - shadow) * leave; // de cima não há brilho de espelho
  color += sunlight * clamp(flare, 0.0, 1.0);

  // Cintilações do sol, miudinhas, nas faces da água viradas para ele.
  if (leave > 0.0) {
    vec3 c = texture2D(ripples, vPos.xz * 0.37 + a.xy * 0.6 - ripple.zw * 2.0).xyz - 0.5;
    float glint = smoothstep(0.30, 0.52, c.z * 0.6 + b.z * 0.6 + a.z * 0.45) * exp(-dist * 0.006);
    color += sparkle * clamp(glint * (1.0 - shadow) * (1.0 - mud * 0.6) * 0.22 * leave, 0.0, 1.0);
  }
#endif

  // Carneirinhos no alto das ondas e a rebentação na beira.
  float crest = smoothstep(0.42, 0.66, vPos.y) * smoothstep(0.05, 0.2, a.z + b.z) * exp(-dist * 0.012);
  float swash = 2.2 + 1.6 * sin(shoalTime * 0.55 + vPos.z * 0.05) + a.z * 5.0;
  float surf = 1.0 - smoothstep(swash, swash + 1.4, edge) + 0.7 - 0.7 * smoothstep(0.2, 1.1, abs(edge - swash - 5.0 - b.z * 5.0));
  color = mix(color, vec3(0.93, 0.97, 0.97) * day, clamp(max(crest * 0.7 * (1.0 - 0.9 * aloft), beach * surf * (0.55 + (a.z + b.z) * 1.2)), 0.0, 0.85));

  // A espuma que a corrente junta, em fios ao comprido.
  if (stream > 0.0) {
    vec3 s = texture2D(ripples, vec2(vPos.x * 0.07, vPos.z * 0.011)).xyz;
    float thread = (1.0 - smoothstep(1.0, 9.0, abs(fromLine + (s.x - 0.5) * 24.0))) + 0.7 * (1.0 - smoothstep(0.5, 4.5, abs(abs(fromLine) - 27.0 + (s.y - 0.5) * 18.0)));
    color = mix(color, vec3(0.86, 0.91, 0.90) * day, clamp(thread * smoothstep(0.3, 0.62, s.z * 0.5 + b.z * 0.8 + a.z * 0.5 + 0.25), 0.0, 1.0) * mix(0.7, 0.12, aloft)); // vista de cima, tapava o cardume
  }

  // Cardume: mancha escura com brilhos de peixe e água a ferver à superfície.
  float fromShoal = distance(vPos.xz, shoal.xy) / shoalSize;
  if (shoal.z + shoal.w > 0.0 && fromShoal < 18.0) {
    vec3 e = texture2D(ripples, vPos.xz * 0.05 + vec2(shoalTime * 0.013, 0.0)).xyz - 0.5;
    float inside = 1.0 - smoothstep(5.5, 11.0, fromShoal + e.z * 9.0);
    color = mix(color, mix(vec3(0.03, 0.10, 0.14), vec3(0.60, 0.70, 0.75), silver) * day, inside * shoal.w * 0.62);
    vec3 g = texture2D(ripples, vPos.zx * 0.37 + e.xy * 2.5 + vec2(shoalTime * 0.11, shoalTime * -0.07)).xyz;
    vec3 q = texture2D(ripples, vPos.xz * 0.29 + e.zy * 2.5 - vec2(shoalTime * 0.09, shoalTime * 0.12)).xyz;
    color += day * vec3(0.75, 0.88, 0.95) * smoothstep(0.66 - 0.08 * silver, 0.74 - 0.06 * silver, g.x * 0.5 + q.y * 0.5) * inside * shoal.w * 0.7;
    float bubbles = smoothstep(0.53, 0.68, g.z * 0.55 + q.z * 0.45);
    color = mix(color, vec3(0.92, 0.96, 0.97) * day, bubbles * inside * shoal.z * 0.85);
  }

#ifdef ABOVE
  // Vista de cima: por baixo da fervura (shimmer.js), só uma sombra azul-esverdeada, leve, com a mesma beira viva.
  if (school.w > 0.0 && distance(vPos.xz, school.xy) < 5.0 * school.z) {
    vec2 o = vPos.xz - school.xy;
    float r = length(o) / (school.z * edgeOf(atan(o.y, o.x), mood.x, mood.y));
    if (r < 1.5) {
      float body = (1.0 - smoothstep(0.35, 1.3, r + a.z * 0.5)) * smoothstep(4.0, 13.0, distance(vPos.xz, boat.xy));
      color = mix(color, mix(vec3(0.04, 0.34, 0.36), vec3(0.08, 0.26, 0.27), night), body * school.w * enter);
    }
  }
  // O rasto da arte: espuma a abrir em leque, cada vez mais rota, até se desfazer.
  if (enter > 0.0) {
    vec3 torn = texture2D(ripples, vPos.xz * 0.031 + vec2(shoalTime * 0.003, 0.0)).xyz;
    float path = 0.0;
    for (int i = 0; i < ${MARKS}; i++) {
      vec2 span = trail[i + 1].xy - trail[i].xy;
      float k = clamp(dot(vPos.xz - trail[i].xy, span) / max(dot(span, span), 0.01), 0.0, 1.0);
      vec2 now = mix(trail[i].zw, trail[i + 1].zw, k);
      float away = distance(vPos.xz, trail[i].xy + span * k) / max(now.x, 0.5) + (torn.z + a.z - 0.5) * 0.9 * (1.0 - 0.6 * now.y);
      path = max(path, now.y * (1.0 - smoothstep(0.3, 1.15, away)));
    }
    path *= enter;
    color = mix(color, vec3(0.08, 0.30, 0.39) * mix(1.0, 0.4, night), path * 0.5); // o ar metido na água clareia-a
    color = mix(color, vec3(0.90, 0.95, 0.97) * mix(1.0, 0.5, night), max(0.85 * lace(vPos.xz, 0.68 * path), 0.3 * path * path));
  }
  // Vista de cima, a arte assenta na água: só uma linha fina de espuma junto ao casco, com a forma dele.
  vec2 h = vec2((vPos.x - boat.x) * boat.w - (vPos.z - boat.y) * boat.z, (vPos.x - boat.x) * boat.z + (vPos.z - boat.y) * boat.w) / boatFit.x;
  if (dot(h, h) < 60.0) {
    float skirt = (1.0 - smoothstep(0.02, 0.2 + 0.14 * clamp(boatSpeed / 4.0, 0.0, 1.0) + 0.25 * b.z, hullEdge(h))) * (0.42 + 1.3 * a.z + 0.9 * b.z);
    color = mix(color, vec3(0.88, 0.94, 0.96) * mix(1.0, 0.85, night), clamp(skirt, 0.0, 0.75) * aloft * enter);
  }
#endif

  if (dry) discard;
  float foam = 0.0;
#ifndef ABOVE
  // Espuma à volta do casco e esteira atrás da popa. De cima, a esteira é a do caminho.
  vec2 d = (vPos.xz - boat.xy) / boatFit.x;
  float side = abs(d.x * boat.w - d.y * boat.z);
  float ahead = d.x * boat.z + d.y * boat.w;
  float speed = clamp(abs(boatSpeed) / 9.0, 0.0, 1.0);
  float behind = -ahead - 3.0;
  float width = 1.1 + max(behind, 0.0) * 0.16;
  float wake = (1.0 - smoothstep(width * 0.35, width, side)) * smoothstep(-1.0, 1.5, behind)
             * exp(-max(behind, 0.0) * 0.045) * speed * step(0.0, boatSpeed) * leave;
  float hull = (1.0 - smoothstep(0.75, 1.45, length(vec2(side / 1.7, ahead / 4.5)))) * (0.12 + 0.6 * speed) * leave;
  // A água que a proa abre: dois bigodes, um de cada lado, a alargar para trás.
  float aft = 4.0 - ahead;
  float brisk = clamp((boatSpeed - 0.6) / 3.0, 0.0, 1.0);
  float arm = 0.55 + 1.5 * (1.0 - exp(-max(aft, 0.0) * 0.45)) + aft * 0.17;
  float whisker = (1.0 - smoothstep(0.0, max(0.75 + aft * 0.07, 0.01), abs(side - arm) - 0.25 * aft * 0.17)) * smoothstep(-0.3, 1.0, aft) * exp(-max(aft, 0.0) * 0.055) * brisk * leave;
  foam = clamp((wake + hull) * (0.75 + (a.z + b.z) * 1.6), 0.0, 0.85);
  if (whisker + wake > 0.02) foam = max(foam, 0.95 * lace(vPos.xz, min(0.72, whisker * 0.8 + 0.7 * wake)));
  color = mix(color, vec3(0.90, 0.95, 0.96) * day, foam);
#endif

#ifdef NIGHT
  // O fogo: a água revolta brilha, à volta do casco, na esteira e por cima do cardume.
  if (glow > 0.0) {
    color += vec3(0.10, 0.62, 0.55) * foam * glow * night * 0.8;
    float burning = distance(vPos.xz, fire.xy) / max(fire.z, 1.0);
    if (fire.w > 0.0 && burning < 1.8) {
      vec3 f = texture2D(ripples, vPos.xz * 0.05 + vec2(shoalTime * 0.02, shoalTime * -0.013)).xyz;
      vec3 k = texture2D(ripples, vPos.zx * 0.31 + f.xy + vec2(shoalTime * 0.08, shoalTime * 0.05)).xyz;
      float ablaze = 1.0 - smoothstep(0.45, 1.25, burning + (f.z - 0.5) * 1.1);
      color += vec3(0.08, 0.60, 0.55) * ablaze * fire.w * (0.3 + 2.4 * smoothstep(0.5, 0.78, k.z * 0.6 + f.x * 0.4));
    }
  }

  // A luz das cubas e das lanternas entra na água à volta delas e faz brilhar a ondulação.
  {
    vec3 shine = vec3(0.10, 0.29, 0.26) + vec3(0.30, 0.27, 0.16) * smoothstep(-0.15, 0.55, a.z + b.z);
    for (int i = 0; i < 3; i++) {
      float away = distance(vPos.xz, lamps[i].xy);
      float pool = lamps[i].z * exp(-away * away / (i < 2 ? 190.0 : 330.0)); // o da arte é mais largo do que ela
      color += pool * (color * 1.4 + shine);
      // A do fundo vem de baixo: um clarão verde, mais largo e sem brilho por cima.
      color += lamps[i].w * exp(-away * away / 420.0) * (color * 0.6 + vec3(0.02, 0.26, 0.19));
    }
  }

#endif

  float fog = exp(-pow(dist * fogDensity, 2.0));
  gl_FragColor = vec4(mix(horizonColor, color, fog), 1.0);
}`;

// O mar de reserva, para placas gráficas que se enganam nas outras receitas: poucas contas e nenhuma funda.
const PLAIN = `${DECLARATIONS}
${HULLS}

void main() {
  if (insideBoat()) discard;
  float day = 1.0 - 0.7 * night;
  float dist = distance(eye, vPos);
  vec3 a = texture2D(ripples, vPos.xz * 0.045 + ripple.xy).xyz;
  vec3 b = texture2D(ripples, vPos.zx * 0.131 + ripple.zw).xyz;
  float swell = clamp(0.4 + vPos.y * 0.5 + (a.z - 0.5) * 0.55 + (b.z - 0.5) * 0.35, 0.0, 1.0);
  float deep = max(smoothstep(150.0, 2500.0, coast), aloft * 0.6);
  vec3 shallow = mix(vec3(0.08, 0.30, 0.41), vec3(0.18, 0.48, 0.57), swell);
  vec3 open = mix(vec3(0.01, 0.11, 0.20), vec3(0.05, 0.28, 0.39), swell);
  vec3 color = mix(shallow, open * tint, deep);
  // Junto à areia a água é clara.
  float beach = 1.0 - smoothstep(${glsl(SHORE.north - 8)}, ${glsl(SHORE.north + 6)}, vPos.z);
  float edge = ${glsl(SHORE.x)} + coast - vPos.x;
  float shelf = clamp(edge * ${glsl(SHELF)}, 0.0, 1.0);
  color *= 1.0 - 0.3 * shelf * (1.0 - deep);
  color = mix(color, vec3(0.33, 0.66, 0.64), beach * (1.0 - shelf) * (1.0 - shelf) * 0.82);
  color = mix(color, vec3(0.90, 0.95, 0.95), beach * (1.0 - smoothstep(1.5, 4.0, edge + (a.z - 0.5) * 5.0)) * 0.7);
  // Ao longe, de lado, espelha o céu.
  float low = 1.0 - clamp((eye.y - vPos.y) / max(dist, 0.1), 0.0, 1.0);
  color = mix(color, horizonColor, 0.45 * low * low * low);
  color = color * mix(1.0, 0.5 + 0.14 * moonlight, night) + vec3(0.004, 0.018, 0.055) * night;
  // A água a ferver por cima do cardume, e a sombra dele.
  float fish = 1.0 - smoothstep(0.6, 1.2, distance(vPos.xz, shoal.xy) / max(9.0 * shoalSize, 1.0));
  color = mix(color, vec3(0.92, 0.96, 0.97) * day, fish * shoal.z * smoothstep(0.53, 0.68, b.x * 0.5 + a.y * 0.5) * 0.8);
  color = mix(color, mix(vec3(0.03, 0.10, 0.14), vec3(0.60, 0.70, 0.75), silver) * day, fish * shoal.w * 0.5);
  float under = 1.0 - smoothstep(0.5, 1.2, distance(vPos.xz, school.xy) / max(school.z, 1.0));
  color = mix(color, vec3(0.05, 0.31, 0.33) * day, under * school.w);
  // O rasto da arte.
  float path = 0.0;
  for (int i = 0; i < ${MARKS}; i++) {
    vec2 span = trail[i + 1].xy - trail[i].xy;
    float k = clamp(dot(vPos.xz - trail[i].xy, span) / max(dot(span, span), 0.01), 0.0, 1.0);
    vec2 now = mix(trail[i].zw, trail[i + 1].zw, k);
    path = max(path, now.y * (1.0 - smoothstep(0.3, 1.15, distance(vPos.xz, trail[i].xy + span * k) / max(now.x, 0.5) + (b.z - 0.5) * 0.9)));
  }
  color = mix(color, vec3(0.90, 0.95, 0.97) * day, path * smoothstep(0.35, 0.65, b.z + 0.25 * path) * 0.85);
  // O fogo na água e a luz das cubas.
  float burning = 1.0 - smoothstep(0.45, 1.25, distance(vPos.xz, fire.xy) / max(fire.z, 1.0));
  color += vec3(0.08, 0.60, 0.55) * glow * night * (burning * fire.w * (0.3 + 1.6 * smoothstep(0.5, 0.75, b.z)) + path * 0.5);
  for (int i = 0; i < 3; i++) {
    float away = distance(vPos.xz, lamps[i].xy) / (i < 2 ? 14.0 : 20.0);
    color += night * vec3(0.20, 0.38, 0.30) * lamps[i].z / (1.0 + away * away * away * away);
    color += night * vec3(0.02, 0.30, 0.22) * lamps[i].w / (1.0 + away * away * away);
  }
  float haze = dist * fogDensity;
  gl_FragColor = vec4(mix(horizonColor, color, exp(-haze * haze)), 1.0);
}`;

function createGridMesh(scene) {
  const coords = [0];
  let step = CELL;
  for (let i = 1; i <= HALF_CELLS; i++) {
    if (i > UNIFORM_CELLS) step *= GROWTH;
    const value = coords[coords.length - 1] + step;
    coords.push(value);
    coords.unshift(-value);
  }
  const size = coords.length;
  const positions = [];
  const indices = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      positions.push(coords[col], 0, coords[row]);
      if (row < size - 1 && col < size - 1) {
        const i = row * size + col;
        indices.push(i, i + 1, i + size, i + 1, i + size + 1, i + size);
      }
    }
  }
  const data = new BABYLON.VertexData();
  data.positions = positions;
  data.indices = indices;
  const mesh = new BABYLON.Mesh('ocean', scene);
  data.applyToMesh(mesh);
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.isPickable = false;
  return mesh;
}

/** Textura repetível de ondulação fina: rg = inclinação, b = altura. */
function createRippleTexture(scene) {
  const size = 256;
  const parts = [];
  for (let i = 0; i < 22; i++) {
    const angle = i * 2.399;
    const freq = 2 + i * 0.75;
    const fx = Math.round(Math.cos(angle) * freq);
    const fz = Math.round(Math.sin(angle) * freq);
    // A onda repete-se na textura, por isso bastam os valores de uma volta.
    const amp = 1 / (3 + i * 0.6);
    const wave = (f) => Float64Array.from({ length: size }, (_, n) => f((n / size) * 2 * Math.PI + i * 1.7) * amp);
    parts.push({ fx, fz, sin: wave(Math.sin), cos: wave(Math.cos) });
  }
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 0, sx = 0, sz = 0;
      for (const p of parts) {
        const n = (p.fx * x + p.fz * y) & (size - 1); // size é potência de 2
        const c = p.cos[n];
        h += p.sin[n];
        sx += p.fx * c;
        sz += p.fz * c;
      }
      const o = (y * size + x) * 4;
      pixels[o] = Math.max(0, Math.min(255, 128 + sx * 9));
      pixels[o + 1] = Math.max(0, Math.min(255, 128 + sz * 9));
      pixels[o + 2] = Math.max(0, Math.min(255, 128 + h * 55));
      pixels[o + 3] = 255;
    }
  }
  const texture = BABYLON.RawTexture.CreateRGBATexture(
    pixels, size, size, scene, true, false, BABYLON.Texture.TRILINEAR_SAMPLINGMODE);
  texture.wrapU = texture.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
  return texture;
}

/** Como um casco assenta nas ondas: altura, inclinação (proa) e adorno (lado). */
export function restOnWaves(ocean, { x, z }, heading, halfLength, halfBeam) {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  const bow = ocean.heightAt(x + sin * halfLength, z + cos * halfLength);
  const aft = ocean.heightAt(x - sin * halfLength, z - cos * halfLength);
  const right = ocean.heightAt(x + cos * halfBeam, z - sin * halfBeam);
  const left = ocean.heightAt(x - cos * halfBeam, z + sin * halfBeam);
  return {
    level: (bow + aft + right + left) / 4,
    pitch: -Math.atan2(bow - aft, 2 * halfLength),
    roll: Math.atan2(right - left, 2 * halfBeam) * 1.3,
  };
}

// Vezes que a água clareia com o sol a pique: vermelho, verde e azul.
const SEA_AT_NOON = [5, 2.7, 2.25];

export function createOcean(scene, environment) {
  const ladenAt = [1e6, 1e6, 0, 1, 1e6, 1e6, 0, 1];
  const ladenFit = [1, 0, 0, 0, 1, 0, 0, 0];
  const mesh = createGridMesh(scene);
  // Quatro receitas curtas em vez de uma muito comprida: há telemóveis em que a comprida saía aos quadrados.
  const kinds = [[], ['ABOVE'], ['NIGHT'], ['ABOVE', 'NIGHT'], ['PLAIN']].map((defines) => new BABYLON.ShaderMaterial('ocean', scene, {
    vertexSource: VERTEX, fragmentSource: defines[0] === 'PLAIN' ? PLAIN : FRAGMENT,
  }, {
    defines: defines.map((name) => `#define ${name}`),
    attributes: ['position'],
    uniforms: ['mouth', 'line', 'world', 'viewProjection', 'center', 'waves', 'ripple', 'eye', 'sunDir',
      'horizonColor', 'zenithColor', 'fogDensity', 'boat', 'boatFit', 'boatSpeed', 'moored', 'mooredFit', 'laden', 'ladenFit',
      'shoal', 'shoalTime', 'shoalSize', 'night', 'lamps', 'sunlight', 'sparkle', 'moonlight', 'glow', 'silver', 'fire', 'coast', 'school', 'mood', 'trail', 'aloft', 'tint'],
    samplers: ['ripples'],
  }));
  for (const kind of kinds) kind.backFaceCulling = false;
  /** O que se diz ao mar vai para todas. */
  const material = Object.fromEntries(['setTexture', 'setFloat', 'setVector2', 'setVector3', 'setVector4', 'setColor3', 'setArray4']
    .map((set) => [set, (name, value) => { for (const kind of kinds) kind[set](name, value); }]));
  /** Passa para a receita desta vista e desta hora, só quando ela já está pronta, para o mar nunca faltar. */
  const choose = () => {
    const wanted = kinds[(lofty() >= 0.5 ? 1 : 0) + (dusk.night > 0 ? 2 : 0)];
    const kind = check.bad ? kinds[4] : wanted;
    if (kind !== mesh.material && kind.isReady(mesh)) mesh.material = kind;
  };
  material.setVector4('moored', new BABYLON.Vector4(1e6, 1e6, 0, 1));
  material.setVector4('mooredFit', new BABYLON.Vector4(1, 0, 0, 0));
  material.setArray4('laden', ladenAt);
  material.setArray4('ladenFit', ladenFit);
  const ripples = createRippleTexture(scene);
  material.setTexture('ripples', ripples);
  material.setVector3('sunDir', environment.sunDirection);
  material.setColor3('horizonColor', environment.horizonColor);
  material.setColor3('zenithColor', environment.zenithColor);
  material.setFloat('fogDensity', environment.fogDensity);
  material.setFloat('night', 0);
  /** A foz e a linha de corrente desta praia (ver bases.js); onde não há, ficam fora de vista. */
  let sheltered = false;
  let lull = 0; // de 0 a 1: quanto a vaga abrandou
  const settle = () => {
    const { x, z, out, along } = here.mouth ?? { x: FAR, z: FAR, out: 1, along: 1 };
    material.setVector4('mouth', new BABYLON.Vector4(x, z, out, along));
    material.setFloat('line', here.line ?? FAR);
  };
  settle();
  material.setFloat('moonlight', 0.5);
  material.setFloat('glow', 0);
  material.setFloat('silver', 0);
  material.setFloat('coast', 0);
  const fireData = new BABYLON.Vector4(0, 0, 1, 0);
  material.setVector4('fire', fireData);
  const lampData = new Array(12).fill(0);
  material.setArray4('lamps', lampData);
  mesh.material = kinds[0];
  const check = createSeaCheck(scene, mesh, kinds[4]);
  const [sunlight, sparkle] = [new BABYLON.Color3(1, 0.92, 0.75), new BABYLON.Color3(0.62, 0.72, 0.74)];
  material.setColor3('sunlight', sunlight);
  material.setColor3('sparkle', sparkle);

  const schoolData = new BABYLON.Vector4(0, 0, 1, 0);
  const tint = new BABYLON.Vector3(1, 1, 1);
  const mood = new BABYLON.Vector2(0, 0);
  const dusk = { night: 0, glow: 0 };
  const trailData = new Array((MARKS + 1) * 4).fill(0);
  let dull = false; // sem o brilho do sol
  const lofty = () => (dull ? 1 : above);
  let above = 0; // quanto se está na vista de cerco, que tem a sua mancha
  const waveData = new Array(WAVES.length * 4).fill(0);
  const ripple = new BABYLON.Vector4(0, 0, 0, 0);
  const shoalData = new BABYLON.Vector4(0, 0, 0, 0);
  let shoalTime = 0;
  let shoalSize = 1;
  let current = { x: 0, z: 0 };
  let stream = null; // a água a correr numa noite de correnteza, com a rede a bordo: só se vê
  let [sea, seaTarget] = [0, 0];
  const boatData = new BABYLON.Vector4(0, 0, 0, 1);
  const center = new BABYLON.Vector2(0, 0);
  for (const kind of kinds) kind.isReady(mesh); // começam já todas a preparar-se

  return {
    /** Altura da água no ponto (x, z), igual à que a GPU desenha perto do barco. */
    heightAt(x, z) {
      let h = 0;
      for (const w of WAVES) h += w.amp * Math.sin(w.kx * x + w.kz * z - w.phase);
      return h;
    },

    settle,
    /** A ondulação fina, também para a espuma da beira. */
    ripples,
    /** Mar sem clarão nem cintilação, como na vista de cima. */
    set plain(on) { dull = on; },
    /** Durante a venda a vaga abranda, para não chegar a quem está na areia. */
    set sheltered(on) { sheltered = on; },
    animate(dt) {
      // As fases dão a volta para não perderem precisão em sessões longas.
      sea += (seaTarget - sea) * (1 - Math.exp(-0.4 * dt));
      lull += (Number(sheltered) - lull) * (1 - Math.exp(-1.2 * dt));
      WAVES.forEach((w, i) => {
        w.amp = w.calm * (1 + 0.4 * sea) * (1 - LULL * lull);
        w.phase = (w.phase + w.omega * dt) % (2 * Math.PI);
        waveData[i * 4] = w.kx;
        waveData[i * 4 + 1] = w.kz;
        waveData[i * 4 + 2] = w.amp;
        waveData[i * 4 + 3] = w.phase;
      });
      const run = stream ?? current;
      ripple.x = (ripple.x + dt * (0.022 - run.x * 0.045)) % 1;
      ripple.y = (ripple.y + dt * (0.015 - run.z * 0.045)) % 1;
      ripple.z = (ripple.z - dt * (0.041 + run.z * 0.131)) % 1;
      ripple.w = (ripple.w + dt * (0.033 - run.x * 0.131)) % 1;
      shoalTime += dt;
      choose();
      check.update(dt);
      material.setFloat('shoalTime', shoalTime);
      material.setVector4('shoal', shoalData);
      material.setFloat('shoalSize', shoalSize);
      material.setVector4('school', schoolData);
      material.setVector2('mood', mood);
      material.setArray4('trail', trailData);
      material.setFloat('aloft', lofty());
      material.setVector3('tint', tint);
      material.setArray4('waves', waveData);
      material.setVector4('ripple', ripple);
    },

    /** Quanto é noite e quanto fogo há na água, de 0 a 1. */
    dusk,

    /** Corrente em m/s: a ondulação fina corre com ela. */
    get current() { return current; },
    setCurrent({ x, z }) { current = { x, z }; },
    /** Numa noite de correnteza: a corrente aqui, com a força dela (ver torrent.js); senão, null. */
    get stream() { return stream; },
    set stream(water) { stream = water; },
    /** Altura do sol, de 0 a 1: ao meio-dia a água é azul e clara. */
    setSun(height) { tint.set(...SEA_AT_NOON.map((v) => 1 + (v - 1) * height)); },
    /** moonlight: 0 na Lua Nova, 1 na Cheia. */
    setNight(k, moonlight = 0.5) {
      dusk.night = k;
      material.setFloat('night', k);
      material.setFloat('moonlight', moonlight);
      const [sun, tiny] = [0.15 + 1.5 * moonlight, 0.2 + moonlight];
      const blend = (color, from, to, scale) => color.set(...from.map((v, i) => v + (to[i] * scale - v) * k));
      material.setColor3('sunlight', blend(sunlight, [1, 0.92, 0.75], [0.30, 0.38, 0.50], sun));
      material.setColor3('sparkle', blend(sparkle, [0.62, 0.72, 0.74], [0.16, 0.2, 0.26], tiny));
    },
    /** Fogo na água. glow: quanto há hoje; strength: quanto brilha este cardume. */
    setFire(glow, { x, z, radius }, strength) {
      dusk.glow = glow;
      material.setFloat('glow', glow);
      material.setVector4('fire', fireData.set(x, z, radius, strength * (1 - 0.7 * above)));
    },
    /** Luz na água. i: 0 ou 1, as cubas, e 2, as lanternas da arte; strength: 0 apagada, 1 acesa; deep: a luz do fundo. */
    setLamp(i, x, z, strength, deep = 0) {
      lampData.splice(i * 4, 4, x, z, strength, deep);
      material.setArray4('lamps', lampData);
    },
    /** Quanto a neblina tapa, de 0 a 1: da proa vê-se mais longe. */
    setAir(k) {
      scene.fogDensity = environment.fogDensity * k;
      material.setFloat('fogDensity', scene.fogDensity);
    },
    /** m a que a praia ficou para trás, em viagem. */
    setCoast(away) { material.setFloat('coast', away); },
    /** Mar mexido, de 0 (manso) a 1. */
    setSea(value) { seaTarget = value; },

    /** Sinais do cardume na água: boil, a ferver à superfície; stain, a mancha escura e os brilhos; silver, quanto ela é prateada. */
    showShoal({ x, z, radius }, boil, stain, silver = 0) {
      material.setFloat('silver', silver);
      shoalData.set(x, z, boil, stain * (1 - above));
      shoalSize = radius / 9;
    },

    /** A vista de cerco (ver ringview.js): a sombra do cardume e a espuma da arte. */
    showRing({ share, school, wake }) {
      above = share;
      schoolData.set(school.x, school.z, school.radius, school.strength);
      mood.set(school.time, school.scatter);
      for (let i = 0; i <= MARKS; i++) {
        const { x, z, radius, strength } = wake[i - MARKS - 1 + wake.length] ?? { x: wake[0]?.x ?? 0, z: wake[0]?.z ?? 0, radius: 1, strength: 0 };
        trailData.splice(i * 4, 4, x, z, radius, strength);
      }
    },

    /** Tira a água de dentro de um barco aberto que está parado na beira. */
    moor({ x, z, heading, scale, level, pitch, roll }) {
      material.setVector4('moored', new BABYLON.Vector4(x, z, Math.sin(heading), Math.cos(heading)));
      material.setVector4('mooredFit', new BABYLON.Vector4(scale, level, pitch, roll));
    },

    /** Tira a água de dentro de uma cuba com peixe. index: 0 ou 1; root: a cuba, ou null se vai vazia. */
    load(index, root) {
      const scale = CUBA.long * (root ? root.scaling.x : 1);
      const at = root ? [root.position.x, root.position.z, Math.sin(root.rotation.y), Math.cos(root.rotation.y)] : [1e6, 1e6, 0, 1];
      const fit = root ? [scale, root.position.y / scale, root.rotation.x, root.rotation.z] : [scale, 0, 0, 0];
      ladenAt.splice(index * 4, 4, ...at);
      ladenFit.splice(index * 4, 4, ...fit);
      material.setArray4('laden', ladenAt);
      material.setArray4('ladenFit', ladenFit);
    },

    /** Centra a malha no barco, ou em focus, e atualiza espuma e reflexos. */
    follow(boat, eye, focus = boat.position) {
      const { x, z } = focus;
      mesh.position.x = Math.round(x / CELL) * CELL;
      mesh.position.z = Math.round(z / CELL) * CELL;
      center.set(x, z);
      boatData.set(boat.position.x, boat.position.z, Math.sin(boat.heading), Math.cos(boat.heading));
      material.setVector2('center', center);
      material.setVector4('boat', boatData);
      const { x: pitch, z: roll } = boat.root.rotation;
      material.setVector4('boatFit', new BABYLON.Vector4(boat.grow, boat.position.y, pitch, roll));
      material.setFloat('boatSpeed', boat.speed);
      material.setVector3('eye', eye);
    },
  };
}
