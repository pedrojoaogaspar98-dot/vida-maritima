// Falhas do lanço: quando podem acontecer, que aviso dão, como se safam e o que custam. Nunca sem aviso.

const SAFE_SPEED = 1.3;  // m/s: devagar que chegue para safar
const CLEARING = 1.6;    // s a safar

/**
 * Sem at, não acontece sozinha: provoca-se com strike(). quick: há menos tempo para safar.
 * stage: 'set' (largada), 'purse' (fecho) ou 'haul' (alagem). at: altura do lanço em que pode acontecer (0 a 1).
 * fail(speed): o que acontece a quem força. loss: parte do peixe; lost: perde-se o cerco; broken: o que fica por consertar (ver faults.js); tears: quantos rasgões.
 */
const KINDS = [
  {
    id: 'amurada', stage: 'set', at: 0.2,
    warn: 'Safa... safa... Boias encravadas!', fix: 'Abranda e toca em SAFAR',
    good: 'Boias encravadas na amurada: abrandaste e safaste a dobra.',
    fail: (speed) => (speed > 3.5
      ? { lost: true, broken: 'net', text: 'Forçaste com as boias encravadas: o pano foi à hélice e o motor teve de parar.' }
      : { loss: 0.35, broken: 'net', text: 'Forçaste com as boias encravadas: rasgou pano e saiu peixe pelo rombo.' }),
  },
  {
    id: 'coca', stage: 'set', at: 0.45,
    warn: 'Coca no cabo de fechar!', fix: 'Alivia: abranda e toca em SAFAR',
    good: 'Coca no cabo de fechar: aliviaste e o cabo voltou a correr.',
    fail: () => ({ loss: 0.3, broken: 'net', text: 'Seguiste com uma coca no cabo: uma patilha partiu e abriu fuga por baixo.' }),
  },
  {
    id: 'ponta', stage: 'set', at: 0.7,
    warn: 'Safa... safa... Ponta de caça presa!', fix: 'Abranda e toca em SAFAR',
    good: 'Ponta de caça presa numa dobra: abrandaste e safaste a tempo.',
    fail: (speed) => (speed > 3.5
      ? { lost: true, broken: 'net', text: 'A ponta de caça saiu antes da hora e foi à hélice: motor parado e cerco perdido.' }
      : { loss: 0.5, text: 'A ponta de caça saiu antes da hora: abriu fuga por baixo e o peixe escapou.' }),
  },
  {
    id: 'helice', stage: 'set', quick: 0.7,
    warn: 'Pano a correr para a hélice!', fix: 'Abranda e toca em SAFAR',
    good: 'O pano fugia para a hélice: abrandaste e voltou a encostar-se ao cunho.',
    fail: () => ({ lost: true, broken: 'net', text: 'O pano enrolou-se na hélice: o motor parou e perdeu-se o cerco.' }),
  },
  {
    id: 'monte', stage: 'set',
    warn: 'Monte atravessado: sai aos soluços!', fix: 'Abranda e toca em SAFAR',
    good: 'Monte atravessado: abrandaste e endireitaram as camadas.',
    fail: (speed) => (speed > 3.5
      ? { lost: true, broken: 'net', text: 'Forçaste com o monte atravessado: a rede saltou o cunho, foi à hélice e o motor teve de parar.' }
      : { loss: 0.25, broken: 'net', text: 'Forçaste com o monte atravessado: o pano saiu embrulhado, rasgou e fugiu peixe.' }),
  },
  {
    id: 'enrola', stage: 'set',
    warn: 'Água a bordo: a rede enrola-se!', fix: 'Abranda e toca em SAFAR',
    good: 'Adernou de mais e a rede começou a enrolar-se: abrandaste e desembrulharam-na.',
    fail: () => ({ lost: true, text: 'Forçaste com a arte adernada e água a bordo: a rede enrolou-se toda e perdeu-se o lanço.' }),
  },
  {
    id: 'engate', stage: 'purse',
    warn: 'Rede engatada no fundo!', fix: 'Pára de puxar e toca em SAFAR',
    good: 'Rede engatada no fundo: paraste a artinida, aliviaste e ela soltou-se.',
    fail: () => ({ lost: true, broken: 'net', tears: 2, text: 'Forçaste a artinida com a rede engatada no fundo: rasgão grande e cerco perdido.' }),
  },
  {
    id: 'argolas', stage: 'purse', at: 0.3,
    warn: 'Volta cruzada nas argolas!', fix: 'Pára de puxar e toca em SAFAR',
    good: 'Volta cruzada nas argolas: aliviaste a tensão e desfizeste a coca.',
    fail: () => ({ loss: 0.6, broken: 'net', text: 'Puxaste à força com volta cruzada: partiu a patilha e o fundo ficou aberto.' }),
  },
  {
    id: 'guincho', stage: 'purse', at: 0.62,
    warn: 'Cabo encavalitado no guincho!', fix: 'Pára o guincho e toca em SAFAR',
    good: 'Cabo encavalitado no cabrestante: paraste e enrolaste direito.',
    fail: () => ({ loss: 0.2, broken: 'winch', text: 'Insististe com o cabo encavalitado: o guincho avariou. Conserto em terra: 5.000 Kz.' }),
  },
  {
    id: 'alagem', stage: 'haul', at: 0.4,
    warn: 'O monte cresce torto!', fix: 'Pára de alar e toca em SAFAR',
    good: 'Pano dobrado na alagem: paraste, aliviaste o peso e rearrumaste em camadas.',
    fail: (speed, crew) => ({ loss: crew.tear, broken: 'net', text: 'Alaste à força com o pano dobrado: rasgou o saco e saiu peixe.' }),
  },
];

