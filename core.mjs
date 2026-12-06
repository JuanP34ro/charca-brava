export const WAVE_SECONDS = 12;
export const ROUND_SECONDS = WAVE_SECONDS * 6;
export const BOSS_SECONDS = 40;
export const MAX_LIVES = 5;
export const MAX_ENERGY = 100;
export const POWER_NAMES = ['Ranitas de barrio', 'Bíceps de charca', 'Leyendas del croac'];
export const WAVE_NAMES = Object.freeze([
  'La charca despierta', 'Mosquitos con prisas', 'Avispas sin modales',
  'Escarabajos de gimnasio', 'Aquí no se merienda', 'La última zumbada'
]);
export const UPGRADES = Object.freeze([
  { id: 'reach', tier: 1, name: 'Espada de junco', description: 'Alcanza a los bichos antes con una espada más larga.' },
  { id: 'energy', tier: 1, name: 'Pulmones de croac', description: 'Carga el Supercroac un 35% más rápido.' },
  { id: 'heal', tier: 1, name: 'Merienda de campeón', description: 'Recupera 2 corazones, hasta un máximo de 5.' },
  { id: 'damage', tier: 2, name: 'Espada de leyenda', description: 'Cada espadazo causa 1 punto de daño extra.' },
  { id: 'shield', tier: 2, name: 'Casco de nenúfar', description: 'Dos escudos absorben los próximos 2 golpes.' },
  { id: 'score', tier: 2, name: 'Corona de charca', description: 'Consigue un 25% más de puntos desde ahora.' }
].map(upgrade => Object.freeze(upgrade)));

export const DIFFICULTIES = Object.freeze({
  easy: Object.freeze({ id: 'easy', name: 'Tranquila', speed: 0.82, spawn: 1.22, lives: 6, score: 0.8, bossTime: 48 }),
  normal: Object.freeze({ id: 'normal', name: 'Brava', speed: 1, spawn: 1, lives: 5, score: 1, bossTime: 40 }),
  hard: Object.freeze({ id: 'hard', name: 'Legendaria', speed: 1.16, spawn: 0.86, lives: 4, score: 1.35, bossTime: 36 })
});
export const BOSS_RAGE_RATIO = 0.5;

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const EPSILON = 1e-8;
/** Presentación del jefe: no consume el tiempo del duelo ni deja atacar. */
export const BOSS_INTRO_SECONDS = 2.6;
const BOSS_PHASES = Object.freeze({ intro: BOSS_INTRO_SECONDS, telegraph: 0.9, charge: 0.45, vulnerable: 1.5, recover: 0.6 });
// Phase two: Don Zumbón telegraphs less and recovers faster, but stays fair.
const BOSS_RAGE_PHASES = Object.freeze({ telegraph: 0.62, charge: 0.36, vulnerable: 1.25, recover: 0.45 });
const otherSide = side => side === 'left' ? 'right' : 'left';

/**
 * Browser-independent campaign rules. Enemy progress runs from 0 (pond edge)
 * to 1 (contact). All timers use seconds; boss.phaseTime is elapsed in its phase.
 * A seeded random function makes spawning deterministic for tests.
 */
export class GameModel {
  constructor({ random = Math.random, difficulty = 'normal' } = {}) {
    this.random = random;
    this.difficulty = 'normal';
    this.setDifficulty(difficulty);
    this.reset('menu');
  }

  /** Only between rounds, so a running adventure keeps the rules it started with. */
  setDifficulty(id) {
    if (!Object.hasOwn(DIFFICULTIES, id)) return false;
    if (this.state && !['menu', 'won', 'lost'].includes(this.state)) return false;
    this.difficulty = id;
    return true;
  }

  get settings() {
    return DIFFICULTIES[this.difficulty] || DIFFICULTIES.normal;
  }

  get maxLives() {
    return this.settings.lives;
  }

  get bossSeconds() {
    return this.settings.bossTime;
  }

