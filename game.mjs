import { GameModel, DIFFICULTIES, POWER_NAMES, WAVE_NAMES, WAVE_SECONDS, ROUND_SECONDS, UPGRADES } from './core.mjs?v=adventure-4';
import { drawFrogTeam, ATTACK_DURATION, HURT_DURATION, SUPER_DURATION, POWER_DURATION } from './frog-animation.mjs';
import { enemyScreenPosition, drawCombatEnemy, bossScreenPosition, drawBoss, drawArenaAccents } from './combat-visuals.mjs';
import { icon, PERK_ICONS, MEDALS, readProfile, recordRun } from './profile.mjs';

const $ = id => document.getElementById(id);
const canvas = $('game-canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const savedDifficulty = (() => { try { return localStorage.getItem('charca:difficulty'); } catch { return null; } })();
const game = new GameModel({ difficulty: Object.hasOwn(DIFFICULTIES, savedDifficulty || "") ? savedDifficulty : 'normal' });
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const number = new Intl.NumberFormat('es-ES');
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const lerp = (a, b, t) => a + (b - a) * t;
const store = {
  get(key, fallback) { try { return localStorage.getItem('charca:' + key) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem('charca:' + key, String(value)); } catch {} }
};
let best = Math.max(0, Number(store.get('best', 0)) || 0);
let profile = readProfile();
best = Math.max(best, profile.best);
let soundOn = store.get('sound', 'true') !== 'false';
let audio = null;
let noiseBuffer = null;
let width = 1, height = 1, dpr = 1;
let clock = 0, lastFrame = 0, previousState = '', previousLives = -1;
let toastTime = 0, lastMissTip = -10;
let chapterTime = 0, lastWaspTip = -10, lastPerks = '', infoOpen = null;
let musicStep = 0, nextMusic = 0;
let shake = 0;
const timers = { hurt: 0, hurtLeft: 0, hurtRight: 0, super: 0, power: 0, wink: 0, left: 0, right: 0, perfect: 0, victory: 0, shield: 0 };
const freshTimers = new Set();
function triggerTimer(name, duration) { timers[name] = duration; freshTimers.add(name); }
const particles = [], popups = [], slashes = [], rings = [], fallen = [];
const pointerHolds = new Map(), keyHolds = new Set();
const repeatTimers = { left: 0, right: 0 };
function clearHolds() { pointerHolds.clear(); keyHolds.clear(); repeatTimers.left = repeatTimers.right = 0; }
function held(side) {
  const keys = side === 'left' ? ['KeyA', 'ArrowLeft'] : ['KeyD', 'ArrowRight'];
  return keys.some(code => keyHolds.has(code)) || [...pointerHolds.values()].includes(side);
}
const sprites = {};
for (const [key, file] of Object.entries({
  guard: 'frogs-guard.png',
  actions: 'frog-actions-v2.png', pond: 'pond.webp', enemies: 'enemies-v3.png'
})) {
  const image = new Image();
  image.decoding = 'async';
  image.src = new URL('./assets/' + file, import.meta.url).href;
  image.onload = () => { sprites[key] = image; };
}

function resize() {
  const bounds = canvas.getBoundingClientRect();
  width = Math.max(1, bounds.width || innerWidth);
  height = Math.max(1, bounds.height || innerHeight);
  dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize, { passive: true });
window.visualViewport?.addEventListener('resize', resize, { passive: true });
resize();

function scene() {
  const short = height < 500;
  const top = short ? 78 : 130;
  const bottom = height - (short ? 100 : 168);
  const arena = Math.max(110, bottom - top);
  const menu = game.state === 'menu';
  return {
    width, height,
    x: width / 2,
    y: menu ? height * 0.50 : top + arena * 0.54,
    size: menu ? Math.min(width * 0.90, height * 0.52, 580) : Math.min(width * 0.64, arena * 0.72, 420),
    top, bottom, arena,
    bossTop: short ? 96 : height < 650 ? 196 : 264
  };
}

function enemyPosition(enemy, layout = scene()) {
  return enemyScreenPosition(enemy, layout, clock);
}

function text(id, value) {
  const node = $(id);
  if (node && node.textContent !== String(value)) node.textContent = String(value);
}

function setSoundUI() {
  const button = $('sound-button');
  if (!button) return;
  button.dataset.muted = String(!soundOn);
  button.setAttribute('aria-pressed', String(soundOn));
  button.setAttribute('aria-label', soundOn ? 'Silenciar sonido' : 'Activar sonido');
  button.title = soundOn ? 'Silenciar sonido' : 'Activar sonido';
}

function ensureAudio() {
  if (!soundOn) return;
  try {
    if (!audio) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      audio = new Audio();
      noiseBuffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.14), audio.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch { audio = null; }
}

function tone(frequency, endFrequency, duration, volume = 0.05, type = 'triangle', delay = 0) {
  if (!audio || !soundOn || audio.state !== 'running') return;
  const start = audio.currentTime + delay;
  const oscillator = audio.createOscillator(), gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain); gain.connect(audio.destination);
  oscillator.start(start); oscillator.stop(start + duration + 0.02);
}

