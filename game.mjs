import { drawEclipse, eclipseGeometry, eclipseShot } from './eclipse-scene.mjs?v=duelo-11';
import { BossDirector } from './boss-fx.mjs?v=duelo-11';
import { DuelDirector } from './duel-fx.mjs?v=duelo-11';
import { drawVictoryCard } from './victory-card.mjs?v=duelo-11';
import { GameModel, DIFFICULTIES, POWER_NAMES, WAVE_SECONDS, ROUND_SECONDS, UPGRADES } from './core.mjs?v=duelo-2';
import { drawFrogTeam, drawWaveBladeTrail, waveSword, frogSword, computeFrogPose, ATTACK_DURATION, HURT_DURATION, SUPER_DURATION, POWER_DURATION, CHEER_DURATION } from './frog-animation.mjs?v=vivo-1';
import { enemyScreenPosition, drawCombatEnemy, bossScreenPosition, drawBoss, drawArenaAccents } from './combat-visuals.mjs?v=duelo-3';
import { icon, PERK_ICONS, MEDALS, readProfile, recordRun } from './profile.mjs';
import { Effects, drawGlow } from './fx.mjs?v=blade-1';
import { Ambient } from './ambient.mjs?v=vivo-2';
import { DIVE, menuMoon, drawMenuSky, gleamProgress, drawSwordGleam, diveZoom, drawDiveWater, drawDiveVeil } from './menu-scene.mjs?v=vivo-2';
import { Music, TrackMusic } from './music.mjs?v=banda-1';
import { trackFor } from './soundtrack.mjs';
import { FILM_FILES, FILMS, filmFrame, drawFilm } from './film.mjs?v=cine-1';
import { PhoneAudio, prefersPhoneMedia, setPlaybackSession } from './phone-audio.mjs?v=banda-1';

import { STRIKE_CONTACT, STRIKE_DURATION } from './sword-timing.mjs';
import { makePondStage, bladeContact } from './pond-depth.mjs';
import { drawPondActors } from './pond-painter.mjs?v=vivo-1';

const $ = id => document.getElementById(id);
const canvas = $('game-canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const savedDifficulty = (() => { try { return localStorage.getItem('charca:difficulty'); } catch { return null; } })();
const game = new GameModel({ difficulty: Object.hasOwn(DIFFICULTIES, savedDifficulty || "") ? savedDifficulty : 'normal', timedWaves: true, finale: true, diveMoves: true, weightedDuel:true });
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const number = new Intl.NumberFormat('es-ES');
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const lerp = (a, b, t) => a + (b - a) * t;
const store = {
  get(key, fallback) { try { return localStorage.getItem('charca:' + key) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem('charca:' + key, String(value)); } catch {} }
};
const previewFinale = new URLSearchParams(location.search).get('prueba') === 'final';
let best = Math.max(0, Number(store.get('best', 0)) || 0);
let profile = readProfile();
best = Math.max(best, profile.best);
let soundOn = store.get('sound', 'true') !== 'false';
let audio = null;
let webAudioState = 'idle', webAudioAttempt = 0, webResumePending = false;
const usePhoneMedia = prefersPhoneMedia();
const phoneAudio = usePhoneMedia ? new PhoneAudio(undefined, setSoundUI) : null;
let noiseBuffer = null, thunderBuffer = null;
let width = 1, height = 1, dpr = 1;
let clock = 0, lastFrame = 0, previousState = '', previousLives = -1;
let toastTime = 0, lastMissTip = -10;
let chapterTime = 0, lastWaspTip = -10, lastPerks = '', infoOpen = null;
const music = new Music();
// Banda sonora grabada (la misma del iPhone); `music` queda de respaldo si el navegador no lee los .m4a.
const tracks = new TrackMusic();
// El menú solo pone música después del primer toque (antes, el navegador no deja sonar nada).
let audioTouched = false;
let arenaNoteUntil = 0;
let shake = 0, shownScore = 0, shownWave = 0, introLanded = false, iris = 0, lastCombo = 0;
const IRIS_TIME = 0.7;
// Zambullida al pulsar JUGAR desde el menú: segundos desde el toque (-1 = ninguna).
let diveT = -1;
const timers = { hurt: 0, hurtLeft: 0, hurtRight: 0, super: 0, power: 0, wink: 0, cheer: 0, left: 0, right: 0, perfect: 0, victory: 0, shield: 0, glow: 0 };
const freshTimers = new Set();
function triggerTimer(name, duration) { timers[name] = duration; freshTimers.add(name); }
const fx = new Effects(), ambient = new Ambient();
// Dirección del combate final: recibe una copia de cada evento del juego.
const director = new BossDirector();
// Primer duelo: misma idea que el Eclipse (solo presentación), con la pose del escarabajo real.
const duel = new DuelDirector();
const drainGameEvents = game.drainEvents.bind(game);
game.drainEvents = () => duel.observe(director.observe(drainGameEvents()));
const fallen = [];
let hitStop = 0;
const pointerHolds = new Map(), keyHolds = new Set();
const repeatTimers = { left: 0, right: 0 };
function clearHolds() { pointerHolds.clear(); keyHolds.clear(); repeatTimers.left = repeatTimers.right = 0; }
function held(side) {
  const keys = side === 'left' ? ['KeyA', 'ArrowLeft'] : ['KeyD', 'ArrowRight'];
  return keys.some(code => keyHolds.has(code)) || [...pointerHolds.values()].includes(side);
}
const sprites = {};
let currentFinaleLine='';
const SPRITE_FILES = { guard: 'frogs-guard.png', actions: 'frog-actions-v2.png', pond: 'pond.webp', enemies: 'enemies-v3.png', royal:'royal-beetle.webp', eclipseBoss:'eclipse-beetle.webp', solar:'solar.webp', lunar:'lunar.webp', crown:'eclipse-crown.webp', divingBoss:'diving-beetle.webp', solarSet:'solar-poses-up.webp?v=poses-6', lunarSet:'lunar-poses-up.webp?v=poses-6', fallen:'frog-fallen.webp', kneel:'frog-kneel.webp', ascend:'frog-ascend.webp',
  menuMoon:'menu-moon.webp?v=amb-1', cosmosSun:'cosmos-sun.webp?v=amb-1', cosmosMoon:'cosmos-moon.webp?v=amb-1', frontLeft:'front-left.webp?v=amb-1', frontRight:'front-right.webp?v=amb-1',
  lotusClosed:'lotus-closed.webp?v=amb-1', lotusHalf:'lotus-half.webp?v=amb-1', lotusOpen:'lotus-open.webp?v=amb-1',
  eclipseHurt:'eclipse-hurt.webp?v=zumbon-1', eclipseDefeated:'eclipse-defeated.webp?v=zumbon-1', eclipseRebirth:'eclipse-rebirth.webp?v=zumbon-1' };
const LOADING_LINES = ['Afilando espadas…', 'Llenando la charca…', 'Despertando a las ranas…', 'Molestando a Don Zumbón…'];
let spritesDone = 0;
function spriteSettled() {
  spritesDone++;
  const total = Object.keys(SPRITE_FILES).length;
  const fill = $('loading-fill');
  if (fill) fill.style.width = Math.round(spritesDone / total * 100) + '%';
  text('loading-text', spritesDone >= total ? '¡A la charca!' : LOADING_LINES[spritesDone % LOADING_LINES.length]);
  if (spritesDone >= total) finishLoading();
}
function finishLoading() {
  const screen = $('loading-screen');
  if (!screen || screen.dataset.done) return;
  screen.dataset.done = 'true';
  setTimeout(() => { screen.hidden = true; }, 600);
  loadFilmImages();
}
/** Viñetas del prólogo y el epílogo: se piden al terminar la carga, sin hacer esperar a nadie. */
const filmImages = {};
let filmLoading = false;
function loadFilmImages() {
  if (filmLoading) return;
  filmLoading = true;
  for (const [key, file] of Object.entries(FILM_FILES)) {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => { const ready = () => { filmImages[key] = image; }; image.decode ? image.decode().then(ready, ready) : ready(); };
    image.src = new URL('./assets/' + file, import.meta.url).href;
  }
}
for (const [key, file] of Object.entries(SPRITE_FILES)) {
  const image = new Image();
  image.decoding = 'async';
  image.onload = () => {
    const ready = () => { sprites[key] = image; spriteSettled(); };
    image.decode ? image.decode().then(ready, ready) : ready();
  };
  image.onerror = spriteSettled; // Sin imagen, el juego usa sus dibujos de respaldo.
  image.src = new URL('./assets/' + file, import.meta.url).href;
}
setTimeout(finishLoading, 10000);

function resize() {
  const bounds = canvas.getBoundingClientRect();
  width = Math.max(1, bounds.width || innerWidth);
  height = Math.max(1, bounds.height || innerHeight);
  dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  measureBossHud(); measureEclipseHud();
}
/** Hueco libre para el duelo final: entre el marcador (o el panel del jefe) y los botones (o el panel). */
let eclipseHudBox = null;
function measureEclipseHud() {
  const hud = $('eclipse-hud'), controls = $('controls');
  const box = hud && !hud.hidden ? hud.getBoundingClientRect() : null;
  // Al terminar el combate el panel se oculta: se conserva la medida para que la cámara no salte.
  if (box && box.height) {
    // En vertical el panel va abajo, sobre los botones; el cielo empieza bajo el marcador de arriba.
    const below = box.top > height * 0.5;
    eclipseHudBox = { top: box.top, bottom: box.bottom, below, sky: below ? $('hud')?.getBoundingClientRect().bottom || 0 : box.bottom };
  }
  const pad = controls?.getBoundingClientRect();
  if (pad && pad.height) director.controlsTop = pad.top;
  if (!eclipseHudBox) return;
  director.hudBottom = eclipseHudBox.sky;
  if (eclipseHudBox.below) director.controlsTop = Math.min(director.controlsTop || eclipseHudBox.top, eclipseHudBox.top);
}
/** Dónde tapa el panel del jefe, para que los números no queden debajo. */
function measureBossHud() {
  const hud = $('boss-hud');
  const box = hud && !hud.hidden ? hud.getBoundingClientRect() : null;
  fx.ceiling = box && box.height ? { left: box.left, right: box.right, bottom: box.bottom } : null;
}
$('boss-hud')?.addEventListener('animationend', measureBossHud);
window.addEventListener('resize', resize, { passive: true });
window.visualViewport?.addEventListener('resize', resize, { passive: true });
resize();

function scene(asMenu = false) {
  const short = height < 500;
  const top = short ? 78 : 130;
  const bottom = height - (short ? 100 : 168);
  const arena = Math.max(110, bottom - top);
  const menu = asMenu || game.state === 'menu';
  const layout = {
    width, height,
    x: width / 2,
    y: menu ? height * 0.50 : top + arena * 0.54,
    size: menu ? Math.min(width * 0.90, height * 0.52, 580) : Math.min(width * 0.64, arena * 0.72, 420),
    top, bottom, arena,
    bossTop: short ? 96 : height < 780 ? 196 : 264
  };
  if (!menu && sprites.pond && ambient.width===width && ambient.height===height) {
    const pad=ambient.pad();
    if(game.eclipse)layout.eclipsePad=pad;
    const stage=makePondStage(layout,pad);
    if(stage){layout.frogAnchors=stage.frogAnchors;if(game.stage==='waves')layout.pondStage=stage;}
  }
  if (!menu && (game.stage==='waves'||game.stage==='boss'||game.eclipseShell)) {
    const activity={powerLevel:game.powerLevel};
    const blades={left:waveSword('left',layout,STRIKE_CONTACT,activity),right:waveSword('right',layout,STRIKE_CONTACT,activity)};
    if(game.stage==='waves') {layout.waveBlade=blades;layout.bladeReach=game.reach;}
    else layout.royalBlade=blades;
  }
  return layout;
}

function enemyPosition(enemy, layout = scene()) {
  return enemyScreenPosition(enemy, layout, clock);
}

function impactPosition(enemy,layout,p=enemyPosition(enemy,layout)) {
  return layout.pondStage ? bladeContact(layout.waveBlade?.[enemy.side],p) : p;
}

function text(id, value) {
  const node = $(id);
  if (node && node.textContent !== String(value)) node.textContent = String(value);
}

/** Pequeño «salto» de un elemento del HUD (desactivado con «Reducir movimiento»). */
function bump(id, strength = 1, color) {
  const node = typeof id === 'string' ? $(id) : id;
  if (!node?.animate || reducedMotion?.matches) return;
  const from = { transform: `scale(${1 + 0.22 * strength})` };
  if (color) from.color = color;
  node.animate([from, { transform: 'scale(1)' }], { duration: 260 + strength * 60, easing: 'cubic-bezier(.2,.9,.3,1.25)' });
}

function soundState() {
  return !soundOn ? 'muted' : phoneAudio?.state ?? webAudioState;
}
function setSoundUI() {
  const button = $('sound-button');
  if (!button) return;
  const state=soundState();
  const label=state==='ready' ? 'Silenciar sonido' : state==='blocked' ? 'Reactivar sonido' : 'Activar y probar el sonido';
  button.dataset.audio=state;
  button.dataset.muted=String(!soundOn);
  button.setAttribute('aria-pressed',String(soundOn));
  button.setAttribute('aria-label',label);
  button.title=label;
}

/** Qué suena ahora (soundtrack.mjs convierte esto en una pista). */
function musicMode() {
  if (!soundOn || document.hidden) return null;
  if (film) return film.id;
  if (game.state === 'menu') return audioTouched ? 'menu' : null;
  // Al ganar: fanfarria, luego el epílogo, y su último acorde sigue sonando bajo la tarjeta de puntos.
  if (game.state === 'won') return document.body.dataset.afterFilm ? (epilogueDone ? 'epilogue' : null) : 'won';
  if (game.state === 'lost') return 'lost';
  if (game.state !== 'playing') return null;
  if (game.eclipse) return game.eclipse.phase === 'story' ? 'story' : 'eclipse';
  return game.stage==='boss' ? (game.boss?.phase==='intro'?'intro':'boss') : 'waves';
}
function musicOptions() {
  return { wave:game.wave,enraged:Boolean(game.eclipse || game.boss?.enraged) };
}
function setWebSound(state) {
  if(webAudioState!==state){webAudioState=state;setSoundUI();}
}

/** Call inside the actual click/key handler, not from a timer. */
function ensureAudio({ test = false, retry = false } = {}) {
  if (!soundOn) return;
  audioTouched = true;
  if (phoneAudio) {
    if(retry) {
      setPlaybackSession();
      phoneAudio.activate();
      phoneAudio.sync(musicMode(),musicOptions(),true);
    }
    if(test)phoneAudio.cue('ready',{test:true});
    return;
  }
  setPlaybackSession();
  try {
    if (!audio || audio.state === 'closed') {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) {setWebSound('blocked');return;}
      audio = new Audio();
      noiseBuffer = audio.createBuffer(1,Math.ceil(audio.sampleRate*.14),audio.sampleRate);
      thunderBuffer = null;
      const data=noiseBuffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      music.attach(audio,noiseBuffer);
      tracks.attach(audio);
      const current=audio;
      audio.addEventListener?.('statechange',()=>{
        if(audio!==current)return;
        setWebSound(current.state==='running'?'ready':current.state==='closed'?'blocked':'idle');
      });
    }
    if(audio.state==='running') {
      setWebSound('ready');
      if(test)sound('ready');
      return;
    }
    if(webResumePending && !retry)return;
    const current=audio,seq=++webAudioAttempt;
    webResumePending=true;
    setWebSound('starting');
    // Safari can report "interrupted" rather than "suspended".
    const resume=current.resume();
    const timer=setTimeout(()=>{
      if(seq===webAudioAttempt&&webResumePending){
        webResumePending=false;setWebSound('blocked');
      }
    },1600);
    Promise.resolve(resume).then(()=>{
      clearTimeout(timer);
      if(seq!==webAudioAttempt||current!==audio)return;
      webResumePending=false;
      setWebSound(current.state==='running'?'ready':'blocked');
      if(test&&soundOn&&current.state==='running')sound('ready');
    },()=>{
      clearTimeout(timer);
      if(seq===webAudioAttempt){webResumePending=false;setWebSound('blocked');}
    });
  } catch {
    webResumePending=false;
    setWebSound('blocked');
  }
}