  reset(state = 'menu') {
    this.state = state;
    this.stage = 'waves';
    this.elapsed = 0;
    this.time = ROUND_SECONDS;
    this.score = 0;
    this.lives = this.maxLives;
    this.shield = 0;
    this.energy = 0;
    this.kills = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.wave = 1;
    this.powerLevel = 1;
    this.enemies = [];
    this.events = [];
    this.cooldowns = { left: 0, right: 0 };
    this.invulnerability = 0;
    this.spawnTimer = 0.9;
    this.serial = 0;
    this.lastSide = '';
    this.sameSideCount = 0;
    this.totalAttacks = 0;
    this.successfulAttacks = 0;
    this.perfects = 0;
    this.superUses = 0;
    this.damageTaken = 0;
    this.perks = [];
    this.upgradeTier = 0;
    this.upgradeOptions = [];
    this.boss = null;
    this.bossElapsed = 0;
    this.bossDefeated = false;
    this.rank = '';
    this.medal = '';
    this.finishReason = '';
  }

  get reach() {
    return [0.58, 0.54, 0.50][this.powerLevel - 1] - (this.perks.includes('reach') ? 0.08 : 0);
  }

  get damage() {
    return (this.powerLevel === 3 ? 2 : 1) + (this.perks.includes('damage') ? 1 : 0);
  }

  get multiplier() {
    return Math.min(4, 1 + Math.floor(this.combo / 5));
  }

  get accuracy() {
    return this.totalAttacks ? this.successfulAttacks / this.totalAttacks : 0;
  }

  start() {
    this.reset('playing');
    this.emit('start');
    this.emitWave();
    return true;
  }

  menu() {
    this.reset('menu');
  }

  pause() {
    if (this.state !== 'playing') return false;
    this.state = 'paused';
    this.emit('pause');
    return true;
  }

  resume() {
    if (this.state !== 'paused') return false;
    this.state = 'playing';
    this.emit('resume');
    return true;
  }

  emit(type, data = {}) {
    this.events.push({ type, at: this.elapsed, ...data });
  }

  emitWave() {
    this.emit('wave', { wave: this.wave, name: WAVE_NAMES[this.wave - 1], duration: WAVE_SECONDS });
  }

  drainEvents() {
    const pending = this.events;
    this.events = [];
    return pending;
  }

  readyOn(side) {
    if (side !== 'left' && side !== 'right') return false;
    return this.enemies.some(enemy => enemy.side === side && enemy.progress >= this.reach)
      || Boolean(this.boss && this.boss.hp > 0 && !this.boss.blocked && this.boss.phase === 'vulnerable' && this.boss.side === side);
  }

  chooseUpgrade(id) {
    if (this.state !== 'upgrade') return false;
    const upgrade = this.upgradeOptions.find(option => option.id === id);
    if (!upgrade) return false;
    this.perks.push(upgrade.id);
    if (id === 'heal') this.lives = Math.min(this.maxLives, this.lives + 2);
    if (id === 'shield') this.shield += 2;
    this.upgradeOptions = [];
    this.upgradeTier = 0;
    this.cooldowns.left = this.cooldowns.right = 0;
    this.invulnerability = Math.max(this.invulnerability, 0.7);
    this.state = 'playing';
    this.emit('upgradeChosen', { upgrade: { ...upgrade }, perks: [...this.perks] });
    this.emitWave();
    return true;
  }

