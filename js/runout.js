// Saída da rede por bombordo, junto à popa: o cunho segura o pano longe da hélice.
// Governar a volta com ◀ é o normal. Só a guinada o tira de lá: andar depressa ou devagar, por si só, não traz risco nenhum.

const BASE = 0.03;            // risco de um lanço às guinadas, antes do que vem a seguir
const STRETCH = 60;           // m de rede a que esse risco diz respeito
const POST = 0.2;             // quanto resta do risco com o pano ainda seguro no cunho
const JERK = 2.5;             // guinada
const [EASY, FAST] = [0.5, 1.8]; // a guinar devagar e a guinar depressa
const QUICK = 3.75;           // m/s (7,3 nós): guinar acima disto é guinar depressa
const SWERVE = 1.2;           // s de leme até ser guinada
const TURNING = 0.06;         // ◀ é o lado da volta: só carregado cerca de 20 s seguidos é que conta como guinada
const JUMP = 2;               // s de leme até o pano saltar do cunho
const MOVING = 1.5;           // m/s
const CROSSED = [0.05, 0.1];  // risco de o monte se atravessar numa guinada, por cada STRETCH de rede: devagar e depressa

export function createRunout() {
  let helm = 0;     // s de leme carregado
  let held = true;  // o pano corre encostado ao cunho
  return {
    get held() { return held; },
    /** A guinar: é o que tira a rede do sítio. */
    get swerving() { return helm > SWERVE; },
    begin() {
      helm = 0;
      held = true;
    },
    /** metres: rede que saiu agora. Devolve 'helice' se o pano vai para lá, 'monte' se o monte se atravessou, ou null. */
    update(dt, { speed, steer, metres }) {
      helm = Math.abs(steer) > 0.5 && speed > MOVING ? Math.min(JUMP + 1, helm + dt * (steer < 0 ? TURNING : 1)) : Math.max(0, helm - 1.5 * dt);
      if (helm > JUMP) held = false;
      else if (helm === 0) held = true; // o homem da popa volta a encostá-lo
      if (held && !this.swerving) return null;
      const fast = speed > QUICK;
      const happens = (chance) => Math.random() < (chance * metres) / STRETCH;
      if (happens(BASE * (held ? POST : 1) * (this.swerving ? JERK : 1) * (fast ? FAST : EASY))) return 'helice';
      return this.swerving && happens(CROSSED[Number(fast)]) ? 'monte' : null;
    },
  };
}