function tone(frequency, endFrequency, duration, volume = 0.05, type = 'triangle', delay = 0) {
  if (!audio || !soundOn || audio.state !== 'running') return;
  const start = audio.currentTime + delay;
  const oscillator = audio.createOscillator(), gain = audio.createGain();
  gain.gain.value = 0;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain); gain.connect(audio.destination);
  oscillator.start(start); oscillator.stop(start + duration + 0.02);
}

function impactAudio(kind) {
  if(phoneAudio){if(soundOn)phoneAudio.cue(kind);return;}
  if (!audio || !soundOn || audio.state !== 'running') return;
  const source = audio.createBufferSource(), gain = audio.createGain(), filter = audio.createBiquadFilter();
  const metal = kind === 'plate', start = audio.currentTime;
  source.buffer = noiseBuffer;
  filter.type = metal ? 'bandpass' : 'lowpass';
  filter.frequency.value = metal ? 2040 : 760;
  filter.Q.value = metal ? 1.55 : .8;
  gain.gain.setValueAtTime(metal ? .115 : .16, start);
  gain.gain.exponentialRampToValueAtTime(.0001, start + (metal ? .069 : .086));
  source.connect(filter);filter.connect(gain);gain.connect(audio.destination);
  source.start(start);source.stop(start+.12);
  if (metal) { tone(980,710,.115,.045,'triangle'); tone(410,170,.10,.060,'triangle'); }
  else tone(155,56,.076,.059,'triangle');
}

function sound(kind) {
  if(phoneAudio){if(soundOn)phoneAudio.cue(kind);return;}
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
  } else if (kind === 'thunder') {
    if (!thunderBuffer) {
      thunderBuffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * 1.8), audio.sampleRate);
      const data = thunderBuffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) { last = last * 0.96 + (Math.random() * 2 - 1) * 0.04; data[i] = last * 6; }
    }
    const source = audio.createBufferSource(), gain = audio.createGain(), filter = audio.createBiquadFilter();
    const t = audio.currentTime + 0.12;
    gain.gain.value = 0;
    source.buffer = thunderBuffer; filter.type = 'lowpass'; filter.frequency.setValueAtTime(420, t);
    filter.frequency.exponentialRampToValueAtTime(90, t + 1.5);
    gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.11, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    source.connect(filter); filter.connect(gain); gain.connect(audio.destination); source.start(t);
  } else if (kind === 'power' || kind === 'win') {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.18, 0.045, 'triangle', i * 0.09));
  }
}

const LEGACY_MODES = { waves: 'waves', intro: 'intro', boss: 'boss', eclipse: 'boss' };
function musicTick() {
  const mode=musicMode(), opts=musicOptions();
  if(phoneAudio){phoneAudio.sync(mode,opts);return;}
  if(!audio)return;
  if(tracks.failed){tracks.tick(null);music.tick(LEGACY_MODES[mode]??null,opts);return;}
  music.tick(null);
  tracks.tick(trackFor(mode,opts.wave,opts.enraged));
}