  spawnEnemy(forcedType) {
    let side = this.random() < 0.5 ? 'left' : 'right';
    if (this.sameSideCount >= 2 && side === this.lastSide) side = otherSide(side);
    this.sameSideCount = side === this.lastSide ? this.sameSideCount + 1 : 1;
    this.lastSide = side;
    const roll = this.random();
    const waspChance = this.wave >= 3 ? 0.10 + (this.wave - 3) * 0.035 : 0;
    const beetleChance = this.wave === 1 ? 0 : Math.min(0.30, 0.13 + this.wave * 0.025);
    const type = forcedType || (roll < waspChance ? 'wasp' : roll < waspChance + beetleChance ? 'beetle' : 'mosquito');
    const travelSeconds = type === 'wasp' ? 2.4 - (this.wave - 3) * 0.09
      : (type === 'beetle' ? 4.5 : 3.8) - (this.wave - 1) * 0.18;
    const enemy = {
      id: ++this.serial, side, type, progress: 0, speed: this.settings.speed / travelSeconds,
      hp: type === 'beetle' ? 2 : 1, maxHp: type === 'beetle' ? 2 : 1,
      phase: this.random() * Math.PI * 2, lane: (this.random() - 0.5) * 2,
      hitFlash: 0, warning: type === 'wasp' ? 0.65 : 0
    };
    this.enemies.push(enemy);
    if (type === 'wasp') this.emit('waspWarning', { side, enemy: { ...enemy }, duration: enemy.warning });
    return enemy;
  }

  /** Split at campaign and boss boundaries; an overlay never consumes game time. */
  update(dt) {
    if (this.state !== 'playing' || !Number.isFinite(dt) || dt <= 0) return;
    let budget = Math.min(dt, 0.25);
    while (budget > EPSILON && this.state === 'playing') {
      const campaignLeft = this.stage === 'waves' ? this.wave * WAVE_SECONDS - this.elapsed : this.bossSeconds - this.bossElapsed;
      const phaseLeft = this.stage === 'boss' ? this.boss.phaseDuration - this.boss.phaseTime : Infinity;
      // Short physics slices keep grace periods and warnings fair on slow frames.
      const step = Math.min(budget, 0.05, Math.max(0, campaignLeft), Math.max(0, phaseLeft));
      if (step > EPSILON) {
        this.elapsed += step;
        const intro = this.stage === 'boss' && this.boss.phase === 'intro';
        if (this.stage === 'boss') {
          if (!intro) this.bossElapsed = Math.min(this.bossSeconds, this.bossElapsed + step);
          this.boss.phaseTime += step;
          this.boss.hitFlash = Math.max(0, this.boss.hitFlash - step);
        }
        this.time = Math.max(0, this.stage === 'boss' ? this.bossSeconds - this.bossElapsed : ROUND_SECONDS - this.elapsed);
        this.advanceWorld(step, !intro);
        budget -= step;
      }
      if (this.state !== 'playing') break;
      if (this.stage === 'waves' && this.elapsed >= this.wave * WAVE_SECONDS - EPSILON) {
        this.elapsed = this.wave * WAVE_SECONDS;
        this.time = Math.max(0, ROUND_SECONDS - this.elapsed);
        if (this.wave === 6) this.beginBoss();
        else {
          this.wave++;
          if (this.wave === 3 || this.wave === 5) {
            this.upgradeTier = this.wave === 3 ? 1 : 2;
            this.upgradeOptions = UPGRADES.filter(option => option.tier === this.upgradeTier);
            this.state = 'upgrade';
            this.emit('upgrade', { tier: this.upgradeTier, wave: this.wave, options: this.upgradeOptions.map(option => ({ ...option })) });
          } else this.emitWave();
        }
      } else if (this.stage === 'boss') {
        if (this.bossElapsed >= this.bossSeconds - EPSILON) {
          this.bossElapsed = this.bossSeconds;
          this.time = 0;
          this.finish('lost', 'timeout');
        } else if (this.boss.phaseTime >= this.boss.phaseDuration - EPSILON) {
          this.advanceBossPhase();
        }
      }
      // Only a boundary can create a zero step, and it was handled above.
      if (step <= EPSILON && this.state !== 'playing') break;
    }
  }

