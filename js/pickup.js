// Pegar a boia no fim da volta: o homem da popa apanha-a à mão e passa o cabo ao guincho. Pode escapar-lhe; tenta-se outra vez.

export const REACH = 9;       // m da boia ou do cabo: mais longe, não se chega lá
const BESIDE = 7;             // m: aqui a arte pára
const GRAB_TIME = 1.3;        // s da tentativa
const PATIENCE = 8;           // s ao pé da boia sem a pegar até o peixe começar a sair
const WAITING = 0.01;         // parte do peixe que sai por segundo, daí em diante
const SLOW = 0.8;             // m/s: até aqui, a velocidade não atrapalha
const FAST = 2.6;             // m/s: a esta, é quando mais atrapalha
const DELAY = [1, 4];         // min que se perdem quando ela escapa
const LEAK = [0.03, 0.06];    // parte do peixe que foge por baixo em cada um desses minutos
const WORST = 0.7;

const between = ([a, b]) => a + (b - a) * Math.random();
const clamp01 = (n) => Math.max(0, Math.min(1, n));

/** Risco de a boia escapar. spared: este lanço já teve o seu azar, e só conta a pressa. sea e current: de 0 a 1; speed: m/s; clumsy: 1, ou menos com quem ajude na popa. */
export function missChance({ sea, current, speed, clumsy, spared }) {
  const rush = clamp01((Math.abs(speed) - SLOW) / (FAST - SLOW));
  return Math.min(WORST, ((spared ? 0 : 0.01 + 0.15 * sea + 0.06 * current) + 0.35 * rush) * clumsy);
}

export function createPickup() {
  let left = 0;        // s que faltam à tentativa
  let pause = 0;       // s a recuperar o cabo depois de escapar
  let waited = 0;
  let closest = Infinity;
  return {
    misses: 0,
    get trying() { return left > 0; },
    get ready() { return left <= 0 && pause <= 0; },
    /** Demorou-se ao pé da boia. */
    get slow() { return waited > PATIENCE + 3; },
    reset() {
      left = pause = waited = this.misses = 0;
      closest = Infinity;
    },
    try() { if (this.ready) left = GRAB_TIME; },
    /** A arte já chegou à boia, ou está a passar dela. */
    arrived: (distance) => distance < BESIDE || (distance < REACH && distance > closest + 0.4),
    /** Devolve null ou { got, lost }: se a pegou e a parte do peixe que fugiu neste instante. */
    update(dt, distance, conditions) {
      closest = Math.min(closest, distance);
      pause = Math.max(0, pause - dt);
      if (left <= 0) {
        if (distance < REACH && pause <= 0) waited += dt;
        return waited > PATIENCE ? { got: false, lost: WAITING * dt } : null;
      }
      left -= dt;
      if (left > 0) return null;
      if (distance < REACH && Math.random() >= missChance(conditions)) return { got: true, lost: 0 };
      const minutes = between(DELAY);
      pause = 1 + minutes / 2;
      this.misses += 1;
      return { got: false, missed: true, lost: minutes * between(LEAK) };
    },
  };
}
