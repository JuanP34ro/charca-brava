import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameModel } from '../core.mjs';
import { bossPose, BOSS_RIGS, BOSS_POSE_TIMES } from '../eclipse-scene.mjs';
import { DEFEATED_RIG, defeatedFrame } from '../boss-fx.mjs';
// Don Zumbón golpeado, derrotado y rugiendo al renacer (docs/DIBUJOS.md, 11, 12 y 5). Solo presentación.

/** Ancho y alto de un .webp leyendo su cabecera (VP8X, VP8L o VP8). */
function webpSize(file) {
  const b = readFileSync(new URL('../assets/' + file, import.meta.url));
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

test('cada dibujo mide lo que espera su esqueleto, y las bisagras y el cuerpo caen dentro', () => {
  for (const [key, file] of [['hurt', 'eclipse-hurt.webp'], ['rebirth', 'eclipse-rebirth.webp']]) {
    const rig = BOSS_RIGS[key];
    assert.deepEqual(webpSize(file), [rig.width, rig.height], file);
    for (const [x, y] of rig.hinges) assert.ok(x > 0 && x < rig.width && y > 0 && y < rig.height);
    assert.ok(rig.hinges[0][0] < rig.width / 2 && rig.hinges[1][0] > rig.width / 2, 'un ala a cada lado');
    const xs = rig.body.map(p => p[0]);
    assert.ok(Math.min(...xs) > 60 && Math.max(...xs) < rig.width - 60, 'las alas quedan fuera del cuerpo');
  }
  assert.deepEqual(webpSize('eclipse-defeated.webp'), [DEFEATED_RIG.width, DEFEATED_RIG.height]);
});

test('a la misma escala que el dibujo de siempre: ni crece ni encoge al cambiar de pose', () => {
  for (const rig of Object.values(BOSS_RIGS)) {
    const wide = rig.width / rig.unit / 590;
    assert.ok(wide > .95 && wide < 1.2, 'ancho parecido al del jefe de siempre (590 px)');
  }
  const f = defeatedFrame(300);
  assert.ok(f.w > 270 && f.w < 330, 'derrotado, del ancho del jefe');
  assert.ok(f.crown.y < -f.h * .2 && Math.abs(f.crown.x) < f.w * .2, 'la corona, encima de la cabeza');
});

test('renace rugiendo en la historia y vuelve a su dibujo para el combate', () => {
  const e = { phase: 'story', hp: 5 };
  assert.equal(bossPose(e, { story: true, t: 2.5 }), null, 'aún es el caparazón');
  assert.equal(bossPose(e, { story: true, t: BOSS_POSE_TIMES.rebirth.from + .1 })?.key, 'rebirth');
  assert.equal(bossPose(e, { story: true, t: 5.0 })?.key, 'rebirth', 'ruge al lanzar la onda');
  assert.equal(bossPose(e, { story: true, t: 10.5 }), null, 'vuelve en su forma de combate');
});

test('golpeado tras cada contraataque que no es el último, y nunca antes del golpe', () => {
  const g = new GameModel({ timedWaves: true, finale: true, diveMoves: true, difficulty: 'normal', random: () => .468 });
  g.start(); g.beginBoss(); g.boss.hp = 1; g.hitBoss(1, false); g.defeatBoss();
  const seen = { dive: 0, wave: 0 };
  let guard = 0;
  while (g.state === 'playing' && guard++ < 4000) {
    const e = g.eclipse;
    if (e.phase === 'story') { g.update(.05); continue; }
    if (e.phase === 'window') { g.attack('left'); if (e.move === 'wave') { g.update(.05); g.attack('right'); } }
    const pose = bossPose(e, { story: false });
    if (pose) {
      assert.equal(e.phase, 'counter');
      assert.ok(e.t >= e.damageAt, 'después del golpe');
      assert.ok(e.hp > 0, 'el último golpe lo lleva el golpe final');
      assert.ok(pose.k > 0 && pose.k <= 1);
      seen[e.move]++;
    } else if (e.phase === 'counter' && e.hp > 0 && e.t >= e.damageAt && e.t < e.damageAt + .3) assert.fail('debería verse golpeado');
    g.update(1 / 60);
  }
  assert.equal(g.state, 'won');
  assert.ok(seen.dive > 0 && seen.wave > 0, 'en el picado y en la onda');
});
