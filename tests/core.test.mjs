// Pruebas de las reglas, sin navegador: node --test tests/core.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel, DIFFICULTIES, ROUND_SECONDS, BOSS_INTRO_SECONDS } from '../core.mjs';

function seeded(seed = 7) {
  let x = seed >>> 0;
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** Juega solo: ataca en cuanto un lado está a tiro y elige siempre la primera mejora. */
function autoplay(game, seconds) {
  for (let t = 0; t < seconds && ['playing', 'upgrade'].includes(game.state); t += 1 / 60) {
    if (game.state === 'upgrade') game.chooseUpgrade(game.upgradeOptions[0].id);
    game.update(1 / 60);
    for (const side of ['left', 'right']) if (game.readyOn(side)) game.attack(side);
    if (game.energy >= 100 && game.enemies.length >= 4) game.croak();
  }
  game.drainEvents();
}

test('cada dificultad fija sus vidas al empezar', () => {
  for (const [id, settings] of Object.entries(DIFFICULTIES)) {
    const game = new GameModel({ random: seeded(), difficulty: id });
    game.start();
    assert.equal(game.lives, settings.lives);
    assert.equal(game.maxLives, settings.lives);
  }
});

test('una dificultad desconocida se ignora', () => {
  const game = new GameModel({ difficulty: 'imposible' });
  assert.equal(game.difficulty, 'normal');
  assert.equal(game.setDifficulty('imposible'), false);
});

test('no se cambia la dificultad en mitad de una partida', () => {
  const game = new GameModel({ random: seeded() });
  game.start();
  assert.equal(game.setDifficulty('hard'), false);
  assert.equal(game.difficulty, 'normal');
  game.pause();
  assert.equal(game.setDifficulty('hard'), false);
});

test('los bichos van más deprisa en Legendaria que en Tranquila', () => {
  const easy = new GameModel({ random: seeded(), difficulty: 'easy' });
  const hard = new GameModel({ random: seeded(), difficulty: 'hard' });
  easy.start(); hard.start();
  const a = easy.spawnEnemy('mosquito'), b = hard.spawnEnemy('mosquito');
  assert.ok(b.speed > a.speed);
});

test('la mejora de curación no supera el máximo de la dificultad', () => {
  const game = new GameModel({ random: seeded(), difficulty: 'hard' });
  game.start();
  game.state = 'upgrade';
  game.upgradeOptions = [{ id: 'heal', tier: 1 }];
  game.chooseUpgrade('heal');
  assert.equal(game.lives, 4);
});

test('Don Zumbón se enfada a mitad de vida y acelera sus fases', () => {
  const game = new GameModel({ random: seeded() });
  game.start();
  game.beginBoss();
  game.drainEvents();
  const calmTelegraph = game.boss.phaseDuration;
  game.hitBoss(game.boss.maxHp / 2, true);
  const events = game.drainEvents().map(event => event.type);
  assert.ok(events.includes('bossRage'));
  assert.equal(game.boss.enraged, true);
  // Recorre las fases hasta el siguiente aviso tras un ciclo completo.
  while (game.boss.phase !== 'recover') game.advanceBossPhase();
  game.advanceBossPhase();
  assert.equal(game.boss.phase, 'telegraph');
  assert.ok(game.boss.phaseDuration < calmTelegraph);
  assert.equal(game.drainEvents().filter(event => event.type === 'bossRage').length, 0);
});

test('el último golpe no provoca la furia, sino la victoria', () => {
  const game = new GameModel({ random: seeded() });
  game.start(); game.beginBoss(); game.drainEvents();
  game.hitBoss(game.boss.maxHp, true);
  game.defeatBoss();
  const types = game.drainEvents().map(event => event.type);
  assert.ok(!types.includes('bossRage'));
  assert.equal(game.state, 'won');
});

test('el duelo final dura lo que marca la dificultad', () => {
  const game = new GameModel({ random: seeded(), difficulty: 'easy' });
  game.start(); game.beginBoss();
  assert.equal(game.time, DIFFICULTIES.easy.bossTime);
});

test('la partida termina siempre y los puntos dependen de la dificultad', () => {
  const scores = {};
  for (const id of Object.keys(DIFFICULTIES)) {
    const game = new GameModel({ random: seeded(11), difficulty: id });
    game.start();
    autoplay(game, ROUND_SECONDS + 120);
    assert.ok(['won', 'lost'].includes(game.state), id + ' terminó en ' + game.state);
    assert.ok(game.score > 0);
    scores[id] = game.score;
  }
  assert.ok(scores.hard > scores.easy);
});

test('una pausa no consume tiempo', () => {
  const game = new GameModel({ random: seeded() });
  game.start(); game.update(1); game.pause();
  const time = game.time;
  game.update(5);
  assert.equal(game.time, time);
});

test('la presentación del jefe no gasta tiempo, no genera bichos y no deja atacar', () => {
  const game = new GameModel({ random: seeded() });
  game.start(); game.beginBoss(); game.drainEvents();
  assert.equal(game.boss.phase, 'intro');
  const energy = game.energy;
  assert.equal(game.attack('left').accepted, false);
  assert.equal(game.croak(), false);
  assert.equal(game.energy, energy);
  // update() avanza como mucho 0,25 s por llamada, así que se avanza en fotogramas.
  for (let t = 0; t < BOSS_INTRO_SECONDS - 0.1; t += 1 / 60) game.update(1 / 60);
  assert.equal(game.boss.phase, 'intro');
  assert.equal(game.time, game.bossSeconds);
  assert.equal(game.enemies.length, 0);
  assert.equal(game.totalAttacks, 0);
  for (let i = 0; i < 12; i++) game.update(1 / 60);
  assert.equal(game.boss.phase, 'telegraph');
  assert.ok(game.time < game.bossSeconds);
});