function chapter(kicker, title, duration = 1.75) {
  text('chapter-kicker', kicker); text('chapter-title', title);
  $('chapter-banner').classList.add('show'); chapterTime = duration;
  // El cartel manda: el aviso que hubiera en pantalla se retira para no taparlo.
  if (toastTime > 0) { toastTime = 0; $('toast').classList.remove('show'); }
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
    button.style.setProperty('--i', index);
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

/**
 * Avisos sin solaparse: mientras hay un cartel de capítulo o la presentación
 * del jefe, el aviso espera su turno (y caduca si ya no tiene sentido).
 */
const toastQueue = [];
function arenaNote(message = '', duration = 1.5) {
  text('arena-note', message);
  const el = $('arena-note');
  if (el) el.classList.toggle('has-note', Boolean(message));
  arenaNoteUntil = message ? clock + duration : 0;
}
function messageBusy() { return chapterTime > 0 || cinematic(); }
function toast(message, duration = 2.1, { wait = 2.6 } = {}) {
  if (messageBusy()) {
    toastQueue.push({ message, duration, until: clock + wait });
    if (toastQueue.length > 3) toastQueue.shift();
    return;
  }
  showToast(message, duration);
}
function showToast(message, duration) {
  const node = $('toast');
  if (!node) return;
  node.textContent = message;
  node.classList.remove('show'); void node.offsetWidth;
  node.classList.add('show');
  toastTime = duration;
}
function flushToasts() {
  while (toastQueue.length && toastQueue[0].until < clock) toastQueue.shift();
  if (toastQueue.length && !messageBusy() && toastTime <= 0) {
    const next = toastQueue.shift();
    showToast(next.message, next.duration);
  }
}
function cinematic() {
  return ['playing','paused'].includes(game.state) &&
    Boolean(game.eclipse?.phase==='story' || game.boss?.phase==='intro');
}

function moving() { return !reducedMotion?.matches; }
function kick(amount) { if (moving()) fx.kick(amount); }
function freeze(seconds) { hitStop = Math.max(hitStop, seconds); }

function handleEvents() {
  const layout = scene();
  const floor = layout.y + layout.size * 0.26;
  const wave = game.stage === 'waves';
  let croakSum = null;
  for (const event of game.drainEvents()) {
    switch (event.type) {
      case 'wave':
        arenaNote(event.wave === 1 ? 'Toca cuando veas «A TIRO»' :
          event.wave === 2 ? 'Caparazón · dos contactos' : event.wave === 3 ? 'Avispa · anticipa el lado' : '', event.wave === 1 ? 2.7 : 1.9);
        if (event.wave > 1) { sound('ready'); fx.ripple(layout.x, floor, { radius: layout.size * 0.9, life: 1.2, rgb: '210,255,150', width: 2.5 }); }
        break;
      case 'windup':
        // Pose advances with model time, including pause and hit-stop.
        break;
      case 'contact':
        sound('swing');
        break;
      case 'attack':
        triggerTimer(event.side, ATTACK_DURATION);
        fx.slash(event.side, { power: game.powerLevel });
        sound('swing');
        break;
      case 'kill': {
        const p = enemyPosition(event.enemy, layout);
        const sign = event.enemy.side === 'left' ? -1 : 1;
        const vx=sign*(95+Math.random()*65), vy=-120-Math.random()*70;
        const landingY=layout.pondStage ? p.groundY : null;
        const life=landingY===null ? .68 : clamp((-vy+Math.sqrt(vy*vy+840*Math.max(0,landingY-p.y)))/420,.54,1.15);
        fallen.push({ enemy: { ...event.enemy, hitFlash: 0.15 }, x: p.x, y: p.y, dx: 0, dy: 0,
          vx,vy,landingY,rotation:0,spin:(Math.random()-.5)*9,life,total:life });
        if (fallen.length > 18) fallen.shift();
        if (event.superAttack) {
          croakSum = (croakSum || 0) + event.points;
          fx.impact(p.x, p.y, { rgb: '150,255,240', size: 34 });
          fx.glows(p.x, p.y, { count: 6, rgb: '135,245,237' });
        } else {
          const contact=impactPosition(event.enemy,layout,p);
          fx.impact(contact.x, contact.y, { rgb: '244,249,230', size: wave ? 21 : 40 + game.powerLevel * 6, life: wave ? .15 : .24 });
          fx.sparks(contact.x, contact.y, { count: wave ? 5 : 10, dir: sign > 0 ? 0 : Math.PI, spread: 1.15,
            rgb: game.powerLevel === 3 ? '255,230,140' : '236,250,222' });
          if (wave) {
            impactAudio('cut');
          } else {
            fx.glows(p.x,p.y,{count:5,rgb:'215,255,130'});
            fx.popup('+' + event.points,p.x,p.y-24,{color:'#e8ffa6',size:19});
            sound('hit');
          }
        }
        if (event.combo > 0 && event.combo % 5 === 0 && event.combo <= 15) {
          const multiplier = 1 + event.combo / 5;
          if (!wave) {
            fx.popup('×' + multiplier + '!', layout.x, layout.y - layout.size * 0.52, { color: '#ffd86b', size: 30 + multiplier * 3, life: 1.1 });
            fx.glows(layout.x, layout.y - layout.size * 0.5, { count: 12, rgb: '255,214,107' });
            kick(0.35);
          }
          bump('multiplier-value', 1.5);
        }
        if (event.combo > 0 && event.combo % 10 === 0) {
          timers.wink = 0.65; triggerTimer('cheer', CHEER_DURATION);
          if (!wave) toast('RACHA ' + event.combo + ' · ¡Menudos bíceps!', 1.6);
        }
        break;
      }
      case 'armoredHit': {
        const p = impactPosition(event.enemy, layout);
        fx.impact(p.x, p.y, { rgb: '255,210,150', size: 30 });
        fx.sparks(p.x, p.y, { count: 9, rgb: '255,220,160', speed: [160, 320], width: 1.6 });
        if (wave) { impactAudio('plate'); freeze(.035); }
        else { fx.popup('¡CLONC!', p.x, p.y - 22, { color: '#ffdc9b', size: 17 }); sound('armor'); }
        break;
      }
      case 'miss': {
        if (wave) break;
        const x = layout.x + (event.side === 'left' ? -1 : 1) * layout.size * 0.42;
        fx.glows(x, layout.y, { count: 4, rgb: '170,200,190', speed: [20, 70], size: [2, 3], life: [0.25, 0.45] });
        if (event.lostCombo >= 10) fx.popup('RACHA ROTA', layout.x, layout.y + layout.size * 0.36, { color: '#ff9c8f', size: 17 });
        if (game.elapsed - lastMissTip > 5) {
          toast(game.stage === 'boss' ? 'Espera a que Don Zumbón se ilumine en dorado.' : 'Acércalos un poquito. La espada se ilumina al llegar.', 1.8);
          lastMissTip = game.elapsed;
        }
        break;
      }
      case 'damage': {
        if (!wave && game.combo === 0 && lastCombo >= 10) fx.popup('RACHA ROTA', layout.x, layout.y + layout.size * 0.36, { color: '#ff9c8f', size: 17 });
        if (event.source === 'boss' && game.boss) {
          const b = bossScreenPosition(game.boss, layout, clock);
          fx.impact(b.x * 0.4 + layout.x * 0.6, layout.y, { rgb: '220,150,255', size: 90, life: 0.3 });
          fx.shock(layout.x, layout.y, { radius: layout.size * 1.1, rgb: '200,120,255', life: 0.5, width: 12, aspect: 0.7 });
          fx.sparks(layout.x, layout.y, { count: 16, rgb: '220,170,255', speed: [150, 380] });
        }
        triggerTimer('hurt', HURT_DURATION);
        triggerTimer(event.side === 'left' ? 'hurtLeft' : 'hurtRight', HURT_DURATION);
        shake = wave ? 2.8 : 8; sound('damage');
        if (!wave) fx.screenFlash('255,60,50', 0.22);
        const x = layout.x + (event.side === 'left' ? -1 : 1) * layout.size * 0.2;
        fx.sparks(x, layout.y, { count: 10, rgb: '255,140,120', speed: [90, 240] });
        if (!wave) fx.popup('¡AY, MI CHARCA!', layout.x, layout.y - layout.size * 0.42, { color: '#ffb1a6', size: 19 });
        break;
      }
      case 'power':
        triggerTimer('power', POWER_DURATION); triggerTimer('glow', 0.6); timers.wink = 0.85;
        fx.shock(layout.x, layout.y + 25, { radius: layout.size * 1.5, rgb: '217,255,110', life: 0.85, width: 16 });
        fx.glows(layout.x, layout.y, { count: 26, rgb: '217,255,110', speed: [60, 220] });
        fx.screenFlash('220,255,150', 0.2); kick(0.5);
        if (wave) arenaNote(event.name); else toast('¡EVOLUCIÓN! · ' + event.name, 2.4);
        sound('power');
        break;
      case 'charged':
        if (!wave) toast('SUPERCROAC LISTO · ¡Que tiemble la charca!', 2.0);
        sound('ready');
        fx.glows(layout.x, layout.y + layout.size * 0.1, { count: 16, rgb: '220,255,120', gravity: -40 });
        break;
      case 'croak': {
        triggerTimer('super', SUPER_DURATION); shake = 6; sound('croak');
        croakSum = croakSum || 0;
        fx.shock(layout.x, layout.y + 20, { radius: Math.max(width, height) * 0.95, life: 1.0, width: 34 });
        fx.shock(layout.x, layout.y + 20, { radius: Math.max(width, height) * 0.6, life: 0.7, width: 14, rgb: '220,255,150' });
        for (let i = 0; i < 3; i++) fx.ripple(layout.x, floor, { radius: layout.size * (0.9 + i * 0.45), life: 1 + i * 0.25, width: 3, alpha: 0.6 });
        fx.screenFlash('200,255,245', 0.45); kick(1);
        fx.glows(layout.x, layout.y, { count: 30, rgb: '150,255,225', speed: [80, 300] });
        if (!wave) fx.popup('¡CROOOAC!', layout.x, layout.y - layout.size * 0.36, { color: '#c7ffb0', size: 34, life: 1.2, stack: false });
        break;
      }
      case 'perfect': {
        if (wave) {
          const p = impactPosition(event.enemy,layout);
          fx.sparks(p.x,p.y,{count:7,rgb:'132,247,233',speed:[130,275]});
          fx.impact(p.x,p.y,{rgb:'167,253,237',size:25,life:.17});
          freeze(.041); bump('multiplier-value',1);
          if(phoneAudio)sound('perfect');else tone(650,1050,.083,.05,'sine');
          break;
        }
        const x = layout.x + (event.side === 'left' ? -1 : 1) * layout.size * .26;
        triggerTimer('perfect', .25); shake = Math.max(shake, 2.5);
        const last = fx.slashes[fx.slashes.length - 1];
        if (last && last.side === event.side) last.perfect = true;
        fx.popup('¡PERFECTO!', x, layout.y - layout.size * .34, { color: '#a9fff1', size: 22 });
        fx.sparks(x, layout.y, { count: 14, rgb: '140,255,235', speed: [180, 420] });
        fx.impact(x, layout.y, { rgb: '170,255,240', size: 58, life: 0.24 });
        freeze(0.05); kick(0.45); sound('perfect');
        break;
      }
      case 'waspWarning':
        if (!wave && game.elapsed - lastWaspTip > 9) { toast('Avispa a ' + (event.side==='left'?'la izquierda':'la derecha') + '. ¡Sin modales!', 1.25); lastWaspTip = game.elapsed; }
        break;
      case 'upgrade':
        clearHolds(); renderUpgrades(event.options);
        $('toast').classList.remove('show'); $('chapter-banner').classList.remove('show');
        arenaNote();
        toastTime = chapterTime = 0; toastQueue.length = 0; sound('power');
        break;
      case 'upgradeChosen':
        renderPerks(); triggerTimer('power', POWER_DURATION); triggerTimer('glow', 0.6);
        fx.glows(layout.x, layout.y, { count: 28, rgb: '215,255,112', speed: [60, 240] });
        fx.shock(layout.x, layout.y + 20, { radius: layout.size * 1.2, rgb: '215,255,112', life: 0.7, width: 12 });
        if (wave) arenaNote(event.upgrade.name); else toast('¡' + event.upgrade.name + '!', 1.7);
        sound('power');
        break;
      case 'shield':
        triggerTimer('shield', .55); sound('shield');
        if (!wave) fx.popup('¡ESCUDO!', layout.x, layout.y - layout.size * .34, { color: '#9ff8ed', size: 22 });
        fx.shock(layout.x, layout.y, { radius: layout.size * 0.9, rgb: '129,255,236', life: 0.6, width: 10, aspect: 0.8 });
        fx.sparks(layout.x, layout.y, { count: 12, rgb: '160,255,240' });
        break;
      case 'bossStart':
        fallen.length = 0; introLanded = false;
        chapter('EL REY DEL ZUMBIDO', 'DON ZUMBÓN', event.intro || 2.4);
        toast('Supercroac cargado y un corazón extra. ¡A por él!', 3.0, { wait: 6 });
        sound('thunder'); shake = 3;
        ambient.strike(); fx.screenFlash('190,140,255', 0.4);
        break;
      case 'bossPhase':
        if (event.phase === 'telegraph' && event.cycle === 1) {
          // Fin de la presentación: grito de guerra de las ranas.
          triggerTimer('power', POWER_DURATION); triggerTimer('glow', 0.5); music.reset();
          chapterTime = 0; $('chapter-banner').classList.remove('show');
          fx.popup('¡EN GUARDIA!', layout.x, layout.y - layout.size * 0.42, { color: '#e1ff95', size: 26, life: 1.1 });
          fx.glows(layout.x, layout.y, { count: 18, rgb: '215,255,112', speed: [60, 200] });
          sound('power');
        }
        if (event.phase === 'vulnerable') {
          sound('ready');
          const p = bossScreenPosition(event.boss || game.boss, layout, clock);
          fx.ripple(p.x, p.lowY + p.drawSize * 0.42, { radius: p.drawSize * 0.8, rgb: '255,220,130', life: 0.7, width: 2.5 });
        }
        break;
      case 'bossHit': {
        const snapshot=event.boss||game.boss||game.eclipseShell;
        if(!snapshot)break;
        const p=bossScreenPosition(snapshot,layout,clock);
        const meet=!event.superAttack&&p.phase==='vulnerable'&&p.contact ? p.contact : {x:p.x,y:p.y+p.drawSize*.12};
        fx.impact(meet.x,meet.y,{rgb:event.superAttack?'150,255,240':'255,225,140',size:event.superAttack?49:29,life:.21});
        fx.sparks(meet.x,meet.y,{count:9,rgb:'255,215,140',speed:[135,320],dir:p.side<0?Math.PI:0,spread:1.55});
        if(event.hp>0)fx.popup('−'+event.damage,meet.x,meet.y-20,{color:'#fff3bb',size:19});
        if(moving()){shake=Math.max(shake,event.superAttack?3:2);freeze(.052);}
        impactAudio(event.superAttack?'cut':'plate');
        break;
      }
      case 'bossRage': {
        chapter('¡FASE 2!', 'DON ZUMBÓN SE ENFADA', 1.6);
        toast('Ahora ataca más rápido. ¡Atentas al destello!', 2.2);
        sound('boss'); sound('thunder'); shake = Math.max(shake, 7);
        const p = bossScreenPosition(event.boss || game.boss, layout, clock);
        fx.shock(p.x, p.y, { radius: Math.max(width, height) * 0.8, rgb: '255,110,80', life: 0.9, width: 24 });
        fx.screenFlash('255,70,50', 0.35); ambient.strike(); kick(0.8);
        break;
      }
      case 'bossBlocked':
        if (!game.boss || game.boss.hp <= 0) break;
        fx.popup('¡BLOQUEADO!', layout.x, layout.y - layout.size * .42, { color: '#9bffdf', size: 22 });
        fx.shock(layout.x, layout.y, { radius: layout.size * 0.7, rgb: '150,255,223', life: 0.45, width: 8, aspect: 0.8 });
        sound('shield');
        break;
      case 'eclipseStory': {
        const g=eclipseGeometry(layout);
        if (event.cue==='fall') {
          clearHolds();fallen.length=0;
          if(!game.eclipseShell){fx.clear();hitStop=0;}
          else fx.popups.length=0;
          for(const key of Object.keys(timers))if(key!='super')timers[key]=0;
          chapterTime=toastTime=0;toastQueue.length=0;arenaNote();
          $('chapter-banner').classList.remove('show');$('toast').classList.remove('show');
          currentFinaleLine='';
          if(!game.eclipseShell)fx.ripple(layout.x,g.y,{radius:layout.size*.58,width:2,life:.7});
        } else if(event.cue==='crown') sound('shield');
        else if(event.cue==='reveal') { sound('boss'); if(moving())shake=4; }
        else if(event.cue==='wave') {
          sound('thunder');triggerTimer('hurtLeft',HURT_DURATION);triggerTimer('hurtRight',HURT_DURATION);
          if(moving()){ shake=7; fx.screenFlash('174,111,254',.27); }
        } else if(event.cue==='stars') sound('ready');
        else if(event.cue==='rebirth') {
          sound('power');if(moving())fx.glows(g.x,g.y,{count:12,rgb:'228,226,255',speed:[30,140]});
        }
        break;
      }
      case 'eclipseReady':
        clearHolds();currentFinaleLine='';
        sound('ready');break;
      case 'eclipseWindow':
        sound('ready');break;
      case 'eclipseBlade':
        triggerTimer(event.side,.17);sound('swing');break;
      case 'eclipseCross': sound('shield');break;
      case 'eclipseCounter': {
        if(event.move==='dive')impactAudio('plate');
        else sound('perfect');
        break;
      }
      case 'eclipseMiss': {
        const g=eclipseGeometry(layout);
        sound(event.shielded?'shield':'damage');
        fx.ripple(g.x,g.y,{radius:g.size*.54,rgb:'247,128,203',width:3,life:.58});
        if(moving())shake=3;
        break;
      }
      case 'bossDefeated': {
        triggerTimer('victory', 2.5); triggerTimer('super', SUPER_DURATION);
        if (event.eclipse) {
          // El estallido ya lo dirige boss-fx.mjs: aquí solo la fiesta.
          fx.confetti(layout.x, layout.y - 20, 120, 1.1);
          fx.glows(layout.x, layout.y - layout.size * .1, { count: 24, rgb: '255,226,150', speed: [60, 260] });
          break;
        }
        const p = event.eclipse ? {x:layout.x,y:eclipseGeometry(layout).bossFloor-layout.size*.22}
          : game.boss ? bossScreenPosition({ ...game.boss, phase: 'vulnerable' }, layout, clock) : layout;
        fx.impact(p.x, p.y, { rgb: '255,240,190', size: 170, life: 0.5 });
        fx.sparks(p.x, p.y, { count: 40, rgb: '255,220,150', speed: [200, 620], life: [0.4, 0.8], width: 3 });
        fx.glows(p.x, p.y, { count: 30, rgb: '190,130,255', speed: [60, 280] });
        fx.confetti(layout.x, layout.y - 20, 120, 1.1);
        fx.shock(layout.x, layout.y, { radius: Math.max(width, height), rgb: '255,230,160', life: 1.2, width: 30 });
        fx.screenFlash('255,245,215', 0.7); freeze(0.22); kick(1); shake = 8;
        if(!event.eclipse)fx.popup('¡LA CHARCA SE RESPETA!', layout.x, layout.y - layout.size * .5, { color: '#fff2a1', size: Math.min(28, width * .061), life: 2, stack: false });
        break;
      }
      case 'finish':
        clearHolds(); $('toast').classList.remove('show'); $('chapter-banner').classList.remove('show');
        arenaNote();
        toastTime = chapterTime = 0; toastQueue.length = 0;
        finishUI(event);
        // Al ganar ya suena la fanfarria de la banda sonora; el tintineo antiguo, solo si no hay música grabada.
        if (event.outcome !== 'won') sound('damage');
        else if (phoneAudio ? phoneAudio.state !== 'ready' : !audio || tracks.failed) sound('win');
        break;
    }
  }
  lastCombo = game.combo;
  // Un único total para el supercroac en lugar de una lluvia de números.
  if (!wave && croakSum) fx.popup('+' + number.format(croakSum), layout.x, layout.y + layout.size * 0.34, { color: '#b8fff0', size: 26, life: 1.3, stack: false });
}

function countUp(node, target, delay = 0) {
  if (!node) return;
  const run = ++countUp.run;
  if (reducedMotion?.matches || target <= 0) { node.textContent = number.format(target); return; }
  node.textContent = '0';
  const duration = Math.min(1400, 500 + target / 15);
  let start = 0;
  const tick = now => {
    if (run !== countUp.run) return;
    if (!start) start = now + delay;
    const t = clamp((now - start) / duration, 0, 1);
    node.textContent = number.format(Math.round(target * (1 - (1 - t) ** 3)));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
countUp.run = 0;

let resultHeroStart = null;
/** Dibuja la escena de victoria de la tarjeta de resultado mientras se ve. */
function drawResultHero(now) {
  const hero = $('result-hero');
  if (resultHeroStart === null || !hero || hero.hidden || !['won','lost'].includes(game.state)) return;
  const box = hero.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const w = Math.round(box.width * dpr), h = Math.round(box.height * dpr);
  if (hero.width !== w || hero.height !== h) { hero.width = w; hero.height = h; }
  const c = hero.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawVictoryCard(c, box.width, box.height, Math.max(0, (now - resultHeroStart) / 1000), sprites, moving());
}

function finishUI(event) {
  const oldBest = best;
  const retry=event.outcome==='lost' && event.reason==='eclipse';
  const saves=!event.practice&&!retry;
  let recorded={fresh:[]};
  if(saves){
    best=Math.max(best,event.score);store.set('best',best);
    recorded=recordRun(event);profile=recorded.profile;updateProfileUI();
  }
  const victory = event.outcome === 'won';
  const art = $('result-art');
  if (art) art.src = new URL('./assets/' + (victory ? 'frogs-clang.png' : 'frogs-surprise.png'), import.meta.url).href;
  // Tras el Eclipse celebran Solar y Lunar: escena animada en lugar del dibujo de las ranas.
  const eclipseWin = victory && event.reason === 'eclipse';
  if (art) art.hidden = eclipseWin;
  $('result-hero').hidden = !eclipseWin;
  resultHeroStart = null;
  if (eclipseWin) scheduleEpilogue();
  text('result-title', victory ? '¡La charca es vuestra!' : event.reason==='timeout' ? 'Se acabó el tiempo.' : 'Hoy mandan los bichos.');
  text('restart-button',retry?'REINTENTAR BATALLA FINAL':event.practice?'REPETIR PRUEBA':'OTRA RONDA');
  text('result-copy',event.practice ? 'Prueba sin puntos guardados ni medallas.':
    retry ? 'Solar y Lunar siguen en pie. Retoma la batalla, sin repetir la escena.' : victory
    ? 'Solar y Lunar salvaron la charca. Esta vez, de verdad.'
    : event.reason==='timeout' ? 'El rey de los bichos resiste. Prueba otra combinación de mejoras.' : 'Una picadura al orgullo. La revancha está a un toque.');
  text('result-rank', 'RANGO ' + event.rank + ' · ' + event.medal + ' · ' + DIFFICULTIES[event.difficulty].name);
  const stars = event.rank==='S'?3:event.rank==='A'?2:event.rank==='B'?1:0;
  $('result-medal').innerHTML = [0,1,2].map(n=>icon('star',n<stars?'':'class="empty"')).join('');
  countUp($('result-score'), event.score, event.outcome === 'won' ? 1500 : 700);
  text('result-best', number.format(best));
  text('result-kills', event.kills);
  text('result-perfects', event.perfects);
  text('result-combo', event.combo);
  text('result-accuracy', Math.round(event.accuracy * 100) + '%');
  $('result-new-record').hidden = !saves || event.score <= oldBest;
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
  document.body.dataset.cinema = String(cinematic());
  document.body.dataset.danger = String(['playing', 'paused'].includes(game.state) && game.lives === 1);
  if (game.score > shownScore && game.state === 'playing') bump('score-value', Math.min(1.2, 0.5 + (game.score - shownScore) / 600), '#f4ffb6');
  shownScore = game.score;
  text('score-value', number.format(game.score));
  text('best-value', number.format(best));
  const seconds = Math.ceil(game.time);
  const e=game.eclipse;
  if(!e)text('time-value', Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'));
  text('time-label', e?'BLOQUEOS':game.stage==='boss'?'DUELO':'AL JEFE');
  if(e)text('time-value',(e.maxHp-e.hp)+' / '+e.maxHp);
  if (game.wave !== shownWave) { if (shownWave && game.state === 'playing') bump('wave-value', 1.6, '#ffffff'); shownWave = game.wave; }
  text('wave-value', e?'ECLIPSE':game.stage === 'boss' ? 'FINAL' : game.wave + ' / 6');
  text('wave-label', e?'FASE':game.stage === 'boss' ? 'DUELO' : 'OLEADA');
  text('combo-value', game.combo);
  text('multiplier-value', '×' + game.multiplier);
  $('combo-value').parentElement.dataset.hot = String(game.combo >= 15);
  text('power-value',e?.phase==='story'?'':e?'Solar y Lunar':POWER_NAMES[game.powerLevel - 1]);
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
  // Primera partida: una mano señala el botón correcto hasta acertar tres golpes.
  const learning = game.stage !== 'waves' && profile.runs === 0 && game.state === 'playing' && game.wave === 1 && game.successfulAttacks < 3;
  const croakHint = game.stage !== 'waves' && profile.runs < 2 && game.state === 'playing' && game.energy >= 100 && game.superUses === 0;
  $('controls').dataset.hintCroak = String(croakHint);
  // La mano ya dice «toca aquí»: la frase de ayuda se aparta para no quedar tapada.
  document.body.dataset.hintCroak = String(croakHint);
  for (const side of ['left', 'right']) {
    const button = $('attack-' + side);
    if (button) {
      button.dataset.hint = String(learning && game.readyOn(side));
      button.dataset.ready = String(game.readyOn(side));
      button.dataset.perfect = String(game.enemies.some(e=>e.side===side && e.progress>=.82 && e.progress<=.96));
      const activeStroke = game.strikeElapsed(side);
      button.classList.toggle('is-pressed', activeStroke !== null && activeStroke < .18 || timers[side] > 0.10);
      text('edge-' + side, game.stage === 'waves' && game.readyOn(side) ? 'A TIRO' : side === 'left' ? 'IZQUIERDA' : 'DERECHA');
    }
  }
  if (game.lives !== previousLives && $('hearts')) {
    $('hearts').innerHTML = Array.from({ length: game.maxLives }, (_, i) =>
      '<span class="heart ' + (i < game.lives ? 'is-full' : 'is-empty') + '" aria-hidden="true">♥</span>').join('');
    $('hearts').setAttribute('aria-label', game.lives + (game.lives === 1 ? ' vida' : ' vidas'));
    const hearts = $('hearts').children;
    if (previousLives > game.lives && hearts[game.lives]?.animate && !reducedMotion?.matches) {
      hearts[game.lives].animate([
        { transform: 'scale(1.7) rotate(-14deg)', opacity: 1, color: '#ff4f45' },
        { transform: 'scale(.8) translateY(6px) rotate(8deg)', opacity: .5, offset: .6 },
        { transform: 'scale(1)', opacity: .24 }
      ], { duration: 650, easing: 'ease-out' });
    } else if (previousLives >= 0 && game.lives > previousLives) {
      for (let i = previousLives; i < game.lives; i++) bump(hearts[i], 2, '#fff');
    }
    previousLives = game.lives;
  }
  const bossVisible = Boolean(game.boss && ['playing','paused'].includes(game.state));
  if ($('boss-hud').hidden === bossVisible) { $('boss-hud').hidden = !bossVisible; measureBossHud(); }
  if (bossVisible) {
    const boss = game.boss;
    $('boss-hud').dataset.phase = boss.phase;
    $('boss-hud').dataset.blocked = String(boss.blocked);
    $('boss-hud').dataset.enraged = String(Boolean(boss.enraged));
    text('boss-health-text', boss.hp + ' / ' + boss.maxHp);
    $('boss-health-fill').style.width = boss.hp / boss.maxHp * 100 + '%';
    $('boss-health-ghost').style.width = boss.hp / boss.maxHp * 100 + '%';
    const side = boss.side === 'left' ? 'IZQUIERDA' : 'DERECHA';
    text('boss-instruction', boss.blocked ? '¡BLOQUEADO! Prepara la siguiente defensa.'
      : boss.phase === 'vulnerable' ? side + ' · ¡Dos golpes! ' + boss.phaseHits + '/2'
      : boss.phase === 'recover' ? 'Está recuperando el aliento…'
      : side + ' · Espera al destello dorado.');
  }
  updateEclipseUI(e);
  if(e&&e.phase==='story')text('control-hint','');
  if(!e)text('control-hint', game.energy>=100 ? '¡Supercroac listo! Toca el botón central.' : 'Brillo turquesa = perfecto · Mantén para encadenar');
}

function updateEclipseUI(e){
  const story=e?.phase==='story';
  const playing=game.state==='playing';
  const active=Boolean(e && !story && (playing||game.state==='paused'));
  document.body.dataset.eclipsePhase=e?.phase??'';
  document.body.dataset.eclipseCue=story?e.shown:'';
  const skip=$('skip-eclipse');
  skip.hidden=!(story&&playing);$('eclipse-pause').hidden=skip.hidden;
  if($('eclipse-hud').hidden===active){$('eclipse-hud').hidden=!active;measureEclipseHud();}
  $('croak-button').hidden=Boolean(e);
  $('practice-eclipse').hidden=!previewFinale;
  if(e&&active){
    const dive=e.move==='dive';
    const labels=dive
      ? {charge:e.cycle===1?'Picado · al destello, toca Solar':'Picado del cuerno · prepara a Solar',window:'¡Solar, bloquea el picado!',counter:e.armedHit?'':'¡Cuerno frenado!',miss:'Solar bloquea al destello dorado.'}
      : {charge:'Onda del eclipse · prepara las dos',window:e.first?'¡Ahora la otra espada!':'¡Toca las dos espadas, una tras otra!',counter:e.armedHit?(e.crossSent?'¡Espadas cruzadas!':''):'¡Onda devuelta!',miss:'La próxima onda: espera al dorado.'};
    const line=labels[e.phase]||'';
    if(line!==currentFinaleLine){text('eclipse-line',line);currentFinaleLine=line;}
    $('eclipse-life').style.width=e.hp/e.maxHp*100+'%';
    $('eclipse-window').style.width=(e.phase==='window'?Math.max(0,1-e.t/e.duration)*100:0)+'%';
    // Las instrucciones van en el panel, junto a los botones.
    text('control-hint','');
  }
  for(const [side,label] of [['left','SOLAR'],['right','LUNAR']]){
    const b=$('attack-'+side);
    if(e)text('edge-'+side,label);
    const aria=e ? label+': bloquear con espada' : 'Atacar por la '+(side==='left'?'izquierda':'derecha');
    if(b.getAttribute('aria-label')!==aria)b.setAttribute('aria-label',aria);
    b.dataset.primed=String(e?.first===side);
  }
}

// ───────── prólogo y epílogo ─────────
let film = null, filmPending = null;
// El epílogo terminó entero (no saltado): su último acorde se deja sonar bajo la tarjeta de puntos.
let epilogueDone = false;
const FILM_SKIP_GRACE = .6;
/** Reproduce una cinemática por encima del juego; `then` se llama al acabar o al saltarla. */
function playFilm(id, then) {
  closeInfo(); clearHolds(); loadFilmImages();
  film = { id, t: 0, then };
  filmPending = null;
  document.body.dataset.film = id;
  const skip = $('film-skip'); if (skip) { skip.hidden = false; skip.focus?.({ preventScroll: true }); }
}
function endFilm() {
  const done = film;
  if (done?.id === 'epilogue' && done.t >= FILMS.epilogue.duration) epilogueDone = true;
  film = null;
  delete document.body.dataset.film;
  const skip = $('film-skip'); if (skip) skip.hidden = true;
  done?.then?.();
}
function skipFilm() {
  if (film && film.t >= FILM_SKIP_GRACE) endFilm();
}
/** JUGAR: la primera vez, antes de la partida, se cuenta cómo empezó todo. */
function play() {
  if (game.state === 'menu' && store.get('prologue') !== 'seen' && !previewFinale) {
    playFilm('prologue', () => { store.set('prologue', 'seen'); start(); });
    ensureAudio({ retry: true });  // ya con el prólogo puesto: su música arranca con este mismo toque
  } else start();
}
/** Tras vencer al Eclipse: cuando la corona ya está en su sitio, el epílogo; después, la tarjeta de puntos. */
function scheduleEpilogue() {
  filmPending = { id: 'epilogue', wait: moving() ? 3.2 : 1.6 };
  epilogueDone = false;
  document.body.dataset.film = 'pending';
}
function revealResult() {
  document.body.dataset.afterFilm = 'true';
  resultHeroStart = lastFrame + 500;
}
function cancelFilms() {
  filmPending = null; epilogueDone = false;
  if (film) { film = null; const skip = $('film-skip'); if (skip) skip.hidden = true; }
  delete document.body.dataset.film; delete document.body.dataset.afterFilm;
}

function start({practice=false,retry=false}={}) {
  cancelFilms();
  closeInfo(); clearHolds();
  phoneAudio?.stop(true);
  fx.clear(); fallen.length = 0; hitStop = 0;
  for (const key of Object.keys(timers)) timers[key] = 0;
  freshTimers.clear();
  shake = 0; lastMissTip = lastWaspTip = -10; music.reset(); tracks.reset();
  lastPerks = '\u0000';
  // Desde el menú, las ranas saltan y la cámara se zambulle; si no, el círculo de siempre.
  diveT = game.state === 'menu' && !practice && !retry && moving() ? 0 : -1;
  iris = moving() && diveT < 0 ? IRIS_TIME : 0;
  if(retry && game.retryEclipse()) {}
  else if(practice)game.playEclipsePreview();
  else game.start();
  ensureAudio({test:!(practice||retry),retry:true});
  if(practice&&!retry&&soundOn&&game.eclipse?.phase==='story')phoneAudio?.primeMusic();
  handleEvents(); syncUI();
}

function swing(side, buffer = true) {
  if (game.state !== 'playing') return;
  ensureAudio(); game.attack(side, { buffer }); handleEvents(); syncUI();
}

function superCroak() {
  if (game.state !== 'playing' || game.eclipse) return;
  ensureAudio();
  if (!game.croak() && !cinematic()) toast('Carga el supercroac acertando espadazos.', 1.4);
  handleEvents(); syncUI();
}

function pause() {
  clearHolds();
  if (game.state === 'playing') game.pause();
  else if (game.state === 'paused') { game.resume(); ensureAudio({retry:true}); }
  musicTick(); syncUI();
}

function goMenu() {
  cancelFilms();
  closeInfo(); clearHolds(); arenaNote(); game.menu(); diveT = -1;
  fx.clear(); fallen.length = 0; hitStop = 0;
  for (const key of Object.keys(timers)) timers[key] = 0;
  freshTimers.clear(); shake = 0; toastTime = chapterTime = 0; toastQueue.length = 0;
  $('toast').classList.remove('show'); $('chapter-banner').classList.remove('show'); syncUI();
}

function click(id, fn) { $(id)?.addEventListener('click', fn); }
// En el menú, el primer toque (sea donde sea) despierta el sonido y pone su música.
document.addEventListener('click', () => {
  if (!audioTouched && soundOn && game.state === 'menu' && !film) ensureAudio({ retry: true });
}, true);
click('start-button', play);
click('restart-button', () => start({retry:game.state==='lost'&&Boolean(game.eclipse),practice:game.practice}));
click('practice-eclipse', () => start({practice:true}));
click('skip-eclipse', () => {if(game.skipEclipseStory()){ensureAudio({retry:true});handleEvents();syncUI();}});
click('eclipse-pause',pause);
click('resume-button', () => { clearHolds(); game.resume(); ensureAudio({retry:true}); musicTick(); syncUI(); });
click('menu-button', goMenu);
click('pause-menu-button', goMenu);
click('help-button', () => showInfo('help-screen'));
click('medals-button', () => { updateProfileUI(); showInfo('medals-screen'); });
click('help-play-button', play);
click('story-button', () => { playFilm('prologue', () => store.set('prologue', 'seen')); ensureAudio({ retry: true }); });
$('film-skip')?.addEventListener('pointerdown', event => { event.preventDefault(); skipFilm(); });
$('film-skip')?.addEventListener('click', skipFilm);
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
click('sound-button', () => {
  // When loaded but not audible, the first tap activates instead of muting.
  if(soundOn&&soundState()==='ready'){
    soundOn=false;store.set('sound',false);++webAudioAttempt;webResumePending=false;
    phoneAudio?.stop(true);musicTick();setSoundUI();return;
  }
  soundOn=true;store.set('sound',true);setSoundUI();
  ensureAudio({test:true,retry:true});
});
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
  if (game.state !== 'playing' || game.eclipse) return;
  for (const side of ['left','right']) {
    repeatTimers[side] -= dt;
    if (held(side) && repeatTimers[side] <= 0 && game.readyOn(side)) {
      repeatTimers[side] = .28; swing(side, false);
    }
  }
}
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const code = event.code;
  if (film || filmPending) {
    if (film && ['Enter', 'Space', 'Escape'].includes(code)) { event.preventDefault(); skipFilm(); }
    return;
  }
  if (infoOpen) { if(code==='Escape') {event.preventDefault();closeInfo();} return; }
  if (game.state==='upgrade') {
    if (['Digit1','Digit2','Digit3','Numpad1','Numpad2','Numpad3'].includes(code)) {
      const option=game.upgradeOptions[Number(code.slice(-1))-1];
      if(option){event.preventDefault();chooseUpgrade(option.id);}
    }
    return;
  }
  if (['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD', 'Space', 'KeyC', 'Escape', 'KeyP'].includes(code)) {
    if (event.target instanceof HTMLButtonElement && (game.state === 'menu' || code === 'Space')) return;
    event.preventDefault();
    if (code === 'Escape' || code === 'KeyP') { if (!event.repeat) pause(); }
    else if (code === 'Space' || code === 'KeyC') { if (!event.repeat) superCroak(); }
    else {
      const side = code === 'ArrowLeft' || code === 'KeyA' ? 'left' : 'right';
      if (!event.repeat && game.state==='playing') { keyHolds.add(code); repeatTimers[side]=.28; swing(side); }
    }
  } else if (code === 'Enter' && (game.state === 'menu' || game.state === 'won' || game.state === 'lost')) {
    if(event.target instanceof HTMLButtonElement) return;
    event.preventDefault(); game.state === 'menu' ? play() : start();
  }
});
document.addEventListener('keyup',event=>{
  if (['ArrowLeft','KeyA','ArrowRight','KeyD'].includes(event.code)) keyHolds.delete(event.code);
});
window.addEventListener('blur',()=>{clearHolds();if(game.state==='playing'){game.pause();syncUI();}});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { clearHolds();if(game.state === 'playing') { game.pause(); syncUI(); } }
  if (document.hidden) { phoneAudio?.stop(true); musicTick(); }
  lastFrame = 0;
});

