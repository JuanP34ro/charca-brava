/**
 * Charca Brava · dirección del combate final contra Don Zumbón (Eclipse).
 *
 * Solo presentación: cámara, cámara lenta del golpe final, partículas pesadas
 * (chispas, escombros de caparazón, gotas, energía), el eclipse del cielo con su
 * corona y sus rayos, la luz de contorno del jefe y la gradación de color.
 * No cambia reglas ni tiempos: la cámara lenta solo actúa en el golpe final,
 * cuando ya no hay nada que pulsar.
 *
 * Rendimiento (Safari/iPhone): sin shadowBlur ni filtros; los brillos usan
 * texturas precalculadas y mezcla aditiva, y las siluetas se calculan una vez.
 */
import { glowSprite } from './fx.mjs?v=blade-1';
import { crossPlan, forecastSolar } from './duel-actors.mjs?v=duelo-11';
/** Número fijo entre 0 y 1 para cada semilla: los destellos cambian de sitio sin parpadear al azar. */
const hash = k => { const n = Math.sin(k * 12.9898) * 43758.5453; return n - Math.floor(n); };

const TAU = Math.PI * 2;
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const mix = (a, b, t) => a + (b - a) * t;
const ease = n => { const p = clamp(n); return p * p * (3 - 2 * p); };
const easeOut = n => 1 - (1 - clamp(n)) ** 3;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = list => list[Math.floor(Math.random() * list.length)];
const rgba = (rgb, a) => 'rgba(' + rgb + ',' + clamp(a) + ')';

export const COLORS = Object.freeze({
  violet: '204,150,255', gold: '255,214,120', crimson: '255,96,150', pearl: '236,250,255',
  solar: '255,196,96', lunar: '110,226,255', white: '255,255,255', dawn: '255,214,160'
});
const SHELL = ['#7c3fb3', '#a45be0', '#5a2a86', '#e3b04b', '#c58cf0'];

