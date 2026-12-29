// A abertura do cerco: enquanto a volta não fecha, é por ali que sai a cuba que ficou lá dentro.

const BESIDE = [14, 6];   // m de volta entre a cabeça da rede e o sítio por onde passa, e a mais para a segunda cuba
const OUTSIDE = [18, 9];  // m para fora do cerco onde fica à espera, e a mais para a segunda
const BRISK = 3.2;        // m/s: conta-se com a arte a andar pelo menos isto, para a cuba nunca sair tarde

const TURN = 2 * Math.PI;

/** center e radius: o cerco; heading: rumo da arte quando a rede começou a sair; boat: a arte. */
export function gateOf(center, radius, heading, boat) {
  const point = (angle, away) => ({ x: center.x + Math.cos(angle) * away, z: center.z - Math.sin(angle) * away });
  const angleOf = (i) => heading + (BESIDE[0] + BESIDE[1] * i) / radius;
  return {
    /** Por onde sai a cuba i, na linha da rede, e onde fica, já do lado de fora. */
    way: (i) => [point(angleOf(i), radius), point(angleOf(i), radius + OUTSIDE[0] + OUTSIDE[1] * i)],
    /** s até a arte lá chegar, a dar a volta por bombordo. */
    seconds(i) {
      const now = Math.atan2(center.z - boat.position.z, boat.position.x - center.x);
      const left = (((now - angleOf(i)) % TURN) + TURN) % TURN;
      return (left * radius) / Math.max(BRISK, boat.speed);
    },
  };
}