function drawBackground() {
  // Las flores de loto: en el menú, las oleadas y el primer duelo; en el Eclipse solo al amanecer.
  const fin = game.eclipse && game.state !== 'won' ? director.finisher : null;
  const lotus = !game.eclipse || dawnBloom() ? { closed: sprites.lotusClosed, half: sprites.lotusHalf, open: sprites.lotusOpen,
    alpha: fin ? Math.min(1, Math.max(0, (fin.t - 1.3) / 1.2)) : 1 } : null;
  ambient.drawBase(ctx, { clock, phase: game.state === 'menu' ? 'menu' : game.stage, calm: !moving(), lotus });
  if (game.state === 'menu') drawMenuSky(ctx, { moon: menuMoon(titleBox()), hide: ambient.paintedMoon(), clock, moving: moving(), beetle: sprites.royal, moonImg: sprites.menuMoon, width, dpr });
  ambient.drawFireflies(ctx, clock, Boolean(game.boss?.enraged && game.boss.hp > 0));
  if (!game.eclipse) ambient.drawDragonflies(ctx, clock, game.state === 'menu' ? 'menu' : game.stage, !moving());
}

/**
 * Escena «de menú» que va del tamaño del menú al de la partida durante el salto de la zambullida,
 * para que las ranas no cambien de golpe al caer al nenúfar.
 */
