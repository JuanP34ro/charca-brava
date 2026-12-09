// Charca Brava · Aventura — los retratos de busto del diálogo: quién sale, con qué cara y a qué lado.
// Funciones puras (se prueban en Node). Cómo se usan y qué dibujos faltan: docs/aventura/DIALOGOS.md y docs/aventura/DIBUJOS-RETRATOS.md.

/**
 * Las caras de cada personaje. La primera es la de siempre (la que pone si la línea no dice otra).
 * Solar y Lunar tienen las mismas, cinco cada una (mitad y mitad).
 */
export const CARAS = Object.freeze({
  solar: ['seria', 'sonrisa', 'firme', 'preocupada', 'orgullo'],
  lunar: ['curiosa', 'picara', 'entusiasmo', 'miedo', 'pensativa'],
  carpa: ['serena', 'ironica', 'triste'],
  pecas: ['orgulloso', 'culpa'],
  bruma: ['timida', 'segura'],
  avispa: ['furia', 'dolida', 'arrepentida']
});

/** La cara de siempre de cada uno. */
export const caraBase = quien => CARAS[quien]?.[0] ?? null;

/** Una cara que existe para ese personaje (si no, la de siempre). */
export function caraDe(quien, cara) {
  return CARAS[quien]?.includes(cara) ? cara : caraBase(quien);
}

/**
 * Bustos ya dibujados, `quien-cara` (archivo `img/busto-<quien>-<cara>.webp`, mirando a la derecha de quien mira).
 * Los originales, a 1024 px, están en la rama privada `arte-aventura-pro` (repositorio `charca-brava-aventura`), carpeta `retratos/` (docs/aventura/DIBUJOS-RETRATOS.md).
 * Si un día falta alguno, sale la figura entera que ya hay.
 */
export const BUSTOS = new Set([
  'solar-seria', 'solar-sonrisa', 'solar-firme', 'solar-preocupada', 'solar-orgullo',
  'lunar-curiosa', 'lunar-picara', 'lunar-entusiasmo', 'lunar-miedo', 'lunar-pensativa',
  'carpa-serena', 'carpa-ironica', 'carpa-triste',
  'pecas-orgulloso', 'pecas-culpa',
  'bruma-timida', 'bruma-segura',
  'avispa-furia', 'avispa-dolida', 'avispa-arrepentida'
]);

/** Figuras que ya hay en el juego, para cuando falta el busto. `mira`: hacia qué lado está vuelto el dibujo. */
const FIGURA = {
  solar: { src: 'a/solar.webp', mira: 'izq' },
  lunar: { src: 'a/lunar.webp', mira: 'der' },
  carpa: { src: 'img/carpa-asoma.webp', mira: 'izq' },
  pecas: { src: 'img/pecas.webp', mira: 'der' },
  bruma: { src: 'img/bruma.webp', mira: 'der' },
  avispa: { src: 'a/avispa.webp', mira: 'izq' },
  'avispa-arrepentida': { src: 'img/avispa-arrepentida.webp', mira: 'izq' }
};

/** Qué dibujo sale para `quien` con `cara`: el busto si ya está; si no, la figura. Null si no tiene. */
export function bustoDe(quien, cara) {
  if (!CARAS[quien]) return null;
  const c = caraDe(quien, cara);
  if (BUSTOS.has(quien + '-' + c)) return { src: `img/busto-${quien}-${c}.webp`, mira: 'der', busto: true, cara: c };
  const fig = FIGURA[quien + '-' + c] ?? FIGURA[quien];
  return fig ? { ...fig, busto: false, cara: c } : null;
}

/** Todos los dibujos de busto que se piden (para los prompts y las pruebas). */
export function bustosPedidos() {
  return Object.entries(CARAS).flatMap(([quien, caras]) => caras.map(c => quien + '-' + c));
}

/** Dónde se pone cada uno si su lado está libre: las ranas a los lados; los demás, enfrente (a la derecha). */
export const LADO = Object.freeze({ solar: 'izq', lunar: 'der', carpa: 'der', pecas: 'der', bruma: 'der', avispa: 'der' });

const RANAS = new Set(['solar', 'lunar']);
const enfrente = lado => (lado === 'izq' ? 'der' : 'izq');

/**
 * Coloca a quien habla en uno de los dos huecos. `huecos`: { izq, der, habla } (quién hay a cada lado y de qué lado
 * habló el último). Si ya está, habla desde su sitio. Si no, va a su lado de siempre si está libre. Si no:
 * - una rana se pone enfrente de quien no es rana (las dos ranas comparten lado frente a la Carpa, la Avispa…);
 * - quien no es rana va a su lado, salvo que ya haya otro que no es rana: entonces, enfrente de quien acaba de hablar.
 * Devuelve los huecos nuevos.
 */
export function colocar(huecos, quien) {
  if (huecos.izq === quien) return { ...huecos, habla: 'izq' };
  if (huecos.der === quien) return { ...huecos, habla: 'der' };
  const suyo = LADO[quien] ?? 'der';
  let lado = suyo;
  if (huecos[suyo]) {
    const ajeno = ['izq', 'der'].find(l => huecos[l] && !RANAS.has(huecos[l]));
    if (RANAS.has(quien)) lado = ajeno ? enfrente(ajeno) : huecos.habla ? enfrente(huecos.habla) : suyo;
    else if (!RANAS.has(huecos[suyo])) lado = huecos.habla ? enfrente(huecos.habla) : enfrente(suyo);
  }
  return { ...huecos, [lado]: quien, habla: lado };
}

/** Si hay que darle la vuelta al dibujo para que, desde su lado, mire hacia el centro. */
export const voltear = (lado, mira) => (lado === 'izq' ? mira !== 'der' : mira !== 'izq');
