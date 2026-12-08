import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { FILMS, FILM_FILES, filmFrame, coverRect } from '../film.mjs';
// Prólogo y epílogo: viñetas con cámara, rótulos que no se pisan y una charca viva al empezar y al acabar.

for (const [id, film] of Object.entries(FILMS)) {
  test(`${id}: siempre se ve algo y los rótulos no se pisan`, () => {
    for (let t = 0; t < film.duration; t += .05) {
      const f = filmFrame(film, t);
      assert.ok(f.captions.length <= 1, `un solo rótulo a la vez (${t.toFixed(2)} s)`);
      const panels = f.shots.filter(s => s.img).reduce((a, s) => a + s.alpha, 0);
      const live = f.shots[0].alpha;
      assert.ok(panels + live > .5 || t > film.duration - film.fade, `nunca a oscuras (${t.toFixed(2)} s)`);
    }
    assert.equal(filmFrame(film, 0).shots[0].alpha, 1, 'empieza en la charca viva');
    assert.ok(filmFrame(film, film.duration - .01).shots.every(s => s.alpha < .05), 'acaba fundiéndose con la charca');
    assert.ok(filmFrame(film, film.duration).done);
    assert.ok(film.duration < 20, 'corta: menos de 20 s');
    for (const c of film.captions) assert.ok(c.to - c.from >= 2.5, 'cada rótulo dura lo bastante para leerse');
  });

  test(`${id}: la cámara se mueve con calma y se queda quieta si se reduce el movimiento`, () => {
    for (const s of film.shots.filter(s => s.cam)) {
      const mid = (s.from + s.to) / 2;
      const still = filmFrame(film, mid, { moving: false }).shots.find(x => x.img === s.img).cam;
      assert.deepEqual([still.x, still.y, still.z], s.cam[1], 'sin movimiento, el encuadre final');
      const a = filmFrame(film, s.from).shots.find(x => x.img === s.img).cam;
      const b = filmFrame(film, s.to).shots.find(x => x.img === s.img).cam;
      assert.deepEqual([a.x, a.y, a.z], s.cam[0]); assert.deepEqual([b.x, b.y, b.z], s.cam[1]);
      assert.equal(s.cam[1][2], 1, 'acaba con la viñeta entera a lo ancho');
    }
  });
}

test('las viñetas existen, se guardan sin conexión y se cargan aparte', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const file of Object.values(FILM_FILES)) {
    assert.ok(existsSync(new URL('../assets/' + file.split('?')[0], import.meta.url)), file);
    assert.ok(sw.includes("'./assets/" + file + "'"), 'en el service worker: ' + file);
  }
  for (const film of Object.values(FILMS)) for (const s of film.shots) if (s.img) assert.ok(FILM_FILES[s.img], s.img);
});

test('el encuadre siempre cubre la pantalla, sin bordes vacíos', () => {
  for (const [W, H] of [[320, 568], [375, 553], [390, 664], [390, 844], [430, 932], [844, 390]]) {
    for (const cam of [{ x: 0, y: 0, z: 1 }, { x: 1, y: 1, z: 1.45 }, { x: .5, y: .12, z: 1.25 }, { x: .6, y: .36, z: 1.45 }]) {
      const r = coverRect(1024, 1536, W, H, cam);
      assert.ok(r.x <= 0 && r.y <= 0 && r.x + r.w >= W - 1e-6 && r.y + r.h >= H - 1e-6, `${W}×${H}`);
    }
    const c = coverRect(1024, 1536, W, H, { x: .5, y: .5, z: 1 });
    assert.ok(Math.abs(c.x + c.w / 2 - W / 2) < 1e-6, 'centrado');
  }
});

test('sin prólogo: JUGAR va directo a la partida y el menú no tiene «Historia»', () => {
  const code = readFileSync(new URL('../game.mjs', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const play = code.slice(code.indexOf('function play()'), code.indexOf('\n}', code.indexOf('function play()')));
  assert.ok(play.includes('start()'), 'JUGAR empieza la partida');
  assert.ok(!play.includes('playFilm'), 'sin película al pulsar JUGAR');
  assert.ok(!html.includes('story-button') && !code.includes('story-button'), 'sin botón «Historia»');
  assert.deepEqual(Object.keys(FILMS), ['epilogue'], 'solo queda el epílogo');
});