function diveLayout(t, layout) {
  const from = scene(true), k = (n => n * n * (3 - 2 * n))(Math.min(1, Math.max(0, t / DIVE.splash)));
  const left = computeFrogPose('left', layout, { state: 'playing' }), right = computeFrogPose('right', layout, { state: 'playing' });
  const size = left.drawSize / .78, to = { x: (left.baseX + right.baseX) / 2, y: left.baseY - size * .28, size };
  return { ...from, x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, size: from.size + (to.size - from.size) * k };
}

/** Tras vencer a Don Zumbón amanece y las flores de loto se abren. */
function dawnBloom() { return game.state === 'won' || Boolean(game.eclipse && director.finisher); }

/** Caja del título del menú sin su vaivén (para colocar la luna detrás). Se mide poco. */
let titleCache = { key: '', at: -9, box: null };
function titleBox() {
  const key = width + 'x' + height;
  if (titleCache.key === key && Math.abs(clock - titleCache.at) < 1) return titleCache.box;
  const h1 = document.querySelector('.menu-heading h1'), parent = h1?.offsetParent;
  const r = parent?.getBoundingClientRect?.();
  titleCache = { key, at: clock, box: r && h1.offsetWidth ? { x: r.left + h1.offsetLeft, y: r.top + h1.offsetTop, w: h1.offsetWidth, h: h1.offsetHeight } : null };
  return titleCache.box;
}

