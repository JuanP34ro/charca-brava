import test from 'node:test';
import assert from 'node:assert/strict';
import { computeFrogPose, waveSword, CHEER_DURATION } from '../frog-animation.mjs';
import { STRIKE_CONTACT } from '../sword-timing.mjs';
// Ranas con más personalidad en las oleadas: solo presentación, sin tocar dónde golpea la espada.
const layout = { width: 390, height: 844, x: 195, y: 430, size: 250 };
const base = { clock: 2, state: 'playing', powerLevel: 1 };
test('se inclinan hacia el bicho que llega y se tensan cuando está a tiro', () => {
  for (const [side, prop, out] of [['left', 'threatLeft', -1], ['right', 'threatRight', 1]]) {
    const calm = computeFrogPose(side, layout, base);
    const near = computeFrogPose(side, layout, { ...base, [prop]: .7 });
    const ready = computeFrogPose(side, layout, { ...base, [prop]: 1 });
    assert.equal(near.action, 'ready');
    assert.ok(near.rotation * out > 0, 'se inclina hacia fuera, por donde llega el bicho');
    assert.ok(ready.rotation * out > near.rotation * out, 'a tiro se inclina más');
    assert.ok(ready.scaleY < 1 && ready.scaleX > 1, 'se agacha, tensa');
    assert.ok((ready.x - calm.x) * out > 0, 'da un paso hacia el bicho');
    assert.equal(computeFrogPose(side, layout, { ...base, [prop]: .2 }).action, 'idle', 'lejos, nada');
  }
});
test('saltan de alegría con la racha, Lunar un instante después; con «Reducir movimiento» no saltan', () => {
  const at = t => ({ ...base, cheer: CHEER_DURATION - t });
  const l = computeFrogPose('left', layout, at(.3)), r = computeFrogPose('right', layout, at(.3));
  assert.equal(l.action, 'cheer'); assert.equal(r.action, 'cheer');
  assert.ok(l.lift > 5, 'Solar está en el aire');
  assert.ok(l.lift > r.lift, 'Lunar salta después');
  assert.equal(computeFrogPose('left', layout, { ...at(.3), calm: true }).lift, 0);
  assert.notEqual(computeFrogPose('left', layout, at(.7)).action, 'cheer', 'el salto termina');
});
test('la espada que golpea no cambia con las reacciones nuevas', () => {
  for (const side of ['left', 'right']) {
    const plain = waveSword(side, layout, STRIKE_CONTACT, base);
    const busy = waveSword(side, layout, STRIKE_CONTACT, { ...base, threatLeft: 1, threatRight: 1, cheer: .5 });
    assert.deepEqual(busy, plain);
  }
});
