// Noite de muita correnteza: a água corre forte e estraga o lanço, mesmo havendo peixe. Não se diz: lê-se na água a passar pelo casco e nas boias deitadas.
// Só contas e números; quem pergunta a força da água é current.js.

// ===== VALORES PARA AFINAR =====
/** parte: das noites, com maré normal (mais na viva, menos na morta); nos: a corrente mais forte dessa noite; piso: no sítio mais manso, parte dela. */
export const NOITE = { parte: 0.12, nos: [1.6, 2], piso: 0.72 };
/** Nós a que a força começa a contar, e a que conta toda. */
export const FORCA = [0.9, 1.9];
/** A arrear. arrasta: m/s que a rede já largada foge a mais do que a arte, e é isso que entorta e abre o cerco; boca: parte do peixe que sai por segundo pela abertura. */
export const CERCO = { arrasta: 0.4, boca: 0.004 };
/** L/s que o motor gasta a mais, só a segurar a arte contra a água. */
export const SEGURAR = 0.12;
/** A alar. demora e cansa: quanto mais, em parte do costume; puxa: parte a mais do peso da rede, a adernar a arte; lado: m que a rede é arrastada. */
export const ALAR = { demora: 0.5, cansa: 0.6, puxa: 0.3, lado: 14 };
/** O que se vê. deita: rad que as boias se deitam; afunda: m que se metem na água; espuma: quanto se vê da água a passar pelo casco e pelas boias, e corre: vezes a velocidade dela. */
export const SINAIS = { deita: 0.75, afunda: 0.16, espuma: 1.7, corre: 2 };
// ===============================

const clamp01 = (n) => Math.max(0, Math.min(1, n));

/** Se esta noite é de correnteza. luck: de 0 a 1, um por dia; tide: vezes a corrente, conforme a maré. */
export const isTorrent = (luck, tide = 1) => luck < NOITE.parte * tide;
/** Quanto a corrente estraga, de 0 a 1. */
export const forceOf = (knots) => clamp01((knots - FORCA[0]) / (FORCA[1] - FORCA[0]));