function drawEnemy(enemy, layout, reflect = true) {
  drawCombatEnemy(ctx, enemy, layout, { clock, reach: game.reach, atlas: sprites.enemies, reflect, floor: !layout.pondStage });
}

function paintFrogAura(layout) {
  if (timers.power > 0 || game.powerLevel > 1 && game.state !== 'menu') {
    // Aura bajo las ranas: más intensa en cada evolución.
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const rgb = game.powerLevel === 3 ? '255,215,110' : '213,255,95';
    drawGlow(ctx, rgb, layout.x, layout.y + layout.size * 0.12, layout.size * 0.62,
      (game.powerLevel === 3 ? 0.2 : 0.13) + (timers.power > 0 ? 0.2 : 0) + Math.sin(clock * 2.4) * 0.03, 0.02);
    ctx.restore();
  }
}

/** Lo cerca que está el bicho más próximo de cada lado (1 = a tiro), solo en las oleadas. */
function frogThreats() {
  if (game.stage !== 'waves' || !['playing','paused'].includes(game.state)) return { threatLeft: 0, threatRight: 0 };
  let threatLeft = 0, threatRight = 0;
  const reach = Math.max(.01, game.reach);
  for (const enemy of game.enemies) {
    const near = Math.min(1, Math.max(0, enemy.progress) / reach);
    if (enemy.side === 'left') threatLeft = Math.max(threatLeft, near); else threatRight = Math.max(threatRight, near);
  }
  return { threatLeft, threatRight };
}