/** level: lanços já feitos; sea e current: 0 a 1; crew: efeitos da tripulação (ver roster.js). */
export function createMishaps() {
  let conditions = null;
  let pending = [];
  let allowed = 0;
  let active = null;

  function start(kind) {
    const time = (conditions.level < 3 ? 9 : 6.5) * (kind.quick ?? 1);
    active = { ...kind, time, left: time, clearing: 0 };
  }

  return {
    get active() { return active; },
    /** O que não é por acaso: provocou-o a manobra. */
    strike(id) { if (!active) start(KINDS.find((kind) => kind.id === id)); },

    begin(given) {
      conditions = given;
      pending = KINDS.filter((kind) => kind.at !== undefined);
      active = null;
      allowed = given.level < 2 ? 1 : given.level < 5 ? 2 : 4;
    },

    /** Vê se está na altura de alguma falha. hurry: pressa com que se largou, 0 a 1. */
    check(stage, progress, hurry) {
      if (active) return;
      const due = pending.filter((kind) => kind.stage === stage && progress >= kind.at);
      for (const kind of due) {
        pending.splice(pending.indexOf(kind), 1);
        const { level, sea, current, crew } = conditions;
        const danger = 0.05 + 0.035 * Math.min(8, level) + 0.4 * hurry + 0.12 * sea + 0.15 * current;
        const risk = Math.min(0.8, danger) * (crew.risks[kind.id] ?? 1);
        if (allowed <= 0 || Math.random() >= risk) continue;
        allowed--;
        start(kind);
        return;
      }
    },

    /** Já se pode safar? Na largada é preciso ir devagar; no fecho, não puxar. */
    canClear: (speed, pulling) => (active?.stage === 'set' ? speed < SAFE_SPEED : !pulling),

    clear() { if (active && !active.clearing) active.clearing = 0.001; },

    /** Devolve { fixed: texto, id } ou { failed: {...} } quando a falha se resolve. */
    update(dt, speed, pulling) {
      if (!active) return null;
      const calm = this.canClear(speed, pulling);
      if (active.clearing > 0) {
        if (!calm) active.clearing = 0;
        else {
          active.clearing += dt / CLEARING;
          if (active.clearing >= 1) {
            const { good, id } = active;
            active = null;
            return { fixed: good, id };
          }
        }
      }
      // O tempo só corre enquanto se força.
      if (!calm) active.left -= dt;
      if (active.left > 0) return null;
      const failed = active.fail(speed, conditions.crew);
      active = null;
      return { failed };
    },
  };
}