function sound(kind) {
  if (!audio || !soundOn || audio.state !== 'running') return;
  if (kind === 'swing') {
    const source = audio.createBufferSource(), gain = audio.createGain(), filter = audio.createBiquadFilter();
    source.buffer = noiseBuffer; filter.type = 'bandpass'; filter.frequency.value = 1800;
    gain.gain.setValueAtTime(0.035, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.12);
    source.connect(filter); filter.connect(gain); gain.connect(audio.destination); source.start();
  } else if (kind === 'hit') tone(540, 940, 0.10, 0.055);
  else if (kind === 'perfect') { tone(880, 1320, 0.16, 0.045); tone(1320, 1760, 0.18, 0.025, 'sine', 0.06); }
  else if (kind === 'boss') { tone(98, 49, 0.6, 0.055, 'sawtooth'); tone(147, 73, 0.5, 0.03, 'triangle', 0.15); }
  else if (kind === 'shield') { tone(650, 310, 0.25, 0.035, 'sine'); tone(980, 490, 0.18, 0.02); }
  else if (kind === 'armor') tone(260, 160, 0.13, 0.05, 'square');
  else if (kind === 'damage') tone(170, 55, 0.26, 0.055, 'sawtooth');
  else if (kind === 'croak') {
    tone(180, 62, 0.28, 0.085, 'sawtooth');
    tone(155, 78, 0.24, 0.075, 'triangle', 0.22);
  } else if (kind === 'ready') {
    tone(523, 523, 0.12, 0.045); tone(784, 784, 0.18, 0.045, 'triangle', 0.12);
  } else if (kind === 'power' || kind === 'win') {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.18, 0.045, 'triangle', i * 0.09));
  }
}

function musicTick() {
  if (!audio || !soundOn || audio.state !== 'running' || game.state !== 'playing') { nextMusic = 0; return; }
  if (audio.currentTime < nextMusic) return;
  nextMusic = audio.currentTime + (game.stage === 'boss' ? 0.16 : 0.19);
  const step = musicStep++ % 32;
  const melody = [293.66,349.23,440,523.25,440,349.23,261.63,349.23];
  if (step % 4 === 0) tone(step < 16 ? 73.42 : 65.41, step < 16 ? 73.42 : 65.41, 0.34, 0.012, 'sine');
  if ([2,6,10,14,18,22,25,30].includes(step)) tone(melody[Math.floor(step / 4)], melody[Math.floor(step / 4)] * .998, .27, .009, 'sine');
  if (step % 8 === 0) tone(115, 43, .14, .012, 'sine');
}

function chapter(kicker, title, duration = 1.75) {
  text('chapter-kicker', kicker); text('chapter-title', title);
  $('chapter-banner').classList.add('show'); chapterTime = duration;
}

const DIFFICULTY_NOTES = {
  easy: '6 vidas · bichos más lentos · puntos ×0,8',
  normal: '5 vidas · ritmo clásico · 6 oleadas + jefe final',
  hard: '4 vidas · bichos veloces · puntos ×1,35'
};
function setDifficultyUI() {
  for (const button of document.querySelectorAll('[data-difficulty]')) {
    const active = button.dataset.difficulty === game.difficulty;
    button.setAttribute('aria-checked', String(active));
    button.tabIndex = active ? 0 : -1;
  }
  text('difficulty-note', DIFFICULTY_NOTES[game.difficulty]);
}
function chooseDifficulty(id) {
  if (!game.setDifficulty(id)) return;
  store.set('difficulty', id); setDifficultyUI(); previousLives = -1; syncUI();
}

function updateProfileUI() {
  text('wins-value', profile.wins); text('medals-count', profile.medals.length + '/6');
  $('medals-grid').replaceChildren();
  for (const medal of MEDALS) {
    const tile = document.createElement('article');
    tile.className = 'medal-tile' + (profile.medals.includes(medal.id) ? ' unlocked' : '');
    tile.innerHTML = icon(medal.icon);
    const title = document.createElement('h3'); title.textContent = medal.name;
    const description = document.createElement('p'); description.textContent = medal.description;
    tile.append(title, description); $('medals-grid').append(tile);
  }
}

function renderPerks() {
  const key = game.perks.join(',');
  if (key === lastPerks) return;
  lastPerks = key;
  for (const id of ['perk-strip', 'pause-perks']) {
    $(id).replaceChildren();
    for (const perkId of game.perks) {
      const upgrade = UPGRADES.find(u => u.id === perkId);
      const pill = document.createElement('span'); pill.className = 'perk-pill';
      pill.innerHTML = icon(PERK_ICONS[perkId]);
      const label = document.createElement('span'); label.textContent = upgrade.name;
      pill.append(label); $(id).append(pill);
    }
  }
}

function renderUpgrades(options) {
  $('upgrade-options').replaceChildren();
  for (const [index, upgrade] of options.entries()) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'upgrade-option';
    button.dataset.upgrade = upgrade.id;
    button.innerHTML = `<span class="upgrade-icon">${icon(PERK_ICONS[upgrade.id])}</span><kbd class="upgrade-key">${index + 1}</kbd>`;
    const title = document.createElement('h3'); title.textContent = upgrade.name;
    const copy = document.createElement('p'); copy.textContent = upgrade.description;
    button.append(title, copy); button.addEventListener('click', () => chooseUpgrade(upgrade.id));
    $('upgrade-options').append(button);
  }
}

