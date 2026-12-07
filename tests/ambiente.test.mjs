import test from 'node:test';
import assert from 'node:assert/strict';
import { Ambient, lotusTarget } from '../ambient.mjs';
// Flores de loto: se abren con las oleadas, se cierran con la lluvia y la tormenta y se abren al vencer.

test('las flores de loto siguen la aventura', () => {
  assert.equal(lotusTarget('menu', 1), 1, 'en el menú, abiertas');
  assert.equal(lotusTarget('waves', 1), .5, 'en la primera oleada, a medias');
  assert.equal(lotusTarget('waves', 2), 1, 'desde la segunda, abiertas');
  assert.equal(lotusTarget('waves', 4), .5, 'con lluvia se cierran a medias');
  assert.equal(lotusTarget('waves', 6), 0, 'con la tormenta, cerradas');
  assert.equal(lotusTarget('boss', 6), 0, 'frente a Don Zumbón, cerradas');
  assert.equal(lotusTarget('eclipse-storm', 6, undefined, true), 1, 'al vencer, abiertas');
});

test('se abren y se cierran poco a poco, cada una a su ritmo', () => {
  const a = new Ambient();
  assert.ok(a.bloom.every(b => b === 1));
  a.update(.5, { phase: 'waves', wave: 6, enraged: false });
  assert.ok(a.bloom.every(b => b < 1 && b > 0), 'a medio cerrar tras medio segundo');
  assert.ok(new Set(a.bloom).size > 1, 'no todas a la vez');
  for (let i = 0; i < 60; i++) a.update(.1, { phase: 'waves', wave: 6, enraged: false });
  assert.ok(a.bloom.every(b => b === 0), 'cerradas en la tormenta');
  for (let i = 0; i < 80; i++) a.update(.1, { phase: 'eclipse', wave: 6, enraged: false, won: true });
  assert.ok(a.bloom.every(b => b === 1), 'abiertas al amanecer');
});