  advanceWorld(dt, spawning = true) {
    this.cooldowns.left = Math.max(0, this.cooldowns.left - dt);
    this.cooldowns.right = Math.max(0, this.cooldowns.right - dt);
    this.invulnerability = Math.max(0, this.invulnerability - dt);
    if (spawning) this.spawnTimer -= dt;
    while (this.spawnTimer <= 0) {
      if (this.enemies.length < 12) this.spawnEnemy(this.stage === 'boss' ? 'mosquito' : undefined);
      const base = (this.stage === 'boss' ? (this.boss?.enraged ? 2.0 : 2.6)
        : [1.15, 1.03, 0.91, 0.79, 0.67, 0.56][this.wave - 1]) * this.settings.spawn;
      this.spawnTimer += this.stage === 'boss' ? base : base * (0.92 + this.random() * 0.16);
    }
    const surviving = [];
    for (const enemy of this.enemies) {
      const warning = Math.max(0, enemy.warning || 0);
      enemy.warning = Math.max(0, warning - dt);
      enemy.progress += enemy.speed * Math.max(0, dt - warning);
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      if (enemy.progress < 1) surviving.push(enemy);
      else if (this.state === 'playing') this.takeDamage(enemy.side, 'enemy', enemy);
    }
    this.enemies = surviving;
  }

  takeDamage(side, source = 'enemy', enemy = null) {
    if (this.state !== 'playing') return false;
    const representation = enemy ? { ...enemy } : { id: 'boss', type: 'boss', side, progress: 1 };
    if (this.invulnerability > EPSILON) {
      this.emit('escaped', { enemy: representation, source });
      return false;
    }
    this.invulnerability = 0.7;
    if (this.shield > 0) {
      this.shield--;
      this.emit('shield', { side, shield: this.shield, source, enemy: representation });
      return false;
    }
    this.combo = 0;
    this.lives = Math.max(0, this.lives - 1);
    this.damageTaken++;
    this.emit('damage', { side, lives: this.lives, source, enemy: representation });
    if (this.lives <= 0) this.finish('lost', 'lives');
    return true;
  }

  beginBoss() {
    this.stage = 'boss';
    this.bossElapsed = 0;
    this.time = this.bossSeconds;
    this.enemies = [];
    this.spawnTimer = 1.6;
    this.lives = Math.min(this.maxLives, this.lives + 1);
    this.energy = MAX_ENERGY;
    this.invulnerability = Math.max(this.invulnerability, 0.7);
    this.boss = {
      hp: 32, maxHp: 32, side: 'left', phase: 'intro', phaseTime: 0,
      phaseDuration: BOSS_PHASES.intro, cycle: 1, hitFlash: 0,
      phaseHits: 0, requiredHits: 2, blocked: false, enraged: false
    };
    this.emit('bossStart', { boss: { ...this.boss }, time: this.bossSeconds, intro: BOSS_INTRO_SECONDS });
    this.emitBossPhase();
  }

  emitBossPhase() {
    const { phase, side, phaseDuration, cycle, blocked } = this.boss;
    this.emit('bossPhase', { phase, side, phaseDuration, cycle, blocked });
  }

  advanceBossPhase() {
    const boss = this.boss;
    if (boss.phase === 'intro') boss.phase = 'telegraph';
    else if (boss.phase === 'telegraph') boss.phase = 'charge';
    else if (boss.phase === 'charge') {
      boss.phase = 'vulnerable';
      boss.phaseHits = 0;
    } else if (boss.phase === 'vulnerable') {
      if (!boss.blocked) this.takeDamage(boss.side, 'boss');
      if (this.state !== 'playing') return;
      boss.phase = 'recover';
    } else {
      boss.phase = 'telegraph';
      boss.side = otherSide(boss.side);
      boss.cycle++;
      boss.phaseHits = 0;
      boss.blocked = false;
    }
    boss.phaseTime = 0;
    boss.phaseDuration = (boss.enraged ? BOSS_RAGE_PHASES : BOSS_PHASES)[boss.phase];
    this.emitBossPhase();
  }

