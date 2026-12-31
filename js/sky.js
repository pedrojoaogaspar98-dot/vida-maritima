// Céu, luz e neblina, de dia e de noite.

const DAY = { horizon: '#d3e4ea', zenith: '#4a90c8', fog: 0.0016, sky: 0.6, skyLight: '#dcecff', ground: '#87908a', sun: 1.15, sunLight: '#ffe9bf' };
// De noite há lua, para se ver o barco e a rede; o resto do mar fica escuro.
const NIGHT = { horizon: '#2a3b50', zenith: '#101d33', sky: 0.62, skyLight: '#8fa9d0', ground: '#2c3d52', sun: 0.75, sunLight: '#a9bfe6' };
const MOON = { sky: [1, 1.2], beam: [0.7, 1.3], air: [0.95, 1.35] }; // vezes a luz da noite, da Lua Nova à Cheia
const DUSK = { horizon: '#f0a070', zenith: '#6d6192', sunLight: '#ff9d5c', most: 0.75 }; // ao pôr e ao nascer do sol, a meio caminho
const DIM = 0.3; // do brilho de dia
const LANTERN = '#ffdf9e';
const NOON = { sky: 0.14, sun: 0.2, light: '#fff6e2', zenith: '#2f86d0' }; // o que o sol a pique junta à luz de meia manhã; de manhã cedo e à tarde, tira o mesmo

/** Céu, luz e neblina. setNight(k): 0 de dia, 1 de noite; pelo meio, o pôr e o nascer do sol. */
export function createEnvironment(scene) {
  const environment = {
    sunDirection: new BABYLON.Vector3(-0.55, 0.5, 0.67).normalize(),
    horizonColor: new BABYLON.Color3(),
    zenithColor: new BABYLON.Color3(),
    fogDensity: DAY.fog,
  };

  scene.ambientColor = BABYLON.Color3.Black();
  scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
  scene.fogDensity = environment.fogDensity;
  scene.fogColor = environment.horizonColor;

  const skyLight = new BABYLON.HemisphericLight('sky', BABYLON.Vector3.Up(), scene);
  const sun = new BABYLON.DirectionalLight('sun', environment.sunDirection.scale(-1), scene);

  environment.sun = sun;
  let [light, phase] = [0.5, 0.25]; // a lua de hoje
  let lantern = 0; // luz das lanternas da arte a trabalhar, por cima da da noite
  const dome = createSky(scene, environment);
  const glowing = new Map(); // o que brilha um pouco de dia, de noite brilha menos: material → brilho de dia

  let dark = 0; // quanto é noite
  let height = 0.5; // do sol, de 0, na beira do mar, a 1, a pique
  function paint(k) {
    dark = k;
    const hex = BABYLON.Color3.FromHexString;
    const warm = 4 * k * (1 - k) * DUSK.most;
    const color = (key) => {
      const mixed = BABYLON.Color3.Lerp(hex(DAY[key]), hex(NIGHT[key]), k);
      return DUSK[key] ? BABYLON.Color3.Lerp(mixed, hex(DUSK[key]), warm) : mixed;
    };
    const level = (key) => DAY[key] + (NIGHT[key] - DAY[key]) * k;
    environment.horizonColor.copyFrom(color('horizon'));
    environment.zenithColor.copyFrom(color('zenith'));
    skyLight.intensity = level('sky');
    skyLight.diffuse = color('skyLight');
    skyLight.groundColor = color('ground');
    sun.intensity = level('sun');
    sun.diffuse = color('sunLight');
    // De dia, a luz sobe com o sol: morna e baixa de manhã e à tarde, branca e forte ao meio-dia.
    const high = (height - 0.5) * 2 * (1 - k);
    skyLight.intensity *= 1 + NOON.sky * high;
    sun.intensity *= 1 + NOON.sun * high;
    if (high > 0) {
      sun.diffuse = BABYLON.Color3.Lerp(sun.diffuse, hex(NOON.light), high);
      environment.zenithColor.copyFrom(BABYLON.Color3.Lerp(environment.zenithColor, hex(NOON.zenith), high));
    }
    // Com Lua Cheia vê-se bem; na Lua Nova só há as estrelas.
    const lit = (from, to) => 1 + (from + (to - from) * light - 1) * k;
    skyLight.intensity *= lit(...MOON.sky);
    sun.intensity *= lit(...MOON.beam);
    if (lantern > 0) {
      skyLight.intensity *= 1 + lantern;
      sun.intensity *= 1 + lantern * 0.6;
      const warmth = Math.min(0.55, lantern * 0.5);
      skyLight.diffuse = BABYLON.Color3.Lerp(skyLight.diffuse, hex(LANTERN), warmth);
      sun.diffuse = BABYLON.Color3.Lerp(sun.diffuse, hex(LANTERN), warmth);
    }
    environment.horizonColor.scaleToRef(lit(...MOON.air), environment.horizonColor);
    environment.zenithColor.scaleToRef(lit(...MOON.air), environment.zenithColor);
    scene.clearColor = environment.horizonColor.toColor4(1);
    dome.setFloat('night', k);
    dome.setFloat('moonlight', light);
    dome.setFloat('phase', phase);
  }

  /** moonlight: de 0, Lua Nova, a 1, Cheia; age: parte do ciclo já passada. */
  environment.setNight = (k, moonlight = light, age = phase) => {
    [light, phase] = [moonlight, age];
    paint(k);
    for (const material of scene.materials) {
      const glow = material.emissiveColor;
      if (!glow || material.name.startsWith('lamp')) continue; // as luzes das cubas brilham por si
      if (!glowing.has(material)) glowing.set(material, glow.clone());
      glow.copyFrom(glowing.get(material).scale(1 + (DIM - 1) * k));
    }
  };
  /** Altura do sol, de 0 a 1. */
  environment.setSun = (value) => {
    height = value;
    paint(dark);
  };
  /** As lanternas de quem trabalha na rede: quantas vezes a mais alumiam os barcos (ver lantern.js). */
  environment.setLantern = (more) => {
    if (more === lantern) return;
    lantern = more;
    paint(dark);
  };
  paint(0);
  return environment;
}

