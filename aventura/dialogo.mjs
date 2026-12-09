// Charca Brava · Aventura — cómo se dicen las cosas: el ritmo y los efectos del texto de los diálogos y de las
// frases sueltas que se dicen jugando (sin parar el juego). Funciones puras: se prueban en Node.
//
// Marcas dentro del texto (véase docs/aventura/DIALOGOS.md):
//   *palabra*   la palabra que pesa: color y un pequeño golpe
//   ~texto~     ondea (lo que se dice cantando, o medio en sueños)
//   ^texto^     tiembla (grito, rabia, miedo)
//   _texto_     bajito: un susurro, más pequeño, más tenue y más lento
//   |           un silencio dentro de la frase
// La puntuación también marca el ritmo: tras «.», «?» o «!» se espera un poco; tras «…», más; tras «,», poco.

/** Letras por segundo de cada voz: la Abuela Carpa habla despacio, Lunar deprisa. */
export const VOZ = Object.freeze({
  solar: { cps: 40 }, lunar: { cps: 54 }, carpa: { cps: 30 }, pecas: { cps: 52 }, bruma: { cps: 36 },
  avispa: { cps: 46 }, cartel: { cps: 64 }, tesoro: { cps: 64 }
});

const MARCAS = { '*': 'enf', '~': 'onda', '^': 'temblor', '_': 'bajito' };
const PAUSA = { '.': .3, '?': .32, '!': .3, '…': .48, ',': .12, ';': .15, ':': .18, '—': .22 };
const CIERRA = new Set(['»', '"', ')']);
const SILENCIO = .45;

/** Lo que se lee, sin las marcas. */
export function textoPlano(texto) { return String(texto).replace(/[*~^_|]/g, ''); }

/** ¿Están bien cerradas las marcas? (cada una aparece un número par de veces). */
export function marcasCerradas(texto) {
  return Object.keys(MARCAS).every(m => (String(texto).split(m).length - 1) % 2 === 0);
}

/**
 * Parte el texto en letras con sus efectos y el momento en que sale cada una (segundos desde el principio).
 * Devuelve { letras: [{ c, efectos, en }], dura }. `dura` es cuándo sale la última.
 */
export function ritmo(texto, quien) {
  const cps = VOZ[quien]?.cps ?? 46;
  const cs = [...String(texto)];
  const activos = new Set();
  const letras = [];
  let t = 0;
  // La siguiente letra que se ve (saltando marcas y comillas de cierre), para decidir si hay pausa.
  const siguiente = i => { for (let j = i + 1; j < cs.length; j++) if (!MARCAS[cs[j]] && cs[j] !== '|' && !CIERRA.has(cs[j])) return cs[j]; return null; };
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i];
    if (c === '|') { t += SILENCIO; continue; }
    if (MARCAS[c]) { const m = MARCAS[c]; if (activos.has(m)) activos.delete(m); else activos.add(m); continue; }
    letras.push({ c, efectos: [...activos], en: +t.toFixed(4) });
    const lento = activos.has('bajito') ? 1.35 : activos.has('enf') ? 1.15 : 1;
    t += (c === ' ' ? .45 : 1) * lento / cps;
    const sig = siguiente(i);
    if (PAUSA[c] && sig !== null && !PAUSA[sig]) t += PAUSA[c];
  }
  return { letras, dura: letras.length ? letras[letras.length - 1].en : 0 };
}

/** Cuánto se queda una frase suelta en pantalla: lo justo para leerla con calma. */
export function duracionFrase(texto) {
  const n = textoPlano(texto).length;
  return Math.min(4.5, Math.max(1.4, .6 + n / 14));
}
