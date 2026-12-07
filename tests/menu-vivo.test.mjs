import test from 'node:test';
import assert from 'node:assert/strict';
import { menuMoon, flybyProgress, gleamProgress, diveZoom, DIVE, FLYBY, GLEAM } from '../menu-scene.mjs';
import { computeFrogPose, frogSword, waveSword, FROG_FRAMES } from '../frog-animation.mjs';
import { STRIKE_CONTACT } from '../sword-timing.mjs';
// Menú vivo: la luna, el vuelo de Don Zumbón, el brillo de las espadas y la zambullida. Solo presentación.
const menu = (w, h) => ({ width: w, height: h, x: w / 2, y: h * .5, size: Math.min(w * .9, h * .52, 580) });

test('la luna queda detrás del título, a su derecha y dentro de la pantalla', () => {
  for (const title of [{ x: 13, y: 87, w: 293, h: 124 }, { x: 14, y: 97, w: 362, h: 125 }, { x: 14, y: 96, w: 402, h: 127 }]) {
    const moon = menuMoon(title);
    assert.ok(moon.x > title.x + title.w / 2 && moon.x < title.x + title.w, 'a la derecha del título');
    assert.ok(moon.y - moon.r > 40 && moon.y < title.y + title.h / 2, 'arriba, bajo la barra del récord');
    assert.ok(moon.r >= 26 && moon.r <= 60);
  }
  assert.equal(menuMoon(null), null);
  assert.equal(menuMoon({ x: 0, y: 0, w: 0, h: 0 }), null, 'si el título no se ve, no hay luna');
});

test('Don Zumbón cruza la luna de vez en cuando, no todo el rato', () => {
  assert.equal(flybyProgress(FLYBY.offset - .1), null);
  assert.equal(flybyProgress(FLYBY.offset + FLYBY.duration + .1), null);
  let flying = 0;
  for (let t = 0; t < FLYBY.period * 3; t += .05) if (flybyProgress(t) !== null) flying++;
  assert.ok(flying / (FLYBY.period * 3 / .05) < .35, 'la mayor parte del tiempo el cielo está tranquilo');
  const mid = flybyProgress(FLYBY.offset + FLYBY.period + FLYBY.duration / 2);
  assert.ok(Math.abs(mid - .5) < .01, 'cada vuelta empieza de nuevo');
});

test('el brillo recorre la espada solo cuando la rana está quieta en guardia, y por turnos', () => {
  for (const [w, h] of [[320, 568], [390, 844], [430, 932]]) {
    const layout = menu(w, h);
    let seen = { left: 0, right: 0 };
    for (let clock = 0; clock < GLEAM.period * 2; clock += 1 / 60) {
      const both = ['left', 'right'].filter(side => gleamProgress(clock, side) !== null);
      assert.ok(both.length < 2, 'nunca las dos a la vez');
      for (const side of both) {
        const pose = computeFrogPose(side, layout, { state: 'menu', clock });
        assert.equal(pose.frame, FROG_FRAMES.guard, `${side} en guardia a los ${clock.toFixed(2)} s`);
        const sword = frogSword(side, layout, { state: 'menu', clock });
        assert.ok(sword && sword.tip.y < sword.hilt.y, 'la espada apunta hacia arriba');
        seen[side]++;
      }
    }
    assert.ok(seen.left > 0 && seen.right > 0);
  }
});

test('la zambullida acerca la cámara al agua y la devuelve a su sitio', () => {
  assert.equal(diveZoom(-1), 1);
  assert.equal(diveZoom(DIVE.time), 1);
  let last = 1;
  for (let t = 0; t < DIVE.splash; t += .01) { const z = diveZoom(t); assert.ok(z >= last - 1e-9 && z < 1.2); last = z; }
  for (let t = DIVE.splash; t < DIVE.time; t += .01) { const z = diveZoom(t); assert.ok(z <= last + 1e-9 && z >= 1); last = z; }
  assert.ok(diveZoom(DIVE.time - .01) < 1.01, 'acaba sin salto');
});

test('el adorno de la espada no cambia la espada que golpea', () => {
  const layout = { width: 390, height: 844, x: 195, y: 430, size: 250 };
  for (const side of ['left', 'right']) {
    const hit = waveSword(side, layout, STRIKE_CONTACT, { clock: 2, state: 'playing' });
    const shown = frogSword(side, layout, { clock: 2, state: 'playing', [side === 'left' ? 'waveStrikeLeft' : 'waveStrikeRight']: STRIKE_CONTACT });
    assert.deepEqual(shown, hit);
  }
});