function chooseUpgrade(id) {
  if (!game.chooseUpgrade(id)) return;
  ensureAudio(); clearHolds(); handleEvents(); syncUI();
}

function showInfo(id) {
  infoOpen = id; document.body.dataset.info = 'true'; $(id).hidden = false;
  $(id).querySelector('button')?.focus();
}
function closeInfo() {
  if (!infoOpen) return;
  $(infoOpen).hidden = true; infoOpen = null; document.body.dataset.info = 'false';
}

function toast(message, duration = 2.1) {
  const node = $('toast');
  if (!node) return;
  node.textContent = message;
  node.classList.add('show');
  toastTime = duration;
}

function addPopup(value, x, y, color = '#faffc2', size = 21) {
  popups.push({ value, x, y, vy: -32, life: 0.95, total: 0.95, color, size });
}

function burst(x, y, count = 12, color = '#d7ff70') {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2, speed = 40 + Math.random() * 125;
    particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      size: 2 + Math.random() * 3, life: 0.35 + Math.random() * 0.4, color });
  }
  if (particles.length > 200) particles.splice(0, particles.length - 200);
}

const waveNotes = [
  'Toca para atacar. Mantén para encadenar golpes.',
  'Escarabajos: dos golpes. El brillo turquesa da perfectos.',
  '¡Ojo con las avispas! Vienen con prisa.',
  'Tantas proteínas os están sentando de lujo.',
  '¡No regaléis la espalda!',
  'Don Zumbón ya os está escuchando…'
];

function handleEvents() {
  const layout = scene();
  for (const event of game.drainEvents()) {
    switch (event.type) {
      case 'wave':
        chapter('OLEADA ' + event.wave + ' / 6', event.name || WAVE_NAMES[event.wave - 1]);
        toast(waveNotes[event.wave - 1], event.wave === 1 ? 3.5 : 2.4);
        if (event.wave > 1) sound('ready');
        break;
      case 'attack':
        triggerTimer(event.side, ATTACK_DURATION);
        slashes.push({ side: event.side, life: 0.30, total: 0.30 });
        sound('swing');
        break;
      case 'kill': {
        const p = enemyPosition(event.enemy, layout);
        fallen.push({enemy:{...event.enemy,hitFlash:0},x:p.x,y:p.y,dx:0,dy:0,vx:(event.enemy.side==='left'?-1:1)*(95+Math.random()*65),vy:-100-Math.random()*60,rotation:0,spin:(Math.random()-.5)*8,life:.60,total:.60});
        if (fallen.length > 18) fallen.shift();
        burst(p.x, p.y, event.enemy.type === 'beetle' ? 16 : 11, event.superAttack ? '#87f5ed' : '#dcff82');
        addPopup('+' + event.points, p.x, p.y - 20, '#e8ffa6', 19);
        if (!event.superAttack) sound('hit');
        if (event.combo > 0 && event.combo % 10 === 0) {
          timers.wink = 0.65;
          toast('RACHA ' + event.combo + ' · ¡Menudos bíceps!', 1.6);
        }
        break;
      }
      case 'armoredHit': {
        const p = enemyPosition(event.enemy, layout);
        addPopup('¡CLONC!', p.x, p.y - 17, '#ffdc9b', 17); sound('armor');
        break;
      }
      case 'miss':
        if (game.elapsed - lastMissTip > 5) {
          toast(game.stage === 'boss' ? 'Espera a que Don Zumbón se ilumine en dorado.' : 'Acércalos un poquito. La espada se ilumina al llegar.', 1.8);
          lastMissTip = game.elapsed;
        }
        break;
      case 'damage':
        triggerTimer('hurt', HURT_DURATION);
        triggerTimer(event.side === 'left' ? 'hurtLeft' : 'hurtRight', HURT_DURATION);
        shake = 7; sound('damage');
        addPopup('¡AY, MI CHARCA!', layout.x, layout.y - layout.size * 0.38, '#ffb1a6', 18);
        break;
      case 'power':
        triggerTimer('power', POWER_DURATION); timers.wink = 0.85;
        rings.push({ x: layout.x, y: layout.y + 25, life: 0.8, total: 0.8, color: '#d9ff6e' });
        toast('¡EVOLUCIÓN! · ' + event.name, 2.4); sound('power');
        break;
      case 'charged':
        toast('SUPERCROAC LISTO · ¡Que tiemble la charca!', 2.0); sound('ready');
        break;
      case 'croak':
        triggerTimer('super', SUPER_DURATION); shake = 5; sound('croak');
        rings.push({ x: layout.x, y: layout.y + 20, life: 1.0, total: 1.0, color: '#8ffff1' });
        addPopup('¡CROOOAC!', layout.x, layout.y - layout.size * 0.32, '#c7ffb0', 31);
        burst(layout.x, layout.y, 30, '#aaffdc');
        break;
      case 'perfect': {
        const x = layout.x + (event.side === 'left' ? -1 : 1) * layout.size * .26;
        triggerTimer('perfect', .25); shake = Math.max(shake, 2.5);
        addPopup('¡PERFECTO!', x, layout.y - layout.size * .32, '#a9fff1', 21);
        burst(x, layout.y, 13, '#83ffeb'); sound('perfect');
        break;
      }
      case 'waspWarning':
        if (game.elapsed - lastWaspTip > 9) { toast('Avispa a ' + (event.side==='left'?'la izquierda':'la derecha') + '. ¡Sin modales!', 1.25); lastWaspTip = game.elapsed; }
        break;
      case 'upgrade':
        clearHolds(); renderUpgrades(event.options);
        $('toast').classList.remove('show'); $('chapter-banner').classList.remove('show');
        toastTime = chapterTime = 0; sound('power');
        break;
      case 'upgradeChosen':
        renderPerks(); triggerTimer('power', POWER_DURATION);
        burst(layout.x, layout.y, 25, '#d7ff70');
        toast('¡' + event.upgrade.name + '!', 1.7); sound('power');
        break;
      case 'shield':
        triggerTimer('shield', .55); sound('shield');
        addPopup('¡ESCUDO!', layout.x, layout.y - layout.size * .3, '#9ff8ed', 22);
        rings.push({x:layout.x,y:layout.y,life:.6,total:.6,color:'#81ffec'});
        break;
      case 'bossStart':
        fallen.length = 0;
        chapter('DUELO FINAL', 'DON ZUMBÓN', 2.1);
        toast('Supercroac cargado y un corazón extra. ¡A por él!', 3.0);
        sound('boss'); shake = 5;
        break;
      case 'bossPhase':
        if (event.phase === 'vulnerable') sound('ready');
        break;
      case 'bossHit': {
        const p = bossScreenPosition(game.boss, layout, clock);
        burst(p.x, p.y, 12, '#ffc978'); addPopup('−' + event.damage, p.x, p.y - 20, '#fff3bb', 26);
        shake = Math.max(shake, event.superAttack ? 6 : 3); sound('armor');
        break;
      }
      case 'bossRage':
        chapter('¡FASE 2!', 'DON ZUMBÓN SE ENFADA', 1.6);
        toast('Ahora ataca más rápido. ¡Atentas al destello!', 2.2);
        sound('boss'); shake = Math.max(shake, 6);
        rings.push({ x: layout.x, y: layout.y, life: .9, total: .9, color: '#ff8f78' });
        break;
      case 'bossBlocked':
        addPopup('¡BLOQUEADO!', layout.x, layout.y - layout.size * .37, '#9bffdf', 22);
        sound('shield');
        break;
      case 'bossDefeated':
        triggerTimer('victory', 2.5); triggerTimer('super', SUPER_DURATION);
        burst(layout.x, layout.y - 30, 95, '#ffd878');
        rings.push({x:layout.x,y:layout.y,life:1.3,total:1.3,color:'#ffebad'});
        addPopup('¡LA CHARCA SE RESPETA!', layout.x, layout.y - layout.size * .45, '#fff2a1', Math.min(28,width*.061));
        break;
      case 'finish':
        clearHolds(); $('toast').classList.remove('show'); $('chapter-banner').classList.remove('show');
        toastTime = chapterTime = 0;
        finishUI(event);
        sound(event.outcome === 'won' ? 'win' : 'damage');
        break;
    }
  }
}

