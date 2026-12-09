// Zoom del navegador: Safari deja ampliar la página aunque el viewport no quiera, y la ampliación se queda al volver
// a jugar, con los botones de acción fuera de la pantalla. Aquí se fija lo que lo evita (sin navegador: el texto de la
// página y los controles con elementos de mentira).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Controles } from '../aventura/controles.mjs';

const leer = f => fs.readFileSync(new URL(`../aventura/${f}`, import.meta.url), 'utf8');

test('la página pide no ampliarse, y lo que se desplaza solo se arrastra en vertical', () => {
  const meta = leer('index.html').match(/<meta name="viewport" content="([^"]+)"/)[1];
  for (const p of ['width=device-width', 'initial-scale=1', 'maximum-scale=1', 'user-scalable=no']) assert.ok(meta.includes(p), `al viewport le falta ${p}`);
  // Safari vuelve a dejar pellizcar y hacer doble toque dentro de lo que se desplaza: cada regla con overflow auto
  // o scroll tiene que cortarlo.
  const css = leer('estilo.css');
  const reglas = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , cuerpo]) => /overflow(-[xy])?\s*:\s*(auto|scroll)/.test(cuerpo));
  assert.ok(reglas.length > 0);
  for (const [, sel, cuerpo] of reglas) assert.match(cuerpo, /touch-action\s*:\s*pan-y/, `${sel.trim()} se desplaza y deja ampliar`);
  assert.match(css, /body \{[^}]*touch-action: none/, 'el juego en sí no deja ni pellizcar ni arrastrar');
});

test('juego.mjs corta el pellizco de Safari y encoge el juego si la página queda ampliada', () => {
  const js = leer('juego.mjs');
  assert.match(js, /\['gesturestart', 'gesturechange'\]\) document\.addEventListener\(tipo, e => e\.preventDefault\(\), \{ passive: false \}\)/);
  assert.match(js, /visualViewport\?\.addEventListener\('resize', seguirZoom\)/);
  assert.match(js, /visualViewport\?\.addEventListener\('scroll', seguirZoom\)/);
  assert.match(js, /scale\(\$\{1 \/ s\}\)/);
  // Y el lienzo se mide a su tamaño propio, no al encogido.
  assert.match(js, /pintor\.medir\(r\.width \* zoomPagina, r\.height \* zoomPagina/);
});

// Elementos de mentira: lo justo para que Controles se instale y reciba toques.
function elemento(rect = {}, ancho = 0) {
  const oyentes = {};
  return {
    oyentes, offsetWidth: ancho,
    addEventListener: (t, f) => (oyentes[t] ??= []).push(f),
    getBoundingClientRect: () => rect,
    setPointerCapture() {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
    style: { setProperty() {} },
    lanzar(t, e) { for (const f of oyentes[t] ?? []) f({ preventDefault() {}, pointerType: 'touch', pointerId: 1, ...e }); }
  };
}
function palancaEn(k) {
  // La zona mide 226 px; con la página ampliada (k < 1) se ve encogida a 226·k px.
  const zona = elemento({ left: 40, top: 300, width: 226 * k, height: 400 * k }, 226);
  const c = new Controles({ zona, palanca: elemento(), botones: { espada: elemento(), habilidad: elemento(), cambiar: elemento() } });
  return { c, zona };
}

test('la palanca responde igual al dedo con la página ampliada que sin ampliar', () => {
  const antes = globalThis.addEventListener;
  globalThis.addEventListener ??= () => {};
  try {
    // El dedo recorre lo mismo en la pantalla: sin zoom, 20 px; con zoom ×2 y el juego encogido a la mitad, 10 px de página.
    const normal = palancaEn(1), ampliada = palancaEn(.5);
    normal.zona.lanzar('pointerdown', { clientX: 100, clientY: 400 });
    normal.zona.lanzar('pointermove', { clientX: 120, clientY: 400 });
    ampliada.zona.lanzar('pointerdown', { clientX: 100, clientY: 400 });
    ampliada.zona.lanzar('pointermove', { clientX: 110, clientY: 400 });
    assert.ok(normal.c.vec[0] > .3 && normal.c.vec[0] < 1, `inclinación a medias (${normal.c.vec[0]})`);
    assert.ok(Math.abs(normal.c.vec[0] - ampliada.c.vec[0]) < 1e-9, `${normal.c.vec[0]} frente a ${ampliada.c.vec[0]}`);
    assert.equal(normal.c.radio, ampliada.c.radio);
    // La base de la palanca se dibuja en medidas de la zona: donde cayó el dedo.
    assert.equal(normal.c.toque.cx, 60);
    assert.equal(ampliada.c.toque.cx, 120);
    // Y la base sigue al dedo igual cuando se aleja mucho.
    normal.zona.lanzar('pointermove', { clientX: 200, clientY: 400 });
    ampliada.zona.lanzar('pointermove', { clientX: 150, clientY: 400 });
    assert.ok(normal.c.toque.cx > 60, 'la base se ha movido');
    assert.ok(Math.abs((normal.c.toque.cx - 60) - (ampliada.c.toque.cx - 120)) < 1e-9, 'y lo mismo en las dos');
    assert.deepEqual(normal.c.vec.map(v => +v.toFixed(9)), ampliada.c.vec.map(v => +v.toFixed(9)));
  } finally { if (antes === undefined) delete globalThis.addEventListener; }
});