function frogActivity() {
  return { clock,state:game.state,powerLevel:game.powerLevel,
    waveStrikeLeft:game.strikeElapsed('left'),waveStrikeRight:game.strikeElapsed('right'),
    attackLeft:timers.left,attackRight:timers.right,hurtLeft:timers.hurtLeft,hurtRight:timers.hurtRight,
    super:timers.super,power:timers.power,wink:timers.wink,cheer:timers.cheer,flash:timers.glow*1.6,
    ...frogThreats(),calm:!moving(),
    alarm:game.boss?.phase==='intro'&&game.boss.phaseTime/game.boss.phaseDuration>.2?1:0 };
}

function frogOpacity() {
  return game.invulnerability > 0 && Math.sin(game.elapsed*36)>0 ? .62 : 1;
}

function drawFrogs(layout) {
  ctx.save(); ctx.globalAlpha=frogOpacity();
  paintFrogAura(layout);
  const activity=frogActivity();
  drawFrogTeam(ctx,layout,activity,sprites.actions,sprites.guard);
  if(game.state==='menu'&&sprites.actions&&moving()) {
    // En el menú, un brillo recorre la espada de una y luego la de la otra.
    for (const side of ['left','right']) {
      const p=gleamProgress(clock,side);
      if(p!==null)drawSwordGleam(ctx,frogSword(side,layout,activity),p);
    }
  }
  if(sprites.actions) {
    drawWaveBladeTrail(ctx,'left',layout,activity.waveStrikeLeft,activity,!moving()||timers.hurtLeft>0||timers.super>0);
    drawWaveBladeTrail(ctx,'right',layout,activity.waveStrikeRight,activity,!moving()||timers.hurtRight>0||timers.super>0);
  }
  ctx.restore();
}

function drawFallen(layout) {
  for (const f of fallen) {
    const p = enemyPosition(f.enemy, layout);
    f.enemy.hitFlash = 0.15 * clamp((f.life / f.total - 0.7) / 0.3, 0, 1);
    ctx.save(); ctx.globalAlpha = clamp(f.life / f.total * 1.6, 0, 1);
    ctx.translate(f.x + f.dx, f.y + f.dy); ctx.rotate(f.rotation);
    const squash = 1 - (1 - f.life / f.total) * 0.35;
    ctx.scale(squash, squash);
    ctx.translate(-p.x, -p.y);
    drawEnemy(f.enemy, layout, false); ctx.restore();
  }
}

/**
 * Presentación del jefe: la cámara se acerca a él mientras cae, aterriza con
 * temblor y salpicadura, y vuelve a su sitio. Devuelve datos para el foco.
 */
function introCamera(layout) {
  const boss = game.boss, q = clamp(boss.phaseTime / boss.phaseDuration, 0, 1);
  const p = bossScreenPosition(boss, layout, clock);
  if (!introLanded && q >= 0.62) {
    introLanded = true;
    const water = p.lowY + p.drawSize * 0.42;
    shake = Math.max(shake, 10); kick(0.9); sound('boss');
    fx.ripple(p.x, water, { radius: p.drawSize * 1.6, life: 1.2, width: 3, alpha: 0.7 });
    fx.ripple(p.x, water, { radius: p.drawSize * 0.9, life: 0.9, width: 2 });
    fx.drops(p.x, water - 4, water + 4, 22, 1.3);
    fx.shock(p.x, p.y, { radius: Math.max(width, height) * 0.7, rgb: '190,130,255', life: 0.8, width: 18 });
  }
  const rise = clamp((q - 0.05) / 0.35, 0, 1), fall = 1 - clamp((q - 0.82) / 0.18, 0, 1);
  const focus = (rise * rise * (3 - 2 * rise)) * fall;
  if (moving()) {
    const zoom = 1 + 0.16 * focus;
    const fx0 = lerp(layout.x, p.x, 0.55 * focus), fy0 = lerp(layout.y, Math.max(p.y, layout.top + 40), 0.55 * focus);
    ctx.translate(fx0, fy0); ctx.scale(zoom, zoom); ctx.translate(-fx0, -fy0);
  }
  return { p, focus };
}

function drawSpotlight({ p, focus }) {
  if (focus <= 0.01) return;
  const r = p.drawSize * 1.1;
  const g = ctx.createRadialGradient(p.x, p.y, r * 0.45, p.x, p.y, Math.max(width, height));
  g.addColorStop(0, 'rgba(4,0,14,0)'); g.addColorStop(0.18, `rgba(4,0,14,${0.45 * focus})`);
  g.addColorStop(1, `rgba(4,0,14,${0.7 * focus})`);
  ctx.fillStyle = g; ctx.fillRect(-width, -height, width * 3, height * 3);
}