function finishUI(event) {
  const oldBest = best;
  best = Math.max(best, event.score);
  store.set('best', best);
  const recorded = recordRun(event); profile = recorded.profile; updateProfileUI();
  const victory = event.outcome === 'won';
  text('result-title', victory ? '¡La charca es vuestra!' : event.reason==='timeout' ? 'Se acabó el tiempo.' : 'Hoy mandan los bichos.');
  text('result-copy', victory
    ? 'Don Zumbón se retira. Las ranas exigen una estatua.'
    : event.reason==='timeout' ? 'El rey de los bichos resiste. Prueba otra combinación de mejoras.' : 'Una picadura al orgullo. La revancha está a un toque.');
  text('result-rank', 'RANGO ' + event.rank + ' · ' + event.medal + ' · ' + DIFFICULTIES[event.difficulty].name);
  const stars = event.rank==='S'?3:event.rank==='A'?2:event.rank==='B'?1:0;
  $('result-medal').innerHTML = [0,1,2].map(n=>icon('star',n<stars?'':'class="empty"')).join('');
  text('result-score', number.format(event.score));
  text('result-best', number.format(best));
  text('result-kills', event.kills);
  text('result-perfects', event.perfects);
  text('result-combo', event.combo);
  text('result-accuracy', Math.round(event.accuracy * 100) + '%');
  $('result-new-record').hidden = event.score <= oldBest;
  $('result-awards').replaceChildren();
  for (const medal of recorded.fresh) {
    const award = document.createElement('div'); award.className = 'award-unlocked'; award.innerHTML = icon(medal.icon);
    const label = document.createElement('span'); label.textContent = 'Nueva medalla: ' + medal.name;
    award.append(label); $('result-awards').append(award);
  }
  const panel = $('result-screen');
  if (panel) { panel.dataset.result = event.outcome; panel.dataset.record = String(event.score > oldBest); }
}

