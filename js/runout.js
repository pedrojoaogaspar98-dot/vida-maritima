// Saída da rede por bombordo, junto à popa: o cunho segura o pano longe da hélice.
// Guinar com força fá-lo saltar do poste; devagar, a rede sai frouxa; depressa, sai aos esticões.

const BASE = [0.02, 0.06];    // risco de um lanço, antes do que o mestre faz
const STRETCH = 60;           // m de rede a que esse risco diz respeito
const POST = 0.2;             // quanto resta do risco com o pano seguro no cunho; com a tensão certa e sem guinar, nada
const JERK = 2.5;             // guinada
const [TIGHT, LOOSE] = [0.5, 1.8]; // tensão certa junto à borracha, ou não
const SWERVE = 1.2;           // s de leme até ser guinada
const JUMP = 2;               // s de leme até o pano saltar do cunho
const MOVING = 1.5;           // m/s
// Risco de o monte se atravessar, por cada STRETCH de rede: bem levado, nenhum; com pressa ou guinada; e com as duas.
const CROSSED = [0, 0.05, 0.1];

export function createRunout() {
  let base = BASE[0];
  let helm = 0;     // s de leme carregado
  let held = true;  // o pano corre encostado ao cunho
  let slack = 0;    // s com a rede frouxa
  return {
    get held() { return held; },
    get slack() { return slack > 3; },
    /** level: lanços já feitos: no princípio, o risco é o menor. */
    begin(level) {
      base = BASE[0] + (BASE[1] - BASE[0]) * Math.min(1, level / 8) * Math.random();
      helm = slack = 0;
      held = true;
    },
    /** metres: rede que saiu agora; best: nós certos. Devolve 'helice' se o pano vai para lá, 'monte' se o monte se atravessou, ou null. */
    update(dt, { speed, steer, metres, best: [low, high] }) {
      const knots = speed * 1.944;
      helm = Math.abs(steer) > 0.5 && speed > MOVING ? Math.min(JUMP + 1, helm + dt) : Math.max(0, helm - 1.5 * dt);
      if (helm > JUMP) held = false;
      else if (helm === 0) held = true; // o homem da popa volta a encostá-lo
      slack = knots < low - 0.3 && metres > 0 && speed > 0.5 ? slack + dt : 0;
      const tight = knots >= low - 0.3 && knots <= high + 0.3;
      const clean = held && tight && helm <= SWERVE;
      const risk = clean ? 0 : base * (held ? POST : 1) * (helm > SWERVE ? JERK : 1) * (tight ? TIGHT : LOOSE);
      const happens = (chance) => Math.random() < (chance * metres) / STRETCH;
      if (happens(risk)) return 'helice';
      return happens(CROSSED[Number(knots > high + 0.3) + Number(helm > SWERVE)]) ? 'monte' : null;
    },
  };
}
