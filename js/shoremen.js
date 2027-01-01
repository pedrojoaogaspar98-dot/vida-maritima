// Os rabuteiros: gente de terra, que não vai ao mar nem conta na tripulação. Empurram a cuba no embarque (embark.js), aguentam o cabo no encalhar e
// descarregam o peixe (hands.js). Aqui está só quantos são e como se vestem, para serem os mesmos em todo o lado.
const shirt = (jacket, trousers, hat, skin) => ({ outfit: 'blue', wear: { jacket, trousers, hat, skin, bib: false, hood: false, shortSleeves: true, simple: true } });

/** Os quatro das caixas. */
export const PORTERS = [
  shirt('#e8e3d6', '#2b3b5c', '#171210', '#4d3222'), shirt('#c9422f', '#4a4f55', '#171210', '#5a3a28'),
  shirt('#3f8f6a', '#2a2d33', '#d9a322', '#432a1d'), shirt('#e2b63c', '#2b3b5c', '#171210', '#573726'),
];
/** Os dois que entram no barco: o do salabardo e o que junta o peixe. */
export const LOADERS = [{ outfit: 'bibOrange', wear: { simple: true, hat: '#d9a322' } }, { outfit: 'bibBlue', wear: { simple: true, hat: '#e9e3d2' } }];
export const SHOREMEN = [...PORTERS, ...LOADERS];