function syncUI() {
  if (previousState !== game.state) {
    document.body.dataset.state = game.state;
    if (game.state !== 'playing') clearHolds();
    for (const [id, visible] of [
      ['menu-screen', game.state === 'menu'], ['pause-screen', game.state === 'paused'],
      ['result-screen', game.state === 'won' || game.state === 'lost'],
      ['upgrade-screen', game.state === 'upgrade'],
      ['hud', ['playing','paused','upgrade'].includes(game.state)], ['controls', game.state === 'playing' || game.state === 'paused']
    ]) if ($(id)) $(id).hidden = !visible;
    if (game.state === 'upgrade') $('upgrade-options').querySelector('button')?.focus();
    previousState = game.state;
  }
  document.body.dataset.stage = game.stage;
  text('score-value', number.format(game.score));
  text('best-value', number.format(best));
  const seconds = Math.ceil(game.time);
  text('time-value', Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'));
  text('time-label', game.stage === 'boss' ? 'DUELO' : 'AL JEFE');
  text('wave-value', game.stage === 'boss' ? 'FINAL' : game.wave + ' / 6');
  text('wave-label', game.stage === 'boss' ? 'DUELO' : 'OLEADA');
  text('combo-value', game.combo);
  text('multiplier-value', '×' + game.multiplier);
  $('combo-value').parentElement.dataset.hot = String(game.combo >= 15);
  text('power-value', POWER_NAMES[game.powerLevel - 1]);
  text('energy-value', Math.round(game.energy) + '%');
  text('shield-value', game.shield);
  $('shield-badge').hidden = game.shield <= 0;
  $('shield-badge').setAttribute('aria-label', game.shield + ' escudos');
  for (const mark of $('wave-track').querySelectorAll('[data-wave]')) {
    const n = Number(mark.dataset.wave);
    mark.dataset.done = String(game.stage === 'boss' || n < game.wave);
    mark.dataset.current = String(game.stage === 'waves' && n === game.wave);
    if (n === game.wave) mark.style.setProperty('--progress', (game.elapsed % WAVE_SECONDS) / WAVE_SECONDS * 100 + '%');
  }
  $('wave-track').setAttribute('aria-label', game.stage === 'boss' ? 'Seis oleadas superadas. Duelo final.' : 'Oleada ' + game.wave + ' de seis.');
  renderPerks();
  if ($('energy-fill')) $('energy-fill').style.width = game.energy + '%';
  if ($('croak-button')) {
    $('croak-button').dataset.ready = String(game.energy >= 100);
    $('croak-button').setAttribute('aria-disabled', String(game.energy < 100));
    $('croak-button').setAttribute('aria-label', game.energy >= 100 ? 'Lanzar supercroac' : 'Supercroac cargando: ' + Math.round(game.energy) + ' por ciento');
  }
  for (const side of ['left', 'right']) {
    const button = $('attack-' + side);
    if (button) {
      button.dataset.ready = String(game.readyOn(side));
      button.dataset.perfect = String(game.enemies.some(e=>e.side===side && e.progress>=.82 && e.progress<=.96));
      button.classList.toggle('is-pressed', timers[side] > 0.10);
    }
  }
  if (game.lives !== previousLives && $('hearts')) {
    $('hearts').innerHTML = Array.from({ length: game.maxLives }, (_, i) =>
      '<span class="heart ' + (i < game.lives ? 'is-full' : 'is-empty') + '" aria-hidden="true">♥</span>').join('');
    $('hearts').setAttribute('aria-label', game.lives + (game.lives === 1 ? ' vida' : ' vidas'));
    previousLives = game.lives;
  }
  const bossVisible = Boolean(game.boss && ['playing','paused'].includes(game.state));
  $('boss-hud').hidden = !bossVisible;
  if (bossVisible) {
    const boss = game.boss;
    $('boss-hud').dataset.phase = boss.phase;
    $('boss-hud').dataset.blocked = String(boss.blocked);
    $('boss-hud').dataset.enraged = String(Boolean(boss.enraged));
    text('boss-health-text', boss.hp + ' / ' + boss.maxHp);
    $('boss-health-fill').style.width = boss.hp / boss.maxHp * 100 + '%';
    const side = boss.side === 'left' ? 'IZQUIERDA' : 'DERECHA';
    text('boss-instruction', boss.blocked ? '¡BLOQUEADO! Prepara la siguiente defensa.'
      : boss.phase === 'vulnerable' ? side + ' · ¡Dos golpes! ' + boss.phaseHits + '/2'
      : boss.phase === 'recover' ? 'Está recuperando el aliento…'
      : side + ' · Espera al destello dorado.');
  }
  text('control-hint', game.energy>=100 ? '¡Supercroac listo! Toca el botón central.' : 'Brillo turquesa = perfecto · Mantén para encadenar');
}

function start() {
  closeInfo(); clearHolds();
  ensureAudio();
  particles.length = popups.length = slashes.length = rings.length = fallen.length = 0;
  for (const key of Object.keys(timers)) timers[key] = 0;
  freshTimers.clear();
  shake = 0; lastMissTip = lastWaspTip = -10; musicStep = 0; nextMusic = 0;
  lastPerks = '\u0000';
  game.start(); sound('ready'); handleEvents(); syncUI();
}

function swing(side) {
  if (game.state !== 'playing') return;
  ensureAudio(); game.attack(side); handleEvents(); syncUI();
}

function superCroak() {
  if (game.state !== 'playing') return;
  ensureAudio();
  if (!game.croak()) toast('Carga el supercroac acertando espadazos.', 1.4);
  handleEvents(); syncUI();
}

function pause() {
  clearHolds();
  if (game.state === 'playing') game.pause();
  else if (game.state === 'paused') { ensureAudio(); game.resume(); }
  syncUI();
}

function goMenu() {
  closeInfo(); clearHolds(); game.menu();
  particles.length = popups.length = slashes.length = rings.length = fallen.length = 0;
  for (const key of Object.keys(timers)) timers[key] = 0;
  freshTimers.clear(); shake = 0; toastTime = chapterTime = 0;
  $('toast').classList.remove('show'); $('chapter-banner').classList.remove('show'); syncUI();
}

function click(id, fn) { $(id)?.addEventListener('click', fn); }
click('start-button', start);
click('restart-button', start);
click('resume-button', () => { clearHolds(); ensureAudio(); game.resume(); syncUI(); });
click('menu-button', goMenu);
click('pause-menu-button', goMenu);
click('help-button', () => showInfo('help-screen'));
click('medals-button', () => { updateProfileUI(); showInfo('medals-screen'); });
click('help-play-button', start);
document.querySelectorAll('[data-difficulty]').forEach(button => button.addEventListener('click', () => chooseDifficulty(button.dataset.difficulty)));
$('menu-screen').querySelector('.difficulty-picker')?.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault(); event.stopPropagation();
  const ids = Object.keys(DIFFICULTIES), index = ids.indexOf(game.difficulty);
  const next = ids[(index + (event.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length];
  chooseDifficulty(next); document.querySelector('[data-difficulty="' + next + '"]')?.focus();
});
document.querySelectorAll('[data-close-info]').forEach(button=>button.addEventListener('click',closeInfo));
click('pause-button', pause);
click('sound-button', () => { soundOn = !soundOn; store.set('sound', soundOn); setSoundUI(); if (soundOn) { ensureAudio(); sound('ready'); } });
for (const side of ['left', 'right']) {
  const button = $('attack-' + side);
  button.addEventListener('pointerdown', event => {
    if (game.state !== 'playing') return;
    event.preventDefault(); pointerHolds.set(event.pointerId, side); repeatTimers[side] = .28;
    button.setPointerCapture?.(event.pointerId); swing(side);
  }, {passive:false});
  button.addEventListener('lostpointercapture',event=>pointerHolds.delete(event.pointerId));
  button.addEventListener('click',event=>{ if(event.detail===0) swing(side); });
}
$('croak-button')?.addEventListener('pointerdown', event => { event.preventDefault(); superCroak(); }, { passive: false });
$('croak-button').addEventListener('click',event=>{ if(event.detail===0) superCroak(); });
canvas.addEventListener('pointerdown', event => {
  if (game.state !== 'playing') return;
  event.preventDefault();
  const bounds = canvas.getBoundingClientRect();
  const side = event.clientX - bounds.left < width / 2 ? 'left' : 'right';
  pointerHolds.set(event.pointerId,side); repeatTimers[side]=.28; canvas.setPointerCapture?.(event.pointerId); swing(side);
}, { passive: false });
canvas.addEventListener('lostpointercapture',event=>pointerHolds.delete(event.pointerId));
document.addEventListener('pointerup',event=>pointerHolds.delete(event.pointerId));
document.addEventListener('pointercancel',event=>pointerHolds.delete(event.pointerId));
canvas.addEventListener('contextmenu',event=>event.preventDefault());
function runHeldAttacks(dt) {
  if (game.state !== 'playing') return;
  for (const side of ['left','right']) {
    repeatTimers[side] -= dt;
    if (held(side) && repeatTimers[side] <= 0 && game.readyOn(side)) {
      repeatTimers[side] = .28; swing(side);
    }
  }
}
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const code = event.code;
  if (infoOpen) { if(code==='Escape') {event.preventDefault();closeInfo();} return; }
  if (game.state==='upgrade') {
    if (['Digit1','Digit2','Digit3','Numpad1','Numpad2','Numpad3'].includes(code)) {
      const option=game.upgradeOptions[Number(code.slice(-1))-1];
      if(option){event.preventDefault();chooseUpgrade(option.id);}
    }
    return;
  }
  if (['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD', 'Space', 'KeyC', 'Escape', 'KeyP'].includes(code)) {
    if (event.target instanceof HTMLButtonElement &&
        (game.state === 'menu' || (code === 'Space' && game.state !== 'playing'))) return;
    event.preventDefault();
    if (code === 'Escape' || code === 'KeyP') { if (!event.repeat) pause(); }
    else if (code === 'Space' || code === 'KeyC') { if (!event.repeat) superCroak(); }
    else {
      const side = code === 'ArrowLeft' || code === 'KeyA' ? 'left' : 'right';
      if (!event.repeat && game.state==='playing') { keyHolds.add(code); repeatTimers[side]=.28; swing(side); }
    }
  } else if (code === 'Enter' && (game.state === 'menu' || game.state === 'won' || game.state === 'lost')) {
    if(event.target instanceof HTMLButtonElement) return;
    event.preventDefault(); start();
  }
});
document.addEventListener('keyup',event=>{
  if (['ArrowLeft','KeyA','ArrowRight','KeyD'].includes(event.code)) keyHolds.delete(event.code);
});
window.addEventListener('blur',()=>{clearHolds();if(game.state==='playing'){game.pause();syncUI();}});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { clearHolds();if(game.state === 'playing') { game.pause(); syncUI(); } }
  lastFrame = 0;
});