// ───────── siluetas de los dibujos (se calculan una sola vez) ─────────
const silhouettes = new WeakMap();
/** Silueta del dibujo rellena de un color: para destellos y luz de contorno. */
export function silhouette(img, rgb) {
  if (!(img?.naturalWidth > 0)) return null;
  let byColor = silhouettes.get(img);
  if (!byColor) { byColor = new Map(); silhouettes.set(img, byColor); }
  let canvas = byColor.get(rgb);
  if (canvas) return canvas;
  canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
  const c = canvas.getContext('2d');
  c.drawImage(img, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = 'rgb(' + rgb + ')'; c.fillRect(0, 0, canvas.width, canvas.height);
  byColor.set(rgb, canvas);
  return canvas;
}

/**
 * Don Zumbón derrotado (tools/montar_zumbon.py): 880×655, 1,5 px por px de eclipse-beetle.webp (590 px de
 * ancho = el tamaño del jefe). `crown`: dónde llevaba la corona, encima de la cabeza.
 */
export const DEFEATED_RIG = Object.freeze({ width: 880, height: 655, unit: 1.5, base: 590, crown: [500, 186] });
/** Tamaño y punto de la corona del dibujo derrotado para un jefe de ancho `size`, respecto al centro del dibujo. */
export function defeatedFrame(size) {
  const R = DEFEATED_RIG, k = size / R.base / R.unit;
  const w = R.width * k, h = R.height * k * 0.91;
  return { w, h, crown: { x: (R.crown[0] - R.width / 2) * k, y: (R.crown[1] - R.height / 2) * k * 0.91 }, crownW: size * 0.19 };
}

// ───────── director ─────────
export class BossDirector {
  constructor() { this.reset(); this.hudBottom = 0; this.controlsTop = 0; }

  reset() {
    this.queue = [];
    this.parts = [];
    this.rings = [];
    this.arcs = [];
    this.shake = 0;
    this.punch = 0; this.punchAt = null;
    this.flash = 0; this.flashMax = 1; this.flashRgb = '255,255,255';
    this.freezeRequest = 0;
    this.hit = 0; this.hitRgb = COLORS.white;
    this.knock = { x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0 };
    this.squash = 0;
    this.finisher = null;
    this.dawn = 0;
    this.ting = 0;
    this.time = 0;
    this.camera = { ax: 0, ay: 0, zoom: 1, x: 0, y: 0 };
    this.view = null;
    this.lastBoss = null;
    this.lastCue = '';
    this.inflow = 0;
  }

  /** Copia los eventos del combate final para reaccionar con la geometría del fotograma. */
  observe(events) {
    for (const event of events) {
      if (event.type.startsWith('eclipse') || (event.type === 'bossDefeated' && event.eclipse)) this.queue.push(event);
    }
    return events;
  }

  /** Cámara lenta solo durante el golpe final (no hay entradas que esperar). */
  get timeScale() { return this.finisher && this.finisher.t < 1.45 ? 0.24 : 1; }

  /** Congelado breve que pide el último impacto; game.mjs lo aplica con su propio «hit-stop». */
  takeFreeze() { const f = this.freezeRequest; this.freezeRequest = 0; return f; }

  get active() { return Boolean(this.view); }

  // ───────── emisores ─────────
  add(p) { this.parts.push(p); if (this.parts.length > 420) this.parts.splice(0, this.parts.length - 420); }

  sparks(x, y, { n = 12, rgb = COLORS.gold, speed = [180, 520], dir = 0, spread = TAU, life = [0.25, 0.55], width = 2.4, gravity = 420 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = dir + (Math.random() - 0.5) * spread, v = rand(...speed), l = rand(...life);
      this.add({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: l, total: l, rgb, width, g: gravity, drag: 2.2 });
    }
  }

  shards(x, y, { n = 10, colors = SHELL, speed = [160, 420], dir = -Math.PI / 2, spread = 2.6, size = [4, 9], floor = Infinity, gravity = 980 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = dir + (Math.random() - 0.5) * spread, v = rand(...speed), l = rand(0.9, 1.6);
      this.add({ kind: 'shard', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: l, total: l, color: pick(colors),
        size: rand(...size), rot: rand(0, TAU), spin: rand(-14, 14), g: gravity, floor: floor + rand(-6, 10), drag: 0.4,
        shape: Math.floor(rand(0, 3)) });
    }
  }

  motes(x, y, { n = 10, rgb = COLORS.violet, speed = [30, 160], size = [3, 8], life = [0.5, 1.1], gravity = -40, spread = TAU, dir = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = dir + (Math.random() - 0.5) * spread, v = rand(...speed), l = rand(...life);
      this.add({ kind: 'mote', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: l, total: l, rgb, size: rand(...size), g: gravity, drag: 1.6 });
    }
  }

  drops(x, y, floor, { n = 16, speed = [160, 460], spread = 1.3 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * spread, v = rand(...speed), l = 2;
      this.add({ kind: 'drop', x: x + rand(-8, 8), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: l, total: l,
        size: rand(1.6, 3.6), g: 1100, floor: floor + rand(-4, 8), drag: 0.2 });
    }
  }

  /** Partículas que confluyen en un punto: la energía que reúne el jefe. */
  gather(tx, ty, radius, rgb = COLORS.violet, n = 1) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), r = radius * rand(0.7, 1.25), l = rand(0.35, 0.6);
      this.add({ kind: 'gather', x: tx + Math.cos(a) * r, y: ty + Math.sin(a) * r * 0.8, sx: tx + Math.cos(a) * r, sy: ty + Math.sin(a) * r * 0.8,
        tx, ty, swirl: rand(-1.2, 1.2), life: l, total: l, rgb, size: rand(2, 4.5) });
    }
  }

  ring(x, y, { r0 = 10, r1 = 160, life = 0.5, rgb = COLORS.white, width = 6, aspect = 0.42, alpha = 0.9 } = {}) {
    this.rings.push({ x, y, r0, r1, life, total: life, rgb, width, aspect, alpha });
    if (this.rings.length > 24) this.rings.shift();
  }

  slashArc(x, y, { r = 60, from = -2.4, to = -0.6, rgb = COLORS.gold, life = 0.24, width = 14 } = {}) {
    this.arcs.push({ x, y, r, from, to, rgb, life, total: life, width });
    if (this.arcs.length > 10) this.arcs.shift();
  }

  impulse({ shake = 0, flash = 0, flashRgb = '255,255,255', punch = 0, at = null, freeze = 0 } = {}) {
    if (!this.motion) { flash *= 0.35; shake = 0; punch = 0; }
    this.shake = Math.max(this.shake, shake);
    if (flash >= this.flash) { this.flash = flash; this.flashMax = Math.max(0.001, flash); this.flashRgb = flashRgb; }
    if (punch > this.punch) { this.punch = punch; this.punchAt = at; }
    this.freezeRequest = Math.max(this.freezeRequest, freeze);
  }

  hitBoss(power = 1, rgb = COLORS.white) {
    this.hit = Math.max(this.hit, power); this.hitRgb = rgb;
    if (!this.motion) return;
    this.knock.vy -= 260 * power; this.knock.vr += (Math.random() < 0.5 ? -1 : 1) * 1.6 * power;
    this.squash = Math.max(this.squash, 0.9 * power);
  }

  // ───────── reacciones a eventos ─────────
  react(event, v) {
    const { e, g, s } = v;
    const size = g.size, b = s.boss;
    const chest = { x: b.x, y: b.y - b.size * 0.24 };
    switch (event.type) {
      case 'eclipseStory': {
        this.lastCue = event.cue;
        if (event.cue === 'fall') {
          this.parts.length = 0; this.rings.length = 0; this.finisher = null; this.dawn = 0;
          this.ring(g.fall.x, g.fall.y, { r0: 10, r1: size * 0.6, life: 0.6, rgb: '200,240,220', width: 5, aspect: 0.3 });
          this.motes(g.fall.x, g.fall.y - 6, { n: 10, rgb: '190,220,210', speed: [30, 120], gravity: 40 });
        }
        if (event.cue === 'crown') this.sparks(g.fall.x, g.fall.y - size * 0.2, { n: 10, rgb: COLORS.gold, speed: [80, 260], gravity: 300 });
        if (event.cue === 'reveal') {
          const at = { x: g.rear.x, y: g.rear.y - size * 0.35 };
          this.ring(at.x, at.y, { r0: 20, r1: size * 1.6, life: 0.9, rgb: COLORS.violet, width: 14, aspect: 0.55 });
          this.motes(at.x, at.y, { n: 26, rgb: COLORS.violet, speed: [60, 260], size: [3, 7] });
          this.impulse({ flash: 0.45, flashRgb: '190,120,255', shake: 7 });
        }
        if (event.cue === 'wave') {
          for (const a of [g.left, g.right]) this.sparks(a.x, a.y - size * 0.2, { n: 16, rgb: pick([COLORS.crimson, COLORS.violet]), speed: [140, 420] });
          this.ring(g.x, g.y - size * 0.1, { r0: 30, r1: size * 1.4, life: 0.7, rgb: COLORS.violet, width: 16, aspect: 0.3 });
          this.motes(g.x, g.y - size * 0.15, { n: 20, rgb: COLORS.violet, speed: [60, 260] });
          this.impulse({ flash: 0.3, flashRgb: '190,110,255', shake: 9, freeze: 0.06 });
        }
        if (event.cue === 'rebirth') {
          for (const [a, rgb] of [[g.left, COLORS.solar], [g.right, COLORS.lunar]]) {
            this.ring(a.x, a.y, { r0: 8, r1: size * 0.7, life: 0.8, rgb, width: 10, aspect: 0.3 });
            this.motes(a.x, a.y - size * 0.2, { n: 18, rgb, speed: [40, 200], gravity: -120 });
          }
          this.impulse({ flash: 0.28, flashRgb: '255,246,220', shake: 4 });
        }
        break;
      }
      case 'eclipseReady':
        this.parts = this.parts.filter(p => p.kind === 'drop');
        this.rings.length = 0; this.finisher = null; this.dawn = 0; this.hit = 0;
        this.ring(chest.x, chest.y, { r0: b.size * 0.2, r1: b.size * 0.9, life: 0.6, rgb: COLORS.violet, width: 10, aspect: 0.6 });
        break;
      case 'eclipseWindow': {
        // El «anillo de diamante»: el borde del eclipse destella en dorado.
        this.ting = 1;
        const sky = this.skyDisc(v);
        if (sky) this.motes(sky.x + Math.cos(-0.75) * sky.r, sky.y + Math.sin(-0.75) * sky.r, { n: 8, rgb: COLORS.gold, speed: [20, 90], gravity: 0 });
        this.impulse({ flash: 0.12, flashRgb: '255,220,140' });
        break;
      }
      case 'eclipseBlade': {
        const a = event.side === 'left' ? g.left : g.right, sign = event.side === 'left' ? 1 : -1;
        const rgb = event.side === 'left' ? COLORS.solar : COLORS.lunar;
        this.slashArc(a.x + sign * size * 0.05, a.y - size * 0.24, {
          r: size * 0.26, rgb, from: sign > 0 ? -2.5 : -0.64, to: sign > 0 ? -0.5 : -2.64, width: size * 0.045
        });
        this.sparks(a.x + sign * size * 0.16, a.y - size * 0.3, { n: 5, rgb, speed: [90, 240], dir: -Math.PI / 2 + sign * 0.6, spread: 1.2, gravity: 200 });
        break;
      }
      case 'eclipseCross': {
        const at = crossPlan(g, e.contactAt).point;
        this.cross(at, size);
        break;
      }
      case 'eclipseCounter': {
        if (event.move === 'dive') {
          const at = forecastSolar(e, g);
          this.clash(at, size);
        } else {
          this.blast(s.impact, size, b);
        }
        if (event.hp <= 0) this.beginFinisher(v, event.move);
        break;
      }
      case 'eclipseMiss': {
        if (event.move === 'dive') {
          const d = this.lastBoss?.dive;
          const at = d ? d.shadow : { x: g.left.x, y: g.left.y };
          this.splash(at.x, at.y, size, 1);
          this.shards(at.x, at.y - 4, { n: 8, colors: ['#3f8a4e', '#62b66c', '#2a5c38'], speed: [120, 300], floor: at.y, size: [3, 6] });
          this.impulse({ shake: 10, flash: 0.22, flashRgb: '255,120,150', freeze: 0.06 });
        } else {
          this.ring(g.x, g.y - size * 0.05, { r0: size * 0.15, r1: size * 1.1, life: 0.55, rgb: COLORS.crimson, width: 18, aspect: 0.32 });
          this.sparks(g.x, g.y - size * 0.2, { n: 22, rgb: COLORS.crimson, speed: [160, 460] });
          this.motes(g.x, g.y - size * 0.15, { n: 14, rgb: '200,90,255', speed: [60, 220] });
          this.impulse({ shake: 9, flash: 0.26, flashRgb: '255,90,150', freeze: 0.05 });
        }
        break;
      }
    }
  }

  /** Las dos espadas se cruzan: destello en X con los colores de Solar y Lunar. */
  cross(at, size) {
    this.slashArc(at.x - size * 0.05, at.y + size * 0.1, { r: size * 0.24, from: -2.3, to: -0.7, rgb: COLORS.solar, life: 0.24, width: size * 0.05 });
    this.slashArc(at.x + size * 0.05, at.y + size * 0.1, { r: size * 0.24, from: -0.84, to: -2.44, rgb: COLORS.lunar, life: 0.24, width: size * 0.05 });
    this.sparks(at.x, at.y, { n: 12, rgb: COLORS.solar, speed: [200, 520], gravity: 300 });
    this.sparks(at.x, at.y, { n: 12, rgb: COLORS.lunar, speed: [200, 520], gravity: 300 });
    this.ring(at.x, at.y, { r0: 6, r1: size * 0.55, life: 0.35, rgb: COLORS.pearl, width: 7, aspect: 0.7 });
    this.impulse({ shake: 5, flash: 0.1, flashRgb: '236,250,255', punch: 0.5, at, freeze: 0.045 });
  }

  /** El cuerno choca con la espada de Solar. */
  clash(at, size) {
    this.sparks(at.x, at.y, { n: 30, rgb: COLORS.gold, speed: [220, 720], width: 2.8, life: [0.3, 0.7] });
    this.sparks(at.x, at.y, { n: 10, rgb: COLORS.white, speed: [300, 800], width: 2, life: [0.15, 0.3], gravity: 0 });
    this.shards(at.x, at.y, { n: 6, colors: ['#ffd66b', '#e3a83a', '#fff1b0'], speed: [180, 380], size: [3, 6] });
    this.ring(at.x, at.y, { r0: 8, r1: size * 0.75, life: 0.42, rgb: COLORS.gold, width: 9, aspect: 0.75 });
    this.ring(at.x, at.y, { r0: 4, r1: size * 0.4, life: 0.25, rgb: COLORS.white, width: 5, aspect: 0.75 });
    this.motes(at.x, at.y, { n: 12, rgb: COLORS.gold, speed: [60, 260] });
    this.hit = Math.max(this.hit, 0.6); this.hitRgb = COLORS.white;
    this.impulse({ shake: 11, flash: 0.18, flashRgb: '255,236,180', punch: 1, at, freeze: 0.09 });
  }

  /** La onda devuelta revienta contra el pecho del jefe. */
  blast(at, size, b) {
    this.sparks(at.x, at.y, { n: 34, rgb: COLORS.gold, speed: [240, 760], width: 3, life: [0.3, 0.75] });
    this.sparks(at.x, at.y, { n: 14, rgb: COLORS.pearl, speed: [300, 900], width: 2, life: [0.15, 0.35], gravity: 0 });
    this.shards(at.x, at.y, { n: 16, speed: [200, 520], spread: 3.6, floor: b.shadowY + size * 0.05 });
    this.motes(at.x, at.y, { n: 18, rgb: '214,160,255', speed: [80, 320], size: [4, 10] });
    this.ring(at.x, at.y, { r0: 12, r1: size * 1.05, life: 0.5, rgb: COLORS.gold, width: 14, aspect: 0.62 });
    this.ring(at.x, at.y, { r0: 6, r1: size * 0.6, life: 0.3, rgb: COLORS.white, width: 6, aspect: 0.62 });
    this.hitBoss(0.7, COLORS.white);
    this.impulse({ shake: 12, flash: 0.2, flashRgb: '255,240,205', punch: 1, at, freeze: 0.08 });
  }

  /** Salpicadura grande: columna de agua, gotas y ondas. */
  splash(x, y, size, power = 1) {
    this.drops(x, y, y, { n: Math.round(26 * power), speed: [200 * power, 560 * power] });
    this.motes(x, y - 6, { n: 10, rgb: '190,240,255', speed: [40, 160], gravity: 160, size: [3, 6] });
    this.ring(x, y, { r0: 6, r1: size * 0.7 * power, life: 0.7, rgb: '190,240,255', width: 6, aspect: 0.26 });
    this.ring(x, y, { r0: 4, r1: size * 0.45 * power, life: 0.9, rgb: '150,220,255', width: 3, aspect: 0.26 });
  }

  // ───────── golpe final ─────────
  beginFinisher(v, move) {
    const boss = this.lastBoss;
    const { g, s } = v;
    const b = s.boss;
    const dive = move === 'dive' && boss?.dive;
    const center = dive ? { x: boss.dive.horn.x + boss.dive.w * 0.45, y: boss.dive.horn.y - boss.dive.h * 0.35 }
      : { x: b.x, y: b.y - b.size * 0.28 };
    // El picado vencido sale despedido hacia el centro del cielo antes de estallar.
    const sky = { x: g.x + (dive ? g.size * 0.04 : 0), y: Math.max((this.hudBottom || 0) + (dive ? boss.dive.h * 0.55 : b.size * 0.3), b.y - b.size * 0.3) };
    this.finisher = {
      t: 0, move, center, start: { ...center }, sky, size: dive ? boss.dive.w : b.size, front: b.size, boss: boss ? { ...boss } : null,
      water: { x: center.x + (dive ? g.size * 0.1 : 0), y: g.pad.y - g.pad.ry * 0.62 },
      crownFrom: { x: sky.x + g.size * 0.08, y: sky.y - g.size * 0.2 },
      crownTo: { x: g.x, y: g.y - g.size * 0.02 },
      floor: g.y, burst: false, landed: false, crowned: false
    };
    this.impulse({ flash: 0.5, flashRgb: '255,255,255', shake: 14, punch: 1, at: center, freeze: 0.12 });
    this.ring(center.x, center.y, { r0: 10, r1: g.size * 1.5, life: 0.8, rgb: COLORS.white, width: 16, aspect: 0.7 });
  }

  updateFinisher(dt, v) {
    const f = this.finisher;
    if (!f) return;
    f.t += dt;
    const { g } = v, size = g.size;
    const lift = easeOut(f.t / 0.7);
    f.center = { x: mix(f.start.x, f.sky.x, lift), y: mix(f.start.y, f.sky.y, lift) };
    if (f.t < 1.3) {
      // Grietas de luz: chispas que escapan mientras el jefe tiembla.
      this.inflow += dt * 40;
      while (this.inflow >= 1) {
        this.inflow--;
        this.sparks(f.center.x + rand(-1, 1) * f.size * 0.25, f.center.y + rand(-1, 1) * f.size * 0.15,
          { n: 1, rgb: Math.random() < 0.5 ? COLORS.gold : COLORS.white, speed: [200, 520], gravity: 0, life: [0.2, 0.4] });
      }
    }
    if (!f.burst && f.t >= 1.3) {
      f.burst = true;
      const c = f.center;
      this.impulse({ flash: 0.8, flashRgb: '255,250,235', shake: 16, punch: 1, at: c, freeze: 0.1 });
      for (let k = 0; k < 3; k++) this.ring(c.x, c.y, { r0: 20 + k * 30, r1: size * (1.6 + k * 0.7), life: 0.8 + k * 0.25, rgb: k ? COLORS.gold : COLORS.white, width: 22 - k * 5, aspect: 0.62 });
      this.sparks(c.x, c.y, { n: 60, rgb: COLORS.gold, speed: [300, 1000], width: 3.2, life: [0.4, 1] });
      this.sparks(c.x, c.y, { n: 24, rgb: COLORS.white, speed: [400, 1200], width: 2.2, life: [0.2, 0.5], gravity: 0 });
      this.shards(c.x, c.y, { n: 34, speed: [260, 720], spread: TAU, size: [4, 11], floor: f.floor + size * 0.1 });
      this.motes(c.x, c.y, { n: 40, rgb: '220,170,255', speed: [80, 420], size: [4, 12], life: [0.8, 1.6] });
    }
    if (f.burst && !f.landed && f.t >= 2.05) {
      f.landed = true;
      this.splash(f.water.x, f.water.y, size, 1.5);
      this.impulse({ shake: 8 });
    }
    if (f.burst && !f.crowned && f.t >= 2.55) {
      f.crowned = true;
      const c = f.crownTo;
      this.ring(c.x, c.y, { r0: 6, r1: size * 0.5, life: 0.6, rgb: COLORS.gold, width: 6, aspect: 0.3 });
      this.motes(c.x, c.y - 8, { n: 16, rgb: COLORS.gold, speed: [30, 160], gravity: -60 });
      this.ting = 1;
    }
    this.dawn = f.burst ? clamp(this.dawn + dt / 2.4) : 0;
  }

  // ───────── actualización por fotograma ─────────
  /** `v` = { e, g, s, layout, moving }. Devuelve nada; deja la cámara lista. */
  update(dt, v) {
    this.view = v;
    this.motion = v ? v.moving : true;
    if (!v) { this.queue.length = 0; return; }
    for (const event of this.queue.splice(0)) this.react(event, v);
    this.time += dt;
    this.updateFinisher(dt, v);
    const { e, g, s } = v;
    // Energía que el jefe reúne antes de lanzar la onda.
    if (e.phase === 'charge' && e.move === 'wave' && this.motion) {
      const p = clamp(e.t / e.duration), o = s.origin;
      this.inflow += dt * (10 + 40 * p);
      while (this.inflow >= 1) { this.inflow--; this.gather(o.x, o.y, g.size * (0.32 + 0.18 * (1 - p)), e.enraged ? COLORS.crimson : COLORS.violet); }
    } else if (!this.finisher) this.inflow = 0;
    if (e.enraged && this.motion && !this.finisher && s.boss.alpha > 0.5 && Math.random() < dt * 16) {
      const b = s.boss;
      this.motes(b.x + rand(-0.4, 0.4) * b.size, b.y - b.size * rand(0.1, 0.45), { n: 1, rgb: pick([COLORS.crimson, '200,90,255']), speed: [10, 40], gravity: -90, size: [3, 7], life: [0.6, 1.1] });
    }
    this.stepParts(dt);
    this.camera = this.frame(v);
  }

  /** Física de partículas, anillos, tajos, muelle del retroceso y caídas de intensidad. */
  stepParts(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      if (p.kind === 'gather') {
        const q = easeOut(1 - p.life / p.total), a = p.swirl * (1 - q);
        const dx = p.sx - p.tx, dy = p.sy - p.ty;
        p.x = p.tx + (dx * Math.cos(a) - dy * Math.sin(a)) * (1 - q);
        p.y = p.ty + (dx * Math.sin(a) + dy * Math.cos(a)) * (1 - q);
        continue;
      }
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag; p.vy = p.vy * drag + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'shard') {
        p.rot += p.spin * dt;
        if (p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -0.32; p.vx *= 0.55; p.spin *= 0.5; }
      }
      if (p.kind === 'drop' && p.y > p.floor && p.vy > 0) {
        if (p.size > 2.4 && this.rings.length < 20) this.ring(p.x, p.floor, { r0: 2, r1: 12 + p.size * 3, life: 0.45, rgb: '190,240,255', width: 1.4, aspect: 0.3, alpha: 0.6 });
        this.parts.splice(i, 1);
      }
    }
    for (const list of [this.rings, this.arcs]) {
      for (let i = list.length - 1; i >= 0; i--) { list[i].life -= dt; if (list[i].life <= 0) list.splice(i, 1); }
    }
    // Muelle del retroceso del jefe
    const k = this.knock;
    k.vx += (-k.x * 140 - k.vx * 14) * dt; k.vy += (-k.y * 140 - k.vy * 14) * dt; k.vr += (-k.r * 140 - k.vr * 12) * dt;
    k.x += k.vx * dt; k.y += k.vy * dt; k.r += k.vr * dt;
    this.hit = Math.max(0, this.hit - dt * 5);
    this.squash = Math.max(0, this.squash - dt * 4);
    this.ting = Math.max(0, this.ting - dt * 2.2);
    this.shake = Math.max(0, this.shake - dt * 34);
    this.punch = Math.max(0, this.punch - dt * 3.2);
    this.flash = Math.max(0, this.flash - dt * 2.6 * Math.max(0.6, this.flashMax));
  }

  /** Encuadre: llena la pantalla con el duelo, se acerca al cargar y golpea en los impactos. */
  frame(v) {
    const { e, g, s, layout } = v;
    const cam = { ax: g.x, ay: 0, zoom: 1, x: 0, y: 0 };
    if (!this.motion || !layout) return cam;
    const b = s.boss;
    const top = Math.max(this.hudBottom || 0, b.shadowY - b.altitude - b.size * 0.6);
    const bottom = g.pad.y + g.pad.ry * 1.1;
    const room = (this.controlsTop || layout.height) - 8 - top;
    let zoom = clamp(Math.min(room / Math.max(1, bottom - top), layout.width * 0.99 / Math.max(1, b.size)), 1, 1.14);
    cam.ay = top;
    if (s.story) zoom = 1;
    // Anticipación: la cámara se acerca mientras el jefe carga.
    if (!s.story && e.phase === 'charge') zoom += 0.045 * ease(e.t / e.duration);
    if (!s.story && e.phase === 'window') zoom += 0.045 * (1 - ease(e.t / e.duration) * 0.4);
    // Nunca recortar las alas: el dibujo ocupa b.size de ancho (y un 6 % más al aletear).
    if (b.alpha > 0.3) zoom = Math.min(zoom, Math.max(1, layout.width * 0.97 / Math.max(1, b.size * 1.06)));
    const f = this.finisher;
    if (f) {
      const inQ = ease(f.t / 0.5) * (1 - ease((f.t - 1.35) / 1.4));
      zoom = mix(zoom, 1.26, inQ);
      cam.ax = mix(cam.ax, f.center.x, inQ); cam.ay = mix(cam.ay, f.center.y, inQ);
    }
    if (this.punch > 0 && this.punchAt) {
      const q = this.punch * this.punch;
      zoom += 0.06 * q;
      cam.ax = mix(cam.ax, this.punchAt.x, 0.5 * q); cam.ay = mix(cam.ay, this.punchAt.y, 0.5 * q);
    }
    cam.zoom = zoom;
    if (this.shake > 0) {
      const t = this.time;
      cam.x = Math.sin(t * 71) * this.shake * 0.8; cam.y = Math.cos(t * 59) * this.shake * 0.6;
    }
    return cam;
  }

  /** Aplica la cámara: escala alrededor del ancla (dentro de la pantalla) y sacude. */
  applyCamera(ctx, layout) {
    const c = this.camera;
    if (!c || !this.view) return;
    const W = layout.width, H = layout.height;
    const ax = clamp(c.ax, W * 0.1, W * 0.9), ay = clamp(c.ay, H * 0.1, H * 0.9);
    let z = c.zoom;
    // Con sacudida, un poco más de zoom para que el fondo nunca deje bordes.
    if (c.x || c.y) z = Math.max(z, 1 + 1.05 * Math.max(Math.abs(c.x) / Math.min(ax, W - ax), Math.abs(c.y) / Math.min(ay, H - ay)));
    if (z <= 1.0005 && !c.x && !c.y) return;
    ctx.translate(ax + c.x, ay + c.y); ctx.scale(z, z); ctx.translate(-ax, -ay);
  }

  /** Cómo se ve el jefe volador en este instante (pose extra, destellos, color). */
  bossLook(e, s, clock) {
    const m = this.motion, size = s.boss?.size || 300;
    const p = clamp(e.t / Math.max(0.001, e.duration));
    let dy = 0, rot = 0, sx = 1, sy = 1;
    let rim = e.enraged ? COLORS.crimson : COLORS.violet, rimA = 0.55;
    let eye = e.enraged ? '255,80,110' : COLORS.gold, eyeA = 0.45 + 0.15 * Math.sin(clock * 5);
    let flap = e.enraged ? 7.5 : 5.5;
    if (!s.story && e.phase === 'charge') {
      // Anticipación: se echa hacia atrás y se estira antes de atacar.
      const q = ease(p);
      if (e.move === 'wave') { dy = -0.05 * q; rot = -0.05 * q; sx = 1 - 0.035 * q; sy = 1 + 0.05 * q; }
      else { dy = -0.035 * q; rot = 0.06 * q; }
      rimA += 0.35 * q; eyeA = mix(eyeA, 1, q); flap += 4 * q;
    } else if (!s.story && e.phase === 'window') {
      rim = COLORS.gold; rimA = 0.8; eyeA = 1; flap += 3;
      if (e.move === 'wave') { const r = Math.exp(-p * 7); dy = 0.025 * r; rot = 0.05 * r; sx = 1 + 0.03 * r; sy = 1 - 0.04 * r; }
    }
    if (this.finisher) { rim = COLORS.white; rimA = 1; eye = COLORS.white; eyeA = 1; flap = 12; }
    const k = this.knock, sq = this.squash;
    return {
      dx: m ? k.x : 0, dy: m ? k.y + dy * size : 0, rot: m ? k.r + rot : 0,
      sx: m ? sx * (1 + 0.07 * sq) : 1, sy: m ? sy * (1 - 0.08 * sq) : 1,
      flash: this.hit, flashRgb: this.hitRgb, rim, rimA, eye, eyeA, flap: m ? flap : 0,
      ting: this.ting * (e.phase === 'window' ? 1 : 0.6), enraged: e.enraged, charge: !s.story && e.phase === 'charge' ? ease(p) : 0
    };
  }

  // ───────── dibujo ─────────
  skyDisc(v) {
    const { s, g } = v;
    const b = s.boss;
    if (!b) return null;
    return { x: g.x, y: b.shadowY - b.altitude - b.size * 0.34, r: Math.min(g.size * 0.26, b.size * 0.19) };
  }

  skyColor(e, s) {
    if (this.finisher) return COLORS.dawn;
    if (!s.story && e.phase === 'window') return COLORS.gold;
    return e.enraged ? COLORS.crimson : COLORS.violet;
  }

  /** El eclipse del cielo, detrás del jefe: disco negro, corona, rayos y su reflejo en el agua. */
  drawSky(ctx, v, clock, sunImg = null) {
    const { e, s, g, layout } = v;
    const sky = this.skyDisc(v);
    if (!sky) return;
    const vis = s.story ? ease((s.t - 3.25) / 1.2) * (1 - ease((s.t - 5.6) / 0.6) * 0.55) + (s.t > 8.6 ? ease((s.t - 8.6) / 1.4) * 0.55 : 0) : 1;
    if (vis <= 0.01) return;
    const W = layout.width, H = layout.height;
    const rgb = this.skyColor(e, s);
    const f = this.finisher;
    const sunrise = f ? ease((f.t - 1.3) / 1.6) : 0;
    const charge = !s.story && e.phase === 'charge' ? ease(e.t / e.duration) : !s.story && e.phase === 'window' ? 1 : 0;
    const pulse = 1 + 0.04 * Math.sin(clock * 2.1) + 0.08 * charge;
    const { x, y } = sky, r = sky.r * pulse * (1 + sunrise * 0.15);
    ctx.save();
    // Oscurece el estanque: el eclipse apaga la noche (menos al amanecer).
    ctx.fillStyle = rgba('6,3,22', (0.34 - 0.3 * this.dawn) * vis);
    ctx.fillRect(-W, -H, W * 3, H * 3);
    ctx.globalCompositeOperation = 'lighter';
    // Rayos de luz (god rays) que giran despacio.
    const rays = 12, len = r * (3.2 + sunrise * 1.2);
    const grad = ctx.createRadialGradient(x, y, r * 0.9, x, y, len);
    grad.addColorStop(0, rgba(rgb, (0.2 + 0.12 * charge + 0.1 * sunrise) * vis));
    grad.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    for (let i = 0; i < rays; i++) {
      const a = i * TAU / rays + clock * 0.05 + Math.sin(i * 7.1) * 0.2;
      const w = 0.045 + 0.03 * Math.sin(i * 3.7 + clock * 0.7);
      const l = len * (0.7 + 0.3 * Math.sin(i * 5.3 + clock * 0.4));
      ctx.moveTo(x + Math.cos(a - w) * r, y + Math.sin(a - w) * r);
      ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.lineTo(x + Math.cos(a + w) * r, y + Math.sin(a + w) * r);
      ctx.closePath();
    }
    ctx.fill();
    // Corona
    ctx.globalAlpha = (0.5 + 0.2 * charge) * vis * (1 - 0.35 * sunrise);
    const glow = glowSprite(rgb, 0.3), R = r * (2.5 + sunrise * 0.6);
    ctx.drawImage(glow, x - R, y - R, R * 2, R * 2);
    ctx.globalAlpha = 0.85 * vis;
    ctx.drawImage(glowSprite(COLORS.pearl, 0.5), x - r * 1.32, y - r * 1.32, r * 2.64, r * 2.64);
    // Llamaradas del borde
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const a = i * TAU / 7 + clock * (i % 2 ? 0.3 : -0.22);
      ctx.strokeStyle = rgba(rgb, 0.5 * vis);
      ctx.lineWidth = r * 0.05;
      ctx.beginPath(); ctx.arc(x, y, r * (1.06 + 0.06 * Math.sin(clock * 1.7 + i)), a, a + 0.5 + 0.2 * Math.sin(i)); ctx.stroke();
    }
    ctx.strokeStyle = rgba('255,252,240', 0.9 * vis); ctx.lineWidth = Math.max(1.5, r * 0.035);
    ctx.beginPath(); ctx.arc(x, y, r * 1.01, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    // Disco de la luna que tapa el sol: al amanecer se aparta.
    const shift = sunrise * r * 2.4;
    const disc = ctx.createRadialGradient(x - r * 0.3 + shift, y - r * 0.3, r * 0.1, x + shift, y, r);
    disc.addColorStop(0, '#1b1030'); disc.addColorStop(1, '#06030d');
    ctx.globalAlpha = vis * (1 - sunrise);
    ctx.fillStyle = disc;
    ctx.beginPath(); ctx.arc(x + shift, y, r, 0, TAU); ctx.fill();
    if (sunrise > 0) {
      // El sol vuelve: asoma por detrás de la luna (el dibujo pintado, o un disco cálido si no cargó).
      if (sunImg?.naturalWidth > 0) {
        const d = r * 0.8 * 2 / 0.564; // disco algo menor que el eclipse; ocupa el 56,4 % del medio lado de cosmos-sun.webp
        ctx.save(); ctx.globalAlpha = sunrise; ctx.translate(x, y); ctx.rotate(this.motion ? clock * 0.12 : 0);
        ctx.drawImage(sunImg, -d / 2, -d / 2, d, d); ctx.restore();
      } else {
        const sun = ctx.createRadialGradient(x, y, 0, x, y, r * 1.05);
        sun.addColorStop(0, 'rgba(255,253,240,1)'); sun.addColorStop(0.75, 'rgba(255,226,150,1)'); sun.addColorStop(1, 'rgba(255,190,110,0)');
        ctx.globalAlpha = sunrise * 0.95; ctx.fillStyle = sun;
        ctx.beginPath(); ctx.arc(x, y, r * 1.05, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = vis * (1 - sunrise);
      ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(x + shift, y, r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Anillo de diamante: el aviso dorado para defenderse.
    const diamond = Math.max(this.ting * 0.9, !s.story && e.phase === 'window' ? 0.55 + 0.25 * Math.sin(clock * 14) : 0) * (1 - sunrise);
    if (diamond > 0.02) {
      const a = -0.75, dx = x + Math.cos(a) * r, dy = y + Math.sin(a) * r;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = diamond;
      const D = r * (0.55 + 0.4 * this.ting);
      ctx.drawImage(glowSprite(COLORS.gold, 0.25), dx - D, dy - D, D * 2, D * 2);
      starLines(ctx, dx, dy, r * (0.7 + 0.6 * this.ting), r * 0.05, rgba('255,250,225', diamond));
    }
    ctx.restore();
    this.drawWaterGlow(ctx, v, x, r, rgb, vis * (0.8 + 0.5 * sunrise), clock);
  }

  /** Reflejo del eclipse en el agua oscura, delante del nenúfar: destellos rotos que se mecen con las
   *  ondas. Varios trazos suaves por fila, de largo y sitio distintos; la columna se abre con la
   *  perspectiva, nace bajo el nenúfar y se apaga antes de los botones. */
  drawWaterGlow(ctx, v, x, r, rgb, alpha, clock) {
    const { g, layout } = v;
    const y0 = g.pad.y + g.pad.ry * 1.05, y1 = Math.max(y0 + 40, (this.controlsTop || layout.height) - 4);
    if (alpha <= 0.02 || y1 <= y0) return;
    const t = this.motion ? clock : 0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Resplandor suave de la columna
    ctx.globalAlpha = 0.2 * alpha;
    ctx.save(); ctx.translate(x, (y0 + y1) / 2); ctx.scale(r * 1.25 / 32, (y1 - y0) / 64 * 1.1);
    ctx.drawImage(glowSprite(rgb, 0.1), -32, -32, 64, 64); ctx.restore();
    const dash = glowSprite(rgb, 0.3);
    let y = y0 + 3, i = 0;
    while (y < y1 - 3 && i < 28) {
      const q = (y - y0) / (y1 - y0);
      const fade = Math.min(1, q * 7) * (1 - q) ** 1.3;
      const spread = r * (0.22 + q * 0.85);
      const n = 1 + Math.floor(hash(i + 1.3) * 3);
      for (let k = 0; k < n; k++) {
        const a = hash(i * 7.1 + k * 3.3), b = hash(i * 3.7 + k * 9.1);
        const sway = Math.sin(t * (0.8 + a) + b * 6.3) * r * 0.09;
        const cx = x + (a - 0.5) * 2 * spread + sway;
        const w = r * (0.14 + 0.32 * b) * (0.6 + q), h = 2 + q * 4.5;
        const shimmer = 0.5 + 0.5 * Math.sin(t * (1.5 + 2.2 * b) + a * 9);
        ctx.globalAlpha = Math.min(1, alpha * fade * (0.34 + 0.56 * shimmer));
        ctx.drawImage(dash, cx - w, y - h, w * 2, h * 2);
      }
      y += 4 + q * 12 + hash(i + 0.5) * 5; i++;
    }
    ctx.restore();
  }

  /** Lo que va por encima de todo el combate: partículas, anillos, tajos y luz del golpe final. */
  drawFront(ctx, v, clock) {
    if (!v) return;
    if (v.s.story) this.drawStory(ctx, v, clock);
    this.drawParts(ctx);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const f = this.finisher;
    if (f && f.t < 1.6) {
      // Haces de luz que salen del jefe antes de estallar.
      const grow = ease(f.t / 1.3), fade = 1 - ease((f.t - 1.3) / 0.3);
      const c = f.center, len = f.size * (0.3 + grow * 1.1);
      ctx.globalAlpha = 0.7 * fade;
      const grad = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, len);
      grad.addColorStop(0, 'rgba(255,255,255,.95)'); grad.addColorStop(0.35, rgba(COLORS.gold, 0.55)); grad.addColorStop(1, rgba(COLORS.gold, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n + Math.sin(i * 4.3) * 0.3 + f.t * 0.4, w = 0.025 + 0.025 * grow;
        const l = len * (0.55 + 0.45 * Math.sin(i * 2.7 + 1));
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + Math.cos(a - w) * l, c.y + Math.sin(a - w) * l);
        ctx.lineTo(c.x + Math.cos(a + w) * l, c.y + Math.sin(a + w) * l);
        ctx.closePath();
      }
      ctx.fill();
      const G = f.size * (0.2 + grow * 0.35);
      ctx.drawImage(glowSprite(COLORS.white, 0.4), c.x - G, c.y - G, G * 2, G * 2);
    }
    ctx.restore();
  }

  /** Escombros, gotas, chispas, motas, anillos y tajos. */
  drawParts(ctx) {
    ctx.save();
    // Escombros y gotas (mezcla normal)
    for (const p of this.parts) {
      if (p.kind === 'shard') {
        ctx.globalAlpha = clamp(p.life / p.total * 3);
        ctx.fillStyle = p.color;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        const s = p.size;
        ctx.beginPath();
        if (p.shape === 0) { ctx.moveTo(-s, -s * 0.4); ctx.lineTo(s * 0.9, -s * 0.6); ctx.lineTo(s * 0.2, s * 0.7); }
        else if (p.shape === 1) { ctx.moveTo(-s * 0.7, -s * 0.7); ctx.lineTo(s * 0.8, -s * 0.2); ctx.lineTo(s * 0.5, s * 0.6); ctx.lineTo(-s * 0.6, s * 0.4); }
        else { ctx.moveTo(0, -s); ctx.lineTo(s * 0.5, s * 0.8); ctx.lineTo(-s * 0.6, s * 0.3); }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.fillRect(-s * 0.3, -s * 0.45, s * 0.6, s * 0.18);
        ctx.restore();
      } else if (p.kind === 'drop') {
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#d9f6ff';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 0.7, p.size * 1.2, Math.atan2(p.vy, p.vx) + Math.PI / 2, 0, TAU); ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const p of this.parts) {
      const a = clamp(p.life / p.total);
      if (p.kind === 'spark') {
        ctx.globalAlpha = Math.min(1, a * 1.6);
        ctx.strokeStyle = rgba(p.rgb, 1); ctx.lineWidth = p.width * (0.5 + a);
        ctx.beginPath(); ctx.moveTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.lineTo(p.x, p.y); ctx.stroke();
      } else if (p.kind === 'mote' || p.kind === 'gather') {
        const r = p.size * (p.kind === 'gather' ? 1.4 : 1 + (1 - a) * 0.6);
        ctx.globalAlpha = p.kind === 'gather' ? Math.sin(a * Math.PI) : a;
        ctx.drawImage(glowSprite(p.rgb, 0.3), p.x - r * 2, p.y - r * 2, r * 4, r * 4);
      }
    }
    for (const ring of this.rings) {
      const q = 1 - ring.life / ring.total, r = mix(ring.r0, ring.r1, easeOut(q)), a = (1 - q) * ring.alpha;
      ctx.globalAlpha = a;
      ctx.strokeStyle = rgba(ring.rgb, 0.35); ctx.lineWidth = ring.width * (1 - q * 0.6) * 2.2;
      ctx.beginPath(); ctx.ellipse(ring.x, ring.y, r, r * ring.aspect, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(ring.rgb, 1); ctx.lineWidth = Math.max(1, ring.width * (1 - q) * 0.6);
      ctx.stroke();
    }
    for (const arc of this.arcs) {
      const q = 1 - arc.life / arc.total;
      const head = easeOut(clamp(q / 0.4)), tail = clamp((q - 0.12) / 0.88) ** 1.6;
      const a0 = mix(arc.from, arc.to, tail), a1 = mix(arc.from, arc.to, head);
      if (Math.abs(a1 - a0) < 0.02) continue;
      ctx.globalAlpha = 1 - clamp((q - 0.55) / 0.45);
      crescent(ctx, arc.x, arc.y, arc.r, a0, a1, arc.width, rgba(arc.rgb, 0.85));
      crescent(ctx, arc.x, arc.y, arc.r, a0, a1, arc.width * 0.32, 'rgba(255,255,248,.95)');
    }
    ctx.restore();
  }

  /** Escena de la transformación: el caparazón vibra con luz, rótulos y columnas de luz del renacer. */
  drawStory(ctx, v, clock) {
    const { s, g, layout } = v, t = s.t, size = g.size;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // El caparazón vencido late con luz violeta antes de abrirse.
    const rumble = ease((t - 0.7) / 2.4) * (1 - ease((t - 3.3) / 0.4));
    if (rumble > 0.01 && s.shell.alpha > 0.05) {
      const pulse = 0.6 + 0.4 * Math.sin(clock * (8 + rumble * 14));
      const x = s.shell.x, y = s.shell.y - size * 0.05, R = size * (0.25 + 0.2 * rumble);
      ctx.globalAlpha = rumble * pulse * 0.8;
      ctx.drawImage(glowSprite(COLORS.violet, 0.2), x - R, y - R, R * 2, R * 2);
      if (this.motion && Math.random() < rumble * 0.5) this.motes(x + rand(-1, 1) * size * 0.12, y, { n: 1, rgb: COLORS.violet, speed: [20, 60], gravity: -120, size: [2, 5] });
    }
    // Columnas de luz: Solar (oro) y Lunar (azul) renacen.
    const pillar = ease((t - 8.95) / 0.35) * (1 - ease((t - 9.9) / 0.6));
    if (pillar > 0.01) {
      for (const [a, rgb] of [[g.left, COLORS.solar], [g.right, COLORS.lunar]]) {
        const w = size * (0.1 + 0.08 * pillar);
        const grad = ctx.createLinearGradient(0, -layout.height * 0.2, 0, a.y);
        grad.addColorStop(0, rgba(rgb, 0)); grad.addColorStop(0.7, rgba(rgb, 0.5 * pillar)); grad.addColorStop(1, rgba('255,255,240', 0.9 * pillar));
        ctx.globalAlpha = 1; ctx.fillStyle = grad;
        ctx.beginPath(); ctx.moveTo(a.x - w * 0.6, -layout.height * 0.2); ctx.lineTo(a.x + w * 0.6, -layout.height * 0.2);
        ctx.lineTo(a.x + w, a.y); ctx.lineTo(a.x - w, a.y); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = pillar;
        const G = size * 0.3;
        ctx.save(); ctx.translate(a.x, a.y); ctx.scale(1, 0.35);
        ctx.drawImage(glowSprite(rgb, 0.3), -G, -G, G * 2, G * 2); ctx.restore();
      }
    }
    ctx.restore();
    // Rótulos en el agua de abajo, que estaba vacía.
    const y = Math.min(layout.height * 0.8, g.pad.y + g.pad.ry + (layout.height - g.pad.y - g.pad.ry) * 0.42);
    // La historia contada en seis rótulos, sin pisarse: victoria, duda, renacer, derrota, ayuda y transformación.
    const card = (a, b, k, title, colors) => titleCard(ctx, layout.width / 2, y, k, title, colors, ease((t - a) / 0.4) * (1 - ease((t - b) / 0.35)), size, layout.width);
    card(0.35, 1.75, 'DON ZUMBÓN HA CAÍDO', '¡VICTORIA!', ['#fff6c8', '#9ff07a']);
    card(2.15, 3.05, 'PERO SU CORONA SIGUE BRILLANDO', '…¿O NO?', ['#f3d7ff', '#c08cff']);
    card(3.45, 5.2, 'DON ZUMBÓN RENACE MÁS FUERTE', 'FORMA ECLIPSE', ['#f3d7ff', '#b678ff']);
    card(5.75, 7.7, 'LA ONDA DEL ECLIPSE LAS DERRIBA', 'TODO PARECE PERDIDO…', ['#d9e2ff', '#7d8bc4']);
    card(8.0, 9.2, 'PERO EL UNIVERSO NO LAS ABANDONA', 'EL SOL Y LA LUNA', ['#fff2c4', '#9fe8ff']);
    card(9.45, 10.75, 'LA LUZ LAS TRANSFORMA', 'SOLAR Y LUNAR', ['#fff2c4', '#7fe6ff']);
  }

  /** Dibuja el jefe vencido: tiembla al rojo blanco, estalla y cae al agua; la corona vuela. */
  drawFinisher(ctx, v, sprites, clock) {
    const f = this.finisher;
    if (!f) return;
    const boss = f.boss;
    const size = v.g.size;
    if (boss && f.t < 2.1) {
      // Su dibujo de derrotado (sin corona, que sale volando) o, si no carga, el de ese momento.
      const beaten = sprites.eclipseDefeated?.naturalWidth > 0 ? defeatedFrame(f.front) : null;
      const img = beaten ? sprites.eclipseDefeated : boss.img;
      if (img?.naturalWidth > 0) {
        const w = beaten ? beaten.w : boss.w, h = beaten ? beaten.h : boss.h;
        const ox = f.center.x - f.start.x, oy = f.center.y - f.start.y;
        let x = boss.x + ox, y = boss.y + oy, rot = 0, sc = 1, alpha = 1;
        if (f.t < 1.3) {
          rot = boss.dive ? -0.35 * easeOut(f.t / 0.7) : 0;
          const shakeAmp = this.motion ? 2 + 4 * ease(f.t / 1.3) : 0;
          x += Math.sin(clock * 83) * shakeAmp; y += Math.cos(clock * 71) * shakeAmp * 0.6;
        } else {
          // Cae girando hasta el agua de detrás del nenúfar.
          const q = clamp((f.t - 1.3) / 0.75);
          x = mix(boss.x + ox, f.water.x, q); y = mix(boss.y + oy, f.water.y + h * 0.2, q * q);
          rot = (boss.dive ? -0.35 : 0) + q * (boss.dive ? -1.3 : 0.9); sc = 1 - 0.45 * q; alpha = 1 - ease((q - 0.75) / 0.25);
        }
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y - (beaten ? boss.h : h) * 0.5); ctx.rotate(rot); ctx.scale(sc, sc);
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        const white = silhouette(img, f.t < 1.3 ? COLORS.white : '60,30,90');
        if (white) {
          ctx.globalAlpha = alpha * (f.t < 1.3 ? 0.25 + 0.7 * ease(f.t / 1.2) : 0.55);
          ctx.drawImage(white, -w / 2, -h / 2, w, h);
        }
        // Hasta que estalla, la corona sigue en su cabeza, torcida y temblando.
        const crown = sprites.crown;
        if (beaten && f.t < 1.3 && crown?.naturalWidth > 0) {
          const cw = beaten.crownW, ch = cw * crown.naturalHeight / crown.naturalWidth;
          ctx.globalAlpha = alpha;
          ctx.translate(beaten.crown.x, beaten.crown.y); ctx.rotate(0.38 + (this.motion ? Math.sin(clock * 31) * 0.08 : 0));
          ctx.drawImage(crown, -cw / 2, -ch * 0.8, cw, ch);
        }
        ctx.restore();
      }
    }
    // La corona sale volando y se posa entre Solar y Lunar.
    const crown = sprites.crown;
    if (f.t >= 1.3 && crown?.naturalWidth > 0) {
      const q = clamp((f.t - 1.3) / 1.25);
      const from = f.crownFrom, to = f.crownTo;
      const x = mix(from.x, to.x, q);
      const y = mix(from.y, to.y, q) - Math.sin(q * Math.PI) * size * 0.55;
      const bounce = f.t > 2.55 ? Math.abs(Math.sin((f.t - 2.55) * 9)) * Math.exp(-(f.t - 2.55) * 5) * size * 0.04 : 0;
      const w = size * 0.2, h = w * crown.naturalHeight / crown.naturalWidth;
      ctx.save();
      ctx.translate(x, y - bounce); ctx.rotate(q < 1 ? q * TAU * 2.25 : Math.sin(f.t * 3) * 0.04);
      ctx.drawImage(crown, -w / 2, -h * 0.8, w, h);
      ctx.restore();
      if (q >= 1) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.35 + 0.15 * Math.sin(clock * 3);
        const G = size * 0.22;
        ctx.drawImage(glowSprite(COLORS.gold, 0.2), x - G, y - h * 0.4 - G, G * 2, G * 2);
        ctx.restore();
      }
    }
  }

  /** Después de todo (fuera de la cámara): destello, viñeta y luz del amanecer. */
  drawGrade(ctx, width, height) {
    if (!this.view) return;
    // La viñeta va en CSS (.scene-vignette::before, data-boss-grade): la compone la GPU sin coste en el lienzo.
    if (this.dawn <= 0 && this.flash <= 0.005) return;
    ctx.save();
    if (this.dawn > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.12 * this.dawn;
      ctx.fillStyle = 'rgb(255,170,100)'; ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (this.flash > 0.005) {
      ctx.globalAlpha = this.motion ? this.flash : Math.min(0.12, this.flash * 0.3);
      ctx.fillStyle = 'rgb(' + this.flashRgb + ')'; ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }
}

/** Media luna afilada en las puntas (tajo de espada). */
function crescent(ctx, x, y, r, a0, a1, thick, color) {
  const n = 14, outer = [], inner = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = mix(a0, a1, u), w = thick * Math.sin(u * Math.PI) ** 0.8 * (0.4 + 0.6 * u);
    outer.push([x + Math.cos(a) * (r + w / 2), y + Math.sin(a) * (r + w / 2)]);
    inner.push([x + Math.cos(a) * (r - w / 2), y + Math.sin(a) * (r - w / 2)]);
  }
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(outer[0][0], outer[0][1]);
  for (const [px, py] of outer) ctx.lineTo(px, py);
  for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1]);
  ctx.closePath(); ctx.fill();
}

/** Rótulo de cine: antetítulo pequeño y título grande con degradado. */
function titleCard(ctx, x, y, kicker, title, [top, bottom], alpha, size, room = Infinity) {
  if (alpha <= 0.01) return;
  let big = Math.round(Math.min(44, size * 0.15)), small = Math.round(big * 0.36);
  const fit = Math.min(room * 0.92, 560);
  ctx.save();
  ctx.globalAlpha = clamp(alpha);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const rise = (1 - clamp(alpha)) * 10;
  // Los rótulos largos se encogen hasta caber en pantallas estrechas.
  ctx.font = `900 ${big}px ui-rounded, "Avenir Next", system-ui, sans-serif`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0.04em';
  const wide = ctx.measureText(title).width;
  if (wide > fit) big = Math.max(16, Math.floor(big * fit / wide));
  ctx.font = `800 ${small}px ui-rounded, "Avenir Next", system-ui, sans-serif`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0.3em';
  const kw = ctx.measureText(kicker).width;
  if (kw > fit) { small = Math.max(8, Math.floor(small * fit / kw)); ctx.font = `800 ${small}px ui-rounded, "Avenir Next", system-ui, sans-serif`; }
  ctx.fillStyle = 'rgba(255,240,215,.9)';
  ctx.fillText(kicker, x, y - big * 0.85 + rise);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0.04em';
  ctx.font = `900 ${big}px ui-rounded, "Avenir Next", system-ui, sans-serif`;
  ctx.lineWidth = Math.max(4, big * 0.16); ctx.strokeStyle = 'rgba(10,4,26,.85)';
  ctx.strokeText(title, x, y + rise);
  const grad = ctx.createLinearGradient(0, y - big / 2, 0, y + big / 2);
  grad.addColorStop(0, top); grad.addColorStop(1, bottom);
  ctx.fillStyle = grad; ctx.fillText(title, x, y + rise);
  // Línea de luz bajo el título
  const w = Math.min(size * 1.1, 260) * clamp(alpha * 1.3);
  const line = ctx.createLinearGradient(x - w, 0, x + w, 0);
  line.addColorStop(0, 'rgba(255,230,170,0)'); line.addColorStop(0.5, 'rgba(255,230,170,.9)'); line.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = line; ctx.fillRect(x - w, y + big * 0.7 + rise, w * 2, 2);
  ctx.restore();
}

function starLines(ctx, x, y, long, narrow, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - long, y); ctx.lineTo(x, y - narrow); ctx.lineTo(x + long, y); ctx.lineTo(x, y + narrow); ctx.closePath();
  ctx.moveTo(x, y - long * 0.7); ctx.lineTo(x + narrow, y); ctx.lineTo(x, y + long * 0.7); ctx.lineTo(x - narrow, y); ctx.closePath();
  ctx.fill();
}

export { starLines };