/** Transición de entrada: un círculo que se abre desde las ranas. */
function drawIris(layout) {
  const t = 1 - iris / IRIS_TIME, e = t * t * (3 - 2 * t);
  const radius = Math.hypot(width, height) * e;
  ctx.save();
  ctx.fillStyle = '#04141b';
  ctx.beginPath(); ctx.rect(0, 0, width, height);
  ctx.arc(layout.x, layout.y, Math.max(0, radius), 0, Math.PI * 2, true);
  ctx.fill('evenodd');
  ctx.strokeStyle = `rgba(210,246,109,${0.6 * (1 - t)})`; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(layout.x, layout.y, Math.max(0, radius), 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

/** Brillo en el borde de la pantalla por donde llega el peligro. */
function drawDanger(layout) {
  if (!['playing', 'paused'].includes(game.state)) return;
  for (const side of ['left', 'right']) {
    let level = 0;
    for (const e of game.enemies) {
      if (e.side !== side) continue;
      if (e.warning > 0) level = Math.max(level, 0.55 + 0.25 * Math.sin(clock * 16));
      level = Math.max(level, clamp((e.progress - 0.78) / 0.18, 0, 1) * 0.8);
    }
    const boss = game.boss;
    if (boss && boss.hp > 0 && boss.side === side && !boss.blocked && ['telegraph', 'charge'].includes(boss.phase)) {
      level = Math.max(level, 0.35 + 0.25 * Math.sin(clock * 12));
    }
    if (level <= 0.02) continue;
    const w = Math.min(90, width * 0.2), x0 = side === 'left' ? 0 : width;
    const g = ctx.createLinearGradient(x0, 0, side === 'left' ? w : width - w, 0);
    const rgb = boss && boss.side === side && game.stage === 'boss' ? '255,120,90' : '255,150,80';
    g.addColorStop(0, `rgba(${rgb},${0.38 * level})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(side === 'left' ? 0 : width - w, layout.top - 20, w, layout.bottom - layout.top + 60);
  }
}

/** Emisión continua: brasas de racha, aura del jefe y chispas de supercroac cargado. */
const emitters = { combo: 0, boss: 0, charged: 0 };
function emitAmbient(dt, layout) {
  if (game.state !== 'playing') return;
  const pulse = (key, rate, fn) => { emitters[key] += dt * rate; while (emitters[key] >= 1) { emitters[key]--; fn(); } };
  if (game.combo >= 10) {
    const hot = game.combo >= 20;
    pulse('combo', hot ? 16 : 8, () => fx.embers(layout.x + (Math.random() - 0.5) * layout.size * 0.7, layout.y + layout.size * 0.2,
      { rgb: hot ? '255,185,90' : '215,255,110', spread: 10, size: hot ? [2.5, 4.5] : [2, 3.5] }));
  }
  if (game.boss && game.boss.hp > 0) {
    const p = bossScreenPosition(game.boss, layout, clock);
    pulse('boss', game.boss.enraged ? 18 : 9, () => fx.embers(p.x, p.y + p.drawSize * 0.15,
      { rgb: game.boss.enraged ? '255,95,60' : '185,125,255', spread: p.drawSize * 0.32, rise: [25, 70] }));
  }
  if (game.energy >= 100) {
    pulse('charged', 7, () => fx.embers(layout.x + (Math.random() - 0.5) * layout.size * 0.8, layout.y + layout.size * 0.24,
      { rgb: '200,255,150', spread: 6, rise: [40, 90], size: [1.5, 3] }));
  }
}

function landFallen(f) {
  const x = f.x + f.dx, y = f.landingY ?? (f.y + f.dy);
  if (ambient.onPad(x, y)) {
    fx.glows(x, y, { count: 6, rgb: '210,255,190', speed: [15, 60], size: [2, 4], gravity: -20 });
  } else {
    fx.drops(x, y, y + 6, 9);
    fx.ripple(x, y + 6, { radius: 38, life: 0.8, width: 1.8 });
  }
}

function ageEffects(dt, frozen) {
  if (!frozen) {
    for (const key of Object.keys(timers)) {
      if (!freshTimers.has(key)) timers[key] = Math.max(0, timers[key] - dt);
    }
    for (let i = fallen.length - 1; i >= 0; i--) {
      const f = fallen[i];
      f.life -= dt; f.dx += f.vx * dt; f.dy += f.vy * dt; f.vy += 420 * dt; f.rotation += f.spin * dt;
      if (f.life <= 0) { landFallen(f); fallen.splice(i, 1); }
    }
  }
  shake = Math.max(0, shake - dt * 30);
  iris = Math.max(0, iris - dt);
  if (diveT >= 0) {
    const before = diveT;
    diveT += dt;
    // En el chapuzón, Solar y Lunar caen al nenúfar desde lo alto de su salto.
    if (before < DIVE.splash && diveT >= DIVE.splash) timers.cheer = CHEER_DURATION - .31;
    if (diveT >= DIVE.time + .5 || game.state === 'menu') diveT = -1;
  }
  // Cámara lenta en el golpe final al jefe.
  fx.update(timers.victory > 1.5 && moving() ? dt * 0.35 : dt);
  if (toastTime > 0) { toastTime -= dt; if (toastTime <= 0) $('toast')?.classList.remove('show'); }
  if (chapterTime > 0) { chapterTime -= dt; if(chapterTime<=0) $('chapter-banner').classList.remove('show'); }
  flushToasts();
  if (arenaNoteUntil && clock >= arenaNoteUntil) arenaNote();
}

function frame(timestamp) {
  const dt = lastFrame ? Math.min(0.25, Math.max(0, (timestamp - lastFrame) / 1000)) : 0;
  lastFrame = timestamp;
  const running = !['paused','upgrade'].includes(game.state) && !infoOpen;
  const frozen = hitStop > 0;
  if (running) {
    clock += dt;
    ageEffects(dt, frozen);
    const e=game.eclipse;
    const weatherPhase=e?.phase==='story' ? (['reveal','wave'].includes(e.shown)?'eclipse-storm':'eclipse-calm') : game.stage;
    const weather = ambient.update(dt, { phase: game.state === 'menu' ? 'menu' : weatherPhase, wave: game.wave, enraged: Boolean(game.boss?.enraged), won: dawnBloom() });
    if (!game.eclipse && weather === 'thunder') { sound('thunder'); if (moving()) shake = Math.max(shake, 2); }
  }
  if (frozen) hitStop = Math.max(0, hitStop - dt);
  else { game.update(dt * director.timeScale); handleEvents(); runHeldAttacks(dt); }
  if (filmPending && (filmPending.wait -= dt) <= 0) {
    if (game.state === 'won') playFilm(filmPending.id, revealResult); else cancelFilms();
  }
  if (film && (film.t += dt) >= FILMS[film.id].duration) endFilm();
  musicTick();
  syncUI();
  drawResultHero(timestamp);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ambient.prepare(width,height,dpr,sprites.pond);
  const layout = scene();
  let shell, shellOrigin;
  ctx.save();
  if(game.eclipse){
    shell=game.eclipseShell||{side:'left',hp:1,phase:'vulnerable',phaseTime:0,phaseDuration:1,blocked:true};
    shellOrigin=bossScreenPosition(shell,layout,clock);
    const geometry=eclipseGeometry(layout,shellOrigin);
    const shot=eclipseShot(game.eclipse,geometry,{moving:moving(),source:shellOrigin,clock});
    director.update(running ? dt : 0,{e:game.eclipse,g:geometry,s:shot,layout,moving:moving()});
    freeze(director.takeFreeze());
    if (shot.camera.zoom>1.001) {
      const cam=shot.camera;
      ctx.translate(cam.x,cam.y);ctx.scale(cam.zoom,cam.zoom);ctx.translate(-cam.x,-cam.y);
    }
    director.applyCamera(ctx,layout);
  } else {
    director.update(0,null);
    if (diveT >= 0 && diveT < DIVE.time) {
      const pad = ambient.pad(), zoom = diveZoom(diveT);
      ctx.translate(pad.x, pad.y); ctx.scale(zoom, zoom); ctx.translate(-pad.x, -pad.y);
    }
  }
  const duelBoss=game.stage==='boss'&&!game.eclipse&&game.boss?.phase!=='defeated'?game.boss:null;
  duel.update(running ? dt : 0,{boss:duelBoss,layout,clock,moving:moving(),img:sprites.royal});
  freeze(duel.takeFreeze());
  if(duelBoss&&duelBoss.phase!=='intro')duel.applyCamera(ctx,layout);
  drawBackground();
  if (running&&!game.eclipse) emitAmbient(dt, layout);
  ctx.save();
  if (!moving()) shake = 0;
  if (shake > 0) ctx.translate(Math.sin(clock * 73) * shake, Math.cos(clock * 67) * shake * 0.55);
  if (fx.punch > 0 && moving()) {
    const s = 1 + fx.punch * 0.035;
    ctx.translate(layout.x, layout.y); ctx.scale(s, s); ctx.translate(-layout.x, -layout.y);
  }
  const intro = game.boss?.phase==='intro' && cinematic() ? introCamera(layout) : null;
  fx.drawWater(ctx);
  if(!game.eclipse)drawArenaAccents(ctx,layout,{clock,phase:game.state==='menu'?'menu':game.stage,wave:game.wave,combo:game.combo,energy:game.energy,shield:game.shield,reach:game.reach,boss:game.boss});
  if(game.eclipse){
    drawEclipse(ctx,game.eclipse,layout,sprites,{clock,moving:moving(),cache:ambient.cache,source:shellOrigin,director,
      drawOriginal(alpha,side,dy=0){
        ctx.save();ctx.globalAlpha*=alpha;ctx.translate(0,dy);
        // Cuando Don Zumbón renace, las ranas se asustan (cara de sorpresa y temblor).
        const e=game.eclipse, scared=e.phase==='story'&&e.t>=3.3&&e.t<4.85;
        const activity={...frogActivity(),alarm:scared?1:0};
        if(game.eclipse.phase==='story'&&game.eclipse.t<STRIKE_DURATION&&game.eclipseStrike){
          for(const [key,prop] of [['left','waveStrikeLeft'],['right','waveStrikeRight']]){
            const then=game.eclipseStrike[key], now=then+game.eclipse.t;
            if(then!==null&&now<STRIKE_DURATION)activity[prop]=now;
          }
        }
        drawFrogTeam(ctx,layout,activity,sprites.actions,sprites.guard,side?{side}:{});
        ctx.restore();
      },
      drawShell(alpha,pose){
        if(alpha<.005)return;
        ctx.save();ctx.translate(pose.x,pose.y);ctx.rotate(pose.turn);ctx.scale(1,pose.flatten);ctx.translate(-shellOrigin.x,-shellOrigin.y);ctx.globalAlpha=alpha;
        drawBoss(ctx,shell,layout,{clock,atlas:sprites.enemies,royal:sprites.royal,quiet:true});ctx.restore();
      },
      drawTrueFallback(alpha,pose){
        ctx.save();ctx.globalAlpha=alpha;
        const proxy={side:'left',hp:game.eclipse.hp||1,phase:'recover',enraged:true,phaseTime:.45,phaseDuration:.8};
        const p=bossScreenPosition(proxy,layout,clock);
        ctx.translate(pose.x-p.x,pose.y-p.y-p.drawSize*.26);
        drawBoss(ctx,proxy,layout,{clock,atlas:sprites.enemies,royal:sprites.royal,quiet:true});ctx.restore();
      }
    });
  } else if (layout.pondStage && diveT >= 0 && diveT < DIVE.splash) {
    // Zambullida: las ranas grandes del menú saltan y se alejan hasta su sitio en el nenúfar.
    drawFrogTeam(ctx,diveLayout(diveT,layout),{clock,state:'menu',super:SUPER_DURATION-diveT},sprites.actions,sprites.guard);
  } else if (layout.pondStage) {
    drawFallen(layout);
    paintFrogAura(layout);
    drawPondActors(ctx,layout,frogActivity(),game.enemies,sprites,{
      reach:game.reach,reducedMotion:!moving(),frogOpacity:frogOpacity()
    });
    if (diveT >= 0) drawDiveWater(ctx, diveT, ambient.pad());
  } else {
    if (game.state !== 'menu') {
      drawFallen(layout);
      if(game.boss){
        duel.drawBehind(ctx,clock);
        drawBoss(ctx,game.boss,layout,{clock,atlas:sprites.enemies,royal:sprites.royal,look:duel.look(clock),paint:duel.paint});
      }
      for (const enemy of game.enemies) drawEnemy(enemy,layout);
    }
    drawFrogs(layout);
  }
  if (intro) drawSpotlight(intro);
  duel.drawFront(ctx, clock);
  fx.draw(ctx, layout);
  ctx.restore();
  ctx.restore();
  // Juncos y hojas en primer plano (por detrás de los botones), salvo en el Eclipse.
  if (!game.eclipse && (game.state === 'menu' || game.stage === 'waves' || game.stage === 'boss'))
    ambient.drawForeground(ctx, clock, { left: sprites.frontLeft, right: sprites.frontRight }, { calm: !moving(), zoom: diveT >= 0 ? diveZoom(diveT) : 1 });
  ambient.drawWeather(ctx, clock, !moving());
  if (game.eclipse) director.drawGrade(ctx, width, height);
  else duel.drawGrade(ctx, width, height);
  // Viñeta de los duelos con Don Zumbón (CSS, sin coste de dibujo en el lienzo).
  const grade=game.eclipse ? (director.dawn>.3?'dawn':'eclipse') : duelBoss&&duelBoss.phase!=='intro' ? (duelBoss.enraged?'rage':'duel') : '';
  if(document.body.dataset.bossGrade!==grade)document.body.dataset.bossGrade=grade;
  drawDanger(layout);
  fx.drawFlash(ctx, width, height, !moving());
  if (iris > 0) drawIris(layout);
  if (diveT >= 0) drawDiveVeil(ctx, diveT, width, height);
  if (film) drawFilm(ctx, filmFrame(FILMS[film.id], film.t, { moving: moving() }), filmImages, { width, height, moving: moving() });
  freshTimers.clear();
  requestAnimationFrame(frame);
}

Object.defineProperty(window, 'charca', {
  configurable: false,
  get: () => Object.freeze({ ...game.snapshot(), best, soundOn, audioStatus:soundState(), music:phoneAudio ? phoneAudio.requested : tracks.failed ? 'sintetizada' : tracks.playing?.key ?? null, audioEffects:phoneAudio?.buffered.status ?? 'desktop', assetsLoaded: Object.keys(sprites),
    film: film ? { id: film.id, t: film.t } : filmPending ? { id: 'pending' } : null, filmImages: Object.keys(filmImages) })
});
phoneAudio?.setup();
setSoundUI(); setDifficultyUI(); updateProfileUI(); syncUI(); requestAnimationFrame(frame);

// Offline play once the page has loaded over HTTPS (or localhost). Never on file://.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
