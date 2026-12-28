// Corrente do mar: cada sítio tem a sua, que é a mesma se lá se voltar no mesmo dia.

const random = () => Math.random() * 2 * Math.PI;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

export function createCurrents() {
  let seed;
  const currents = {
    /** Outro dia, outras correntes. */
    renew() { seed = [random(), random(), random(), random()]; },
    /** Em m/s. level: lanços já feitos; no princípio, pouca corrente. */
    at(x, z, level) {
      const [base, a, b, c] = seed;
      const angle = base + 1.1 * Math.sin(x / 85 + a) + 1.1 * Math.sin(z / 75 + b);
      const strength = 0.5 + 0.25 * Math.sin(x / 60 - z / 95 + c) + 0.25 * Math.sin(z / 50 + a);
      const speed = clamp(0.06 + 0.1 * strength + 0.03 * level, 0, 0.4) * (level < 3 ? 1 : 0.6 + 0.6 * strength);
      return { x: Math.sin(angle) * speed, z: Math.cos(angle) * speed, speed, knots: speed * 1.944 };
    },
  };
  currents.renew();
  return currents;
}