  attack(side) {
    if ((side !== 'left' && side !== 'right') || this.state !== 'playing') return { accepted: false };
    if (this.boss?.phase === 'intro') return { accepted: false, intro: true };
    const targets = this.enemies.filter(enemy => enemy.side === side && enemy.progress >= this.reach);
    // A successful block closes this cycle without punishing an extra tap.
    if (!targets.length && this.boss && this.boss.side === side && this.boss.blocked) {
      return { accepted: false, guarded: true };
    }
    if (this.cooldowns[side] > EPSILON) return { accepted: false, cooldown: true };
    this.cooldowns[side] = [0.23, 0.21, 0.19][this.powerLevel - 1];
    this.totalAttacks++;
    this.emit('attack', { side });
    const bossReady = this.boss && this.boss.hp > 0 && !this.boss.blocked && this.boss.phase === 'vulnerable' && this.boss.side === side;
    if (!targets.length && !bossReady) {
      const previousCombo = this.combo;
      this.combo = 0;
      this.emit('miss', { side, lostCombo: previousCombo });
      return { accepted: true, hit: false };
    }
    this.successfulAttacks++;
    let defeated = 0;
    const perfectCount = targets.filter(enemy => enemy.progress >= 0.82 && enemy.progress <= 0.96).length;
    for (const enemy of targets) {
      enemy.hp -= this.damage;
      enemy.hitFlash = 0.15;
      if (enemy.hp <= 0) { this.defeat(enemy, false); defeated++; }
      else {
        enemy.progress = Math.max(this.reach - 0.035, enemy.progress - 0.055);
        this.awardPoints(15);
        this.addEnergy(5);
        this.emit('armoredHit', { side, enemy: { ...enemy } });
      }
    }
    this.enemies = this.enemies.filter(enemy => enemy.hp > 0);
    if (perfectCount > 0) {
      this.perfects += perfectCount;
      const points = this.awardPoints(40 * perfectCount * this.multiplier);
      this.addEnergy(10 * perfectCount);
      this.emit('perfect', { side, count: perfectCount, points });
    }
    if (bossReady) this.hitBoss(this.damage, false);
    const count = targets.length + (bossReady ? 1 : 0);
    this.emit('hit', { side, count, defeated, perfect: perfectCount > 0, boss: Boolean(bossReady) });
    if (this.boss && this.boss.hp <= 0) this.defeatBoss();
    return { accepted: true, hit: true, count, defeated, perfect: perfectCount > 0, boss: Boolean(bossReady) };
  }

  awardPoints(amount) {
    const points = Math.round(amount * (this.perks.includes('score') ? 1.25 : 1) * this.settings.score);
    this.score += points;
    return points;
  }

  addEnergy(amount) {
    const before = this.energy;
    this.energy = clamp(this.energy + amount * (this.perks.includes('energy') ? 1.35 : 1), 0, MAX_ENERGY);
    if (before < MAX_ENERGY && this.energy === MAX_ENERGY) this.emit('charged');
  }

  defeat(enemy, superAttack) {
    this.kills++;
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const value = enemy.type === 'beetle' ? 150 : enemy.type === 'wasp' ? 130 : 100;
    const points = this.awardPoints(value * this.multiplier);
    if (!superAttack) this.addEnergy(14 + this.powerLevel);
    this.emit('kill', { enemy: { ...enemy }, points, superAttack, combo: this.combo });
    const newPower = this.kills >= 25 ? 3 : this.kills >= 10 ? 2 : 1;
    if (newPower > this.powerLevel) {
      this.powerLevel = newPower;
      this.emit('power', { level: newPower, name: POWER_NAMES[newPower - 1] });
    }
  }