function ellipse(x, y, rx, ry, fill) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
}

function cover(image) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  ctx.drawImage(image, (width - image.naturalWidth * scale) / 2, (height - image.naturalHeight * scale) / 2,
    image.naturalWidth * scale, image.naturalHeight * scale);
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, width * 0.3, height);
  gradient.addColorStop(0, '#071c26'); gradient.addColorStop(0.55, '#164840'); gradient.addColorStop(1, '#071f27');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height);
  if (sprites.pond) { ctx.save(); ctx.globalAlpha = 0.95; cover(sprites.pond); ctx.restore(); }
  if (game.stage === 'boss') {
    ctx.fillStyle = game.boss?.enraged ? 'rgba(92,14,36,' + (.22 + Math.sin(clock * 3) * .04) + ')' : 'rgba(63,12,74,.19)';
    ctx.fillRect(0,0,width,height);
  } else if (game.wave >= 4 && game.state !== 'menu') {
    ctx.fillStyle = 'rgba(14,32,63,.12)'; ctx.fillRect(0,0,width,height);
    ctx.strokeStyle = 'rgba(166,230,224,.13)'; ctx.lineWidth = 1;
    for (let i=0;i<24;i++) { const x=(i*127.3+clock*38)%width,y=(i*73+clock*210)%height; ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-3,y+13);ctx.stroke(); }
  }
  const shade = ctx.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, 'rgba(0,12,22,.58)'); shade.addColorStop(0.35, 'rgba(0,16,24,.04)');
  shade.addColorStop(0.62, 'rgba(0,17,25,.03)'); shade.addColorStop(1, 'rgba(0,11,21,.66)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, width, height);
  // Quiet, deterministic fireflies and pond rings keep the scene alive.
  for (let i = 0; i < 19; i++) {
    const x = ((i * 197.41 + 28) % Math.max(width, 1)) + Math.sin(clock * 0.45 + i) * 9;
    const y = height * (0.18 + ((i * 0.117) % 0.60)) + Math.cos(clock * 0.36 + i * 2) * 7;
    const alpha = 0.24 + 0.22 * Math.sin(clock * 1.8 + i * 1.4);
    ctx.save(); ctx.globalAlpha = alpha; ctx.shadowColor = '#e5ff83'; ctx.shadowBlur = 10;
    ellipse(x, y, 1.8, 1.8, '#ebff9b'); ctx.restore();
  }
  for (let i = 0; i < 5; i++) {
    const phase = (clock * 0.14 + i * 0.24) % 1;
    const x = width * (0.12 + ((i * 0.23) % 0.78)), y = height * (0.48 + ((i * 0.13) % 0.30));
    ctx.beginPath(); ctx.ellipse(x, y, 12 + phase * 38, 4 + phase * 12, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(165,240,205,' + ((1 - phase) * 0.08) + ')'; ctx.lineWidth = 1; ctx.stroke();
  }
}

function drawEnemy(enemy, layout) {
  drawCombatEnemy(ctx, enemy, layout, { clock, reach: game.reach, atlas: sprites.enemies });
}

function drawFrogs(layout) {
  const menu = game.state === 'menu';
  ctx.save();
  ctx.globalAlpha = game.invulnerability > 0 && Math.sin(game.elapsed * 36) > 0 ? 0.62 : 1;
  if (timers.power > 0 || game.powerLevel > 1 && !menu) {
    const glow = ctx.createRadialGradient(layout.x, layout.y, 5, layout.x, layout.y, layout.size * 0.48);
    glow.addColorStop(0, 'rgba(213,255,95,.12)'); glow.addColorStop(1, 'rgba(213,255,95,0)');
    ctx.fillStyle = glow; ctx.fillRect(layout.x - layout.size / 2, layout.y - layout.size / 2, layout.size, layout.size);
  }
  drawFrogTeam(ctx, layout, {
    clock, state: game.state, powerLevel: game.powerLevel,
    attackLeft: timers.left, attackRight: timers.right,
    hurtLeft: timers.hurtLeft, hurtRight: timers.hurtRight,
    super: timers.super, power: timers.power, wink: timers.wink
  }, sprites.actions, sprites.guard);
  ctx.restore();
}

function drawEffects(layout) {
  if (timers.perfect > 0) {
    const glow = ctx.createRadialGradient(layout.x,layout.y,0,layout.x,layout.y,layout.size*.8);
    glow.addColorStop(0,'rgba(124,255,225,'+(timers.perfect*.28)+')');glow.addColorStop(1,'rgba(124,255,225,0)');
    ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
  }
  for (const ring of rings) {
    const p = 1 - ring.life / ring.total, radius = layout.size * 0.18 + p * Math.max(width, height) * 0.76;
    ctx.save(); ctx.globalAlpha = (1 - p) * 0.8; ctx.strokeStyle = ring.color;
    ctx.lineWidth = 8 * (1 - p) + 1; ctx.shadowColor = ring.color; ctx.shadowBlur = 15;
    ctx.beginPath(); ctx.ellipse(ring.x, ring.y, radius, radius * 0.6, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  for (const slash of slashes) {
    const p = 1 - slash.life / slash.total;
    const sign = slash.side === 'left' ? -1 : 1;
    const x = layout.x + sign * layout.size * 0.24, y = layout.y - layout.size * 0.05;
    const radius = layout.size * 0.43 + p * 12;
    const base = slash.side === 'left' ? Math.PI : 0;
    ctx.save(); ctx.globalAlpha = Math.sin(p * Math.PI) * 0.95;
    ctx.strokeStyle = '#eaffb5'; ctx.lineWidth = 8 * (1 - p) + 2; ctx.lineCap = 'round';
    ctx.shadowColor = '#dfff81'; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(x, y, radius, base - 0.86, base + 0.86); ctx.stroke();
    ctx.strokeStyle = '#fff4bd'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, radius - 14, base - 0.72, base + 0.72); ctx.stroke(); ctx.restore();
  }
  for (const p of particles) {
    ctx.save(); ctx.globalAlpha = Math.min(1, p.life * 2.4);
    if(timers.victory>0){ctx.translate(p.x,p.y);ctx.rotate(clock*4+p.vx);ctx.fillStyle=p.color;ctx.fillRect(-p.size,-p.size*.5,p.size*2,p.size);}
    else ellipse(p.x, p.y, p.size, p.size, p.color);
    ctx.restore();
  }
  for (const popup of popups) {
    ctx.save(); ctx.globalAlpha = Math.min(1, popup.life * 2.6);
    ctx.font = '900 ' + popup.size + 'px ui-rounded, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#173b30'; ctx.lineWidth = 5;
    ctx.strokeText(popup.value, popup.x, popup.y); ctx.fillStyle = popup.color; ctx.fillText(popup.value, popup.x, popup.y); ctx.restore();
  }
}

function drawFallen(layout) {
  for (const f of fallen) {
    const p = enemyPosition(f.enemy,layout);
    ctx.save(); ctx.globalAlpha=clamp(f.life/f.total,0,1);
    ctx.translate(f.x+f.dx,f.y+f.dy);ctx.rotate(f.rotation);ctx.translate(-p.x,-p.y);
    drawEnemy(f.enemy,layout);ctx.restore();
  }
}

function ageEffects(dt) {
  for (const key of Object.keys(timers)) {
    if (!freshTimers.has(key)) timers[key] = Math.max(0, timers[key] - dt);
  }
  shake = Math.max(0, shake - dt * 30);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = popups.length - 1; i >= 0; i--) {
    popups[i].life -= dt; popups[i].y += popups[i].vy * dt;
    if (popups[i].life <= 0) popups.splice(i, 1);
  }
  for (const list of [slashes, rings]) for (let i = list.length - 1; i >= 0; i--) {
    list[i].life -= dt; if (list[i].life <= 0) list.splice(i, 1);
  }
  if (toastTime > 0) { toastTime -= dt; if (toastTime <= 0) $('toast')?.classList.remove('show'); }
  if (chapterTime > 0) { chapterTime -= dt; if(chapterTime<=0) $('chapter-banner').classList.remove('show'); }
  for(let i=fallen.length-1;i>=0;i--){const f=fallen[i];f.life-=dt;f.dx+=f.vx*dt;f.dy+=f.vy*dt;f.vy+=380*dt;f.rotation+=f.spin*dt;if(f.life<=0)fallen.splice(i,1);}
}

function frame(timestamp) {
  const dt = lastFrame ? Math.min(0.25, Math.max(0, (timestamp - lastFrame) / 1000)) : 0;
  lastFrame = timestamp;
  if (!['paused','upgrade'].includes(game.state) && !infoOpen) { clock += dt; ageEffects(dt); }
  game.update(dt); handleEvents();
  runHeldAttacks(dt); musicTick();
  syncUI();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBackground();
  const layout = scene();
  ctx.save();
  if (reducedMotion?.matches) shake = 0;
  if (shake > 0) ctx.translate(Math.sin(clock * 73) * shake, Math.cos(clock * 67) * shake * 0.55);
  drawArenaAccents(ctx,layout,{clock,phase:game.state==='menu'?'menu':game.stage,wave:game.wave,combo:game.combo,energy:game.energy,shield:game.shield,reach:game.reach,boss:game.boss});
  if (game.state !== 'menu') {
    drawFallen(layout);
    if(game.boss) drawBoss(ctx,game.boss,layout,{clock,atlas:sprites.enemies});
    for (const enemy of game.enemies) drawEnemy(enemy, layout);
  }
  drawFrogs(layout); drawEffects(layout);
  ctx.restore();
  freshTimers.clear();
  requestAnimationFrame(frame);
}

Object.defineProperty(window, 'charca', {
  configurable: false,
  get: () => Object.freeze({ ...game.snapshot(), best, soundOn, assetsLoaded: Object.keys(sprites) })
});
setSoundUI(); setDifficultyUI(); updateProfileUI(); syncUI(); requestAnimationFrame(frame);

// Offline play once the page has loaded over HTTPS (or localhost). Never on file://.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
