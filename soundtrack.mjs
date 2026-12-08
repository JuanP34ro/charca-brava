/**
 * Charca Brava · banda sonora: qué pista suena en cada momento.
 * Las pistas son .m4a en assets/audio, compuestas y grabadas con tools/componer_musica.py
 * (instrumentos sintetizados, sin música de terceros). Suenan igual en iPhone (reproductor nativo)
 * y en ordenador (Web Audio, bucles sin costura).
 */
export const TRACKS = Object.freeze({
  menu: { loop: true },
  prologo: { loop: false },       // va con el prólogo (film.mjs), que se ve desde «Historia»
  'oleadas-1': { loop: true },    // oleadas 1 y 2: cada una son 12 s de la pista
  'oleadas-2': { loop: true },    // oleadas 3 y 4
  'oleadas-3': { loop: true },    // oleadas 5 y 6, un tono más arriba; al final asoma el jefe
  'jefe-entrada': { loop: true },
  jefe: { loop: true },
  'jefe-furia': { loop: true },
  'eclipse-renace': { loop: false }, // va con la escena en la que renace (STORY_CUES de eclipse.mjs)
  eclipse: { loop: true },
  victoria: { loop: false },
  epilogo: { loop: false },       // va con el epílogo y deja sonar el último acorde
  derrota: { loop: false }
});

/** Lo que suele venir después de cada pista (en ordenador, para tenerla lista a tiempo). */
export const NEXT = Object.freeze({
  menu: ['oleadas-1', 'prologo'],
  prologo: ['menu'],              // se ve desde «Historia» y vuelve al menú
  'oleadas-1': ['oleadas-2', 'derrota'],
  'oleadas-2': ['oleadas-3', 'derrota'],
  'oleadas-3': ['jefe-entrada', 'jefe'],
  'jefe-entrada': ['jefe'],
  jefe: ['jefe-furia', 'eclipse-renace'],
  'jefe-furia': ['eclipse-renace', 'derrota'],
  'eclipse-renace': ['eclipse'],
  eclipse: ['victoria', 'epilogo', 'derrota'],
  victoria: ['epilogo'],
  epilogo: ['menu'],
  derrota: ['menu', 'oleadas-1']
});

const DIRECT = Object.freeze({
  menu: 'menu', prologue: 'prologo', epilogue: 'epilogo', story: 'eclipse-renace',
  eclipse: 'eclipse', won: 'victoria', lost: 'derrota'
});

/** Pista para un momento del juego (`mode` como lo da game.mjs) o null (silencio). */
export function trackFor(mode, wave = 1, enraged = false) {
  if (mode === 'waves') return 'oleadas-' + Math.min(3, Math.max(1, Math.ceil((Math.floor(wave) || 1) / 2)));
  if (mode === 'intro') return 'jefe-entrada';
  if (mode === 'boss') return enraged ? 'jefe-furia' : 'jefe';
  return Object.hasOwn(DIRECT, mode) ? DIRECT[mode] : null;
}

export const trackUrl = key => new URL('./assets/audio/' + key + '.m4a', import.meta.url).href;