  hitBoss(damage, superAttack) {
    const boss = this.boss;
    if (!boss || boss.hp <= 0) return;
    const actualDamage = Math.min(boss.hp, damage);
    boss.hp -= actualDamage;
    boss.hitFlash = 0.18;
    if (!superAttack) { boss.phaseHits++; this.addEnergy(8); }
    if (superAttack || boss.phaseHits >= boss.requiredHits) {
      if (!boss.blocked) this.emit('bossBlocked', { side: boss.side, cycle: boss.cycle, superAttack });
      boss.blocked = true;
    }
    this.awardPoints(40 * actualDamage);
    this.emit('bossHit', {
      side: boss.side, damage: actualDamage, hp: boss.hp, maxHp: boss.maxHp,
      phaseHits: boss.phaseHits, blocked: boss.blocked, superAttack
    });
    if (!boss.enraged && boss.hp > 0 && boss.hp <= boss.maxHp * BOSS_RAGE_RATIO) {
      // The current phase keeps its length; the faster rhythm starts with the next one.
      boss.enraged = true;
      this.emit('bossRage', { hp: boss.hp, maxHp: boss.maxHp });
    }
  }

  croak() {
    if (this.state !== 'playing' || this.energy < MAX_ENERGY || this.boss?.phase === 'intro') return false;
    this.energy = 0;
    this.superUses++;
    const victims = this.enemies.slice();
    this.emit('croak', { count: victims.length, bossDamage: this.boss && this.boss.hp > 0 ? 5 : 0 });
    for (const enemy of victims) { enemy.hp = 0; this.defeat(enemy, true); }
    this.enemies = [];
    if (this.boss && this.boss.hp > 0) this.hitBoss(5, true);
    if (this.boss && this.boss.hp <= 0) this.defeatBoss();
    return true;
  }

  defeatBoss() {
    if (!this.boss || this.bossDefeated || this.boss.hp > 0) return;
    this.bossDefeated = true;
    this.boss.phase = 'defeated';
    this.boss.phaseTime = 0;
    this.boss.phaseDuration = 0;
    this.enemies = [];
    const points = this.awardPoints(1500);
    this.emit('bossDefeated', { points });
    this.finish('won', 'boss');
  }

  finish(outcome, reason = outcome === 'won' ? 'boss' : 'lives') {
    if (this.state !== 'playing') return;
    this.state = outcome;
    this.finishReason = reason;
    if (outcome === 'won') this.awardPoints(500 + this.lives * 100);
    this.rank = outcome !== 'won' ? 'C' : this.accuracy >= 0.9 && this.damageTaken <= 2 && this.perfects >= 8 ? 'S'
      : this.accuracy >= 0.75 && this.lives >= Math.min(3, this.maxLives - 1) ? 'A' : 'B';
    this.medal = { S: 'Corona del estanque', A: 'Espada de la charca', B: 'Guardián de nenúfar', C: 'Renacuajo valiente' }[this.rank];
    this.emit('finish', {
      outcome, reason, score: this.score, kills: this.kills, combo: this.maxCombo,
      lives: this.lives, accuracy: this.accuracy, rank: this.rank, medal: this.medal,
      perfects: this.perfects, bossDefeated: this.bossDefeated, perks: [...this.perks],
      shield: this.shield, totalAttacks: this.totalAttacks, superUses: this.superUses,
      damageTaken: this.damageTaken, difficulty: this.difficulty
    });
  }

  snapshot() {
    return {
      state: this.state, stage: this.stage, difficulty: this.difficulty, maxLives: this.maxLives,
      elapsed: this.elapsed, time: this.time,
      score: this.score, lives: this.lives, shield: this.shield, energy: this.energy,
      kills: this.kills, combo: this.combo, maxCombo: this.maxCombo, wave: this.wave,
      powerLevel: this.powerLevel, reach: this.reach, damage: this.damage,
      perfects: this.perfects, totalAttacks: this.totalAttacks,
      successfulAttacks: this.successfulAttacks, accuracy: this.accuracy,
      superUses: this.superUses, damageTaken: this.damageTaken, perks: [...this.perks],
      upgradeTier: this.upgradeTier, upgradeOptions: this.upgradeOptions.map(option => ({ ...option })),
      boss: this.boss ? { ...this.boss } : null, bossElapsed: this.bossElapsed,
      bossDefeated: this.bossDefeated, rank: this.rank, medal: this.medal, finishReason: this.finishReason,
      enemies: this.enemies.map(enemy => ({ ...enemy }))
    };
  }
}