function createSky(scene, environment) {
  const material = new BABYLON.ShaderMaterial('sky', scene, {
    vertexSource: `
      precision highp float;
      attribute vec3 position;
      uniform mat4 worldViewProjection;
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = worldViewProjection * vec4(position, 1.0);
      }`,
    fragmentSource: `
      precision highp float;
      varying vec3 vDir;
      uniform vec3 sunDir;
      uniform vec3 horizonColor;
      uniform vec3 zenithColor;
      uniform float night;
      uniform float moonlight;
      uniform float phase;
      float hash(vec2 p) {
        p = fract(p * vec2(0.1031, 0.1030));
        p += dot(p, p.yx + 33.33);
        return fract((p.x + p.y) * p.x);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                   mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        float up = max(d.y, 0.0);
        vec3 color = mix(horizonColor, zenithColor, pow(up, 0.55));
        vec2 p = d.xz / (up + 0.12) * 1.6 + 40.0;
        float n = noise(p) * 0.55 + noise(p * 2.3) * 0.3 + noise(p * 5.1) * 0.15;
        float cloud = smoothstep(0.54, 0.68, n) * smoothstep(0.03, 0.25, up);
        // Do lado do sol a nuvem é clara; do outro tem sombra.
        float shaded = smoothstep(-0.02, 0.16, noise(p + sunDir.xz * 0.35) * 0.55 + noise((p + sunDir.xz * 0.35) * 2.3) * 0.3 + 0.075 - n + 0.06);
        vec3 lit = mix(vec3(1.0, 0.99, 0.95), horizonColor * 1.3, max(night, clamp(1.6 * (horizonColor.r - horizonColor.b), 0.0, 1.0)));
        color = mix(color, mix(lit, mix(horizonColor, zenithColor, 0.4), shaded * 0.65), cloud * 0.8);
        float s = max(dot(d, sunDir), 0.0);
        color += mix(vec3(1.0, 0.85, 0.6), vec3(0.45, 0.58, 0.8) * (0.05 + 1.1 * moonlight), night) * (pow(s, 10.0) * 0.2 + pow(s, 180.0) * 0.4);
        if (night > 0.5 && up > 0.05) {
          vec3 cell = floor(d * 170.0);
          float star = hash(cell.xy + cell.z * 7.31);
          color += vec3(0.75, 0.82, 0.95) * smoothstep(0.9965, 1.0, star) * smoothstep(0.05, 0.35, up) * (1.0 - cloud) * smoothstep(0.5, 0.95, night);
        }
        float disc = smoothstep(0.9992, 0.9996, s);
        if (night > 0.5 && disc > 0.0) {
          // Só a parte da lua que o sol alumia: cresce da direita e mingua para a esquerda.
          vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), sunDir));
          vec2 at = vec2(dot(d, right), dot(d, cross(sunDir, right))) / 0.034;
          float side = phase < 0.5 ? at.x : -at.x;
          float edge = cos(6.28318 * phase) * sqrt(max(0.0, 1.0 - at.y * at.y));
          disc *= smoothstep(-0.12, 0.12, side - edge);
        }
        color = mix(color, vec3(1.0, 0.98, 0.9), disc);
        gl_FragColor = vec4(color, 1.0);
      }`,
  }, { attributes: ['position'], uniforms: ['worldViewProjection', 'sunDir', 'horizonColor', 'zenithColor', 'night', 'moonlight', 'phase'] });
  material.setVector3('sunDir', environment.sunDirection);
  material.setColor3('horizonColor', environment.horizonColor);
  material.setColor3('zenithColor', environment.zenithColor);
  material.backFaceCulling = false;

  const dome = BABYLON.MeshBuilder.CreateSphere('sky', { diameter: 3000, segments: 12 }, scene);
  dome.material = material;
  dome.infiniteDistance = true;
  dome.isPickable = false;
  dome.applyFog = false;
  return material;
}
