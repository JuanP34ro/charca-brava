/**
 * Charca Brava · escenario vivo.
 * Fondo en caché (una sola imagen por fotograma), color de ambiente por oleada,
 * destellos y reflejo de la luna en el agua, niebla, peces bajo la superficie,
 * luciérnagas, libélulas, algún pez que salta, flores de loto que se abren y se cierran,
 * juncos en primer plano, lluvia y tormenta con relámpagos. Todo es determinista respecto
 * al reloj del juego salvo los relámpagos, que llevan su propio temporizador.
 */
import { glowSprite, drawGlow } from './fx.mjs?v=blade-1';

const TAU = Math.PI * 2;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const fract = n => n - Math.floor(n);
const hash = n => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);

// Zonas de la ilustración pond.webp en coordenadas normalizadas de la imagen.
const MOON_REFLECTION = { u: 0.655, v0: 0.16, v1: 0.36 };
const MOON = { u: 0.655, v: 0.042, r: 31 }; // la luna del cuadro (radio en píxeles de la imagen)
const PAD = { u: 0.5, v: 0.537, ru: 0.189, rv: 0.084 };
// Flores de loto alrededor del nenúfar (u, v en la imagen; s = tamaño relativo, mayor más cerca).
const LOTUS_SPOTS = [
  { u: 0.372, v: 0.418, s: 0.82 }, { u: 0.634, v: 0.392, s: 0.76 },
  { u: 0.402, v: 0.712, s: 1.08 }, { u: 0.604, v: 0.688, s: 1 }
];
const LOTUS_FLOAT = 0.773; // la hoja flota a esta fracción del alto del dibujo (tools/montar_ambiente.py)
// Juncos en primer plano: base de los tallos en fracción del ancho de cada dibujo.
const PLANT_BASE = { left: 0.237, right: 0.62 };
const WATER_BANDS = [
  { u0: 0.12, u1: 0.88, v0: 0.18, v1: 0.42 },
  { u0: 0.30, u1: 0.70, v0: 0.66, v1: 0.92 }
];

/** Ambiente por fase: tinte, lluvia, tormenta y luciérnagas. */
function mood(phase, wave, enraged) {
  if (phase === 'menu') return { tint: null, rain: 0, storm: false, flies: 22 };
  if (phase === 'eclipse-calm') return { tint:'12,25,61',tintAlpha:.10,rain:0,storm:false,flies:8 };
  if (phase === 'eclipse-storm') return { tint:'58,20,99',tintAlpha:.21,rain:30,storm:false,flies:7 };
  if (phase === 'eclipse') return { tint:'28,30,69',tintAlpha:.16,rain:11,storm:false,flies:9 };
  if (phase === 'boss') return { tint: enraged ? '92,12,34' : '58,14,78', tintAlpha: enraged ? 0.24 : 0.2, rain: enraged ? 110 : 80, storm: true, flies: 8 };
  return [
    { tint: null, rain: 0, storm: false, flies: 20 },
    { tint: '10,30,52', tintAlpha: 0.06, rain: 0, storm: false, flies: 18 },
    { tint: '14,24,60', tintAlpha: 0.1, rain: 0, storm: false, flies: 16 },
    { tint: '12,26,58', tintAlpha: 0.14, rain: 38, storm: false, flies: 12 },
    { tint: '8,18,48', tintAlpha: 0.18, rain: 70, storm: false, flies: 10 },
    { tint: '22,14,56', tintAlpha: 0.22, rain: 95, storm: true, flies: 8 }
  ][clamp(wave, 1, 6) - 1];
}

/**
 * Lo abiertas que deben estar las flores de loto: en el menú y al ganar, abiertas; en la primera
 * oleada, a medias, y desde la segunda, abiertas; con lluvia se cierran a medias y con la tormenta
 * (la última oleada y Don Zumbón), del todo.
 */
export function lotusTarget(phase, wave, m = mood(phase, wave, false), won = false) {
  if (won || phase === 'menu') return 1;
  if (m.storm) return 0;
  const byWave = phase === 'waves' ? (wave <= 1 ? 0.5 : 1) : 0.5;
  return m.rain > 0 ? Math.min(0.5, byWave) : byWave;
}

// Las plantas del primer plano, un poco oscurecidas para que pertenezcan a la noche del cuadro.
const nightCache = new WeakMap();
function nightVersion(img) {
  let c = nightCache.get(img);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  const shade = g.createLinearGradient(0, 0, 0, c.height);
  shade.addColorStop(0, 'rgba(4,20,30,.18)'); shade.addColorStop(1, 'rgba(2,12,20,.5)');
  g.fillStyle = shade; g.fillRect(0, 0, c.width, c.height);
  nightCache.set(img, c);
  return c;
}

export class Ambient {
  constructor() {
    this.cache = null; this.cacheKey = '';
    this.cover = { scale: 1, ox: 0, oy: 0, iw: 1536, ih: 1024 };
    this.width = 1; this.height = 1;
    this.lightning = 0; this.nextBolt = 3; this.bolt = null;
    this.mood = mood('menu', 1, false);
    // Lo abierta que está cada flor de loto (0 capullo, 0,5 a medias, 1 abierta) y hacia dónde va.
    this.bloom = LOTUS_SPOTS.map(() => 1); this.bloomTarget = 1;
  }

  /** Recalcula la imagen de fondo solo si cambian tamaño, densidad o la carga del dibujo. */
  prepare(width, height, dpr, pond) {
    this.width = width; this.height = height;
    const iw = pond?.naturalWidth || 1536, ih = pond?.naturalHeight || 1024;
    const scale = Math.max(width / iw, height / ih);
    this.cover = { scale, ox: (width - iw * scale) / 2, oy: (height - ih * scale) / 2, iw, ih };
    const key = [width, height, dpr, Boolean(pond)].join('|');
    if (key === this.cacheKey) return;
    this.cacheKey = key;
    const canvas = this.cache || document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * dpr)); canvas.height = Math.max(1, Math.round(height * dpr));
    const g = canvas.getContext('2d', { alpha: false });
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const base = g.createLinearGradient(0, 0, width * 0.3, height);
    base.addColorStop(0, '#071c26'); base.addColorStop(0.55, '#164840'); base.addColorStop(1, '#071f27');
    g.fillStyle = base; g.fillRect(0, 0, width, height);
    if (pond) {
      g.globalAlpha = 0.95;
      g.drawImage(pond, this.cover.ox, this.cover.oy, iw * scale, ih * scale);
      g.globalAlpha = 1;
    }
    const shade = g.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, 'rgba(0,12,22,.58)'); shade.addColorStop(0.35, 'rgba(0,16,24,.04)');
    shade.addColorStop(0.62, 'rgba(0,17,25,.03)'); shade.addColorStop(1, 'rgba(0,11,21,.66)');
    g.fillStyle = shade; g.fillRect(0, 0, width, height);
    this.cache = canvas;
  }

  toScreen(u, v) {
    const c = this.cover;
    return { x: c.ox + u * c.iw * c.scale, y: c.oy + v * c.ih * c.scale };
  }

  /** La luna pintada en el cuadro, en pantalla (en vertical suele quedar en el borde). */
  paintedMoon() {
    const p = this.toScreen(MOON.u, MOON.v);
    return { x: p.x, y: p.y, r: MOON.r * this.cover.scale };
  }

  /** Elipse del nenúfar central en pantalla. */
  pad() {
    const c = this.toScreen(PAD.u, PAD.v), s = this.cover.scale;
    return { x: c.x, y: c.y, rx: PAD.ru * this.cover.iw * s, ry: PAD.rv * this.cover.ih * s };
  }

  onPad(x, y) {
    const p = this.pad();
    return ((x - p.x) / p.rx) ** 2 + ((y - p.y) / p.ry) ** 2 <= 1;
  }

  /** Devuelve 'thunder' cuando cae un relámpago, para que suene el trueno. */
  update(dt, { phase, wave, enraged, won = false }) {
    this.mood = mood(phase, wave, enraged);
    this.bloomTarget = lotusTarget(phase, wave, this.mood, won);
    // Cada flor va a su ritmo, para que no se abran todas a la vez.
    this.bloom = this.bloom.map((b, i) => {
      const step = dt * (0.35 + 0.12 * i);
      return b < this.bloomTarget ? Math.min(this.bloomTarget, b + step) : Math.max(this.bloomTarget, b - step * 1.6);
    });
    this.lightning = Math.max(0, this.lightning - dt * 2.4);
    if (!this.mood.storm) { this.nextBolt = Math.max(this.nextBolt, 2.5); return null; }
    this.nextBolt -= dt;
    if (this.nextBolt > 0) return null;
    this.nextBolt = enraged ? 3 + Math.random() * 3.5 : 4.5 + Math.random() * 5;
    this.lightning = 1;
    this.bolt = this.makeBolt();
    return 'thunder';
  }

  /** Relámpago inmediato (entrada del jefe, furia). */
  strike() {
    this.lightning = 1; this.bolt = this.makeBolt(); this.nextBolt = Math.max(this.nextBolt, 3.5);
  }

  makeBolt() {
    const x0 = this.width * (0.15 + Math.random() * 0.7);
    const points = [{ x: x0, y: -10 }];
    let x = x0, y = -10;
    const bottom = this.height * (0.2 + Math.random() * 0.12);
    while (y < bottom) {
      y += 14 + Math.random() * 22; x += (Math.random() - 0.5) * 38;
      points.push({ x, y });
    }
    return points;
  }

  /** Capa de fondo: imagen, tinte, luna, destellos, niebla y peces. */
  drawBase(ctx, { clock, phase, calm = false, lotus = null }) {
    const { width, height } = this;
    if (this.cache) ctx.drawImage(this.cache, 0, 0, width, height);
    const m = this.mood;
    if (m.tint) { ctx.fillStyle = `rgba(${m.tint},${m.tintAlpha})`; ctx.fillRect(0, 0, width, height); }
    ctx.save();
    this.drawFish(ctx, clock);
    if (lotus) this.drawLotus(ctx, clock, lotus, calm);
    if (!calm && (phase === 'menu' || phase === 'waves')) this.drawJumpingFish(ctx, clock, phase);
    ctx.globalCompositeOperation = 'lighter';
    this.drawMoonShimmer(ctx, clock, m);
    this.drawGlints(ctx, clock, m);
    this.drawMist(ctx, clock, phase);
    ctx.restore();
  }

  drawMoonShimmer(ctx, clock, m) {
    const s = this.cover.scale, dim = m.rain ? 0.45 : 1;
    for (let i = 0; i < 16; i++) {
      const v = MOON_REFLECTION.v0 + (MOON_REFLECTION.v1 - MOON_REFLECTION.v0) * (i / 15);
      const p = this.toScreen(MOON_REFLECTION.u, v);
      if (p.x < -40 || p.x > this.width + 40) return;
      const wobble = Math.sin(clock * (1.7 + hash(i) * 1.4) + i * 1.9);
      const w = (14 + 26 * hash(i + 3)) * s * (0.7 + 0.3 * wobble) * (1 + i / 15);
      ctx.globalAlpha = (0.16 + 0.16 * (0.5 + 0.5 * Math.sin(clock * 3.1 + i * 2.3))) * dim;
      ctx.fillStyle = '#ffd9a0';
      ctx.fillRect(p.x - w / 2 + wobble * 6 * s, p.y, w, Math.max(1, 2.2 * s));
    }
  }

  drawGlints(ctx, clock, m) {
    const s = Math.max(0.5, this.cover.scale);
    const count = m.rain ? 14 : 30;
    ctx.fillStyle = '#e8fff4';
    for (let i = 0; i < count; i++) {
      const band = WATER_BANDS[i % 2];
      const u = band.u0 + (band.u1 - band.u0) * hash(i * 2.1);
      const v = band.v0 + (band.v1 - band.v0) * hash(i * 3.7 + 1);
      const twinkle = Math.max(0, Math.sin(clock * (0.8 + hash(i) * 1.3) + hash(i + 9) * TAU)) ** 8;
      if (twinkle < 0.02) continue;
      const p = this.toScreen(u + Math.sin(clock * 0.3 + i) * 0.004, v);
      const w = (6 + 10 * hash(i + 5)) * s;
      ctx.globalAlpha = twinkle * 0.55;
      ctx.fillRect(p.x - w / 2, p.y, w, Math.max(1, 1.4 * s));
      drawGlow(ctx, '160,255,230', p.x, p.y, 7 * s, twinkle * 0.35);
    }
  }

  drawMist(ctx, clock, phase) {
    const sprite = glowSprite(phase === 'boss' ? '170,120,220' : '170,235,220', 0.01);
    for (let i = 0; i < 4; i++) {
      const span = this.width * 1.6;
      const x = fract(hash(i) + clock * (0.006 + i * 0.002)) * span - this.width * 0.3;
      const y = this.toScreen(0, 0.2 + i * 0.07).y;
      const w = this.width * (0.7 + hash(i + 2) * 0.5), h = this.height * 0.08;
      ctx.globalAlpha = 0.07 + 0.03 * Math.sin(clock * 0.4 + i);
      ctx.drawImage(sprite, x - w / 2, y - h / 2, w, h);
    }
  }

  /** Dos peces bajo el agua: uno koi anaranjado y otro oscuro, cruzando despacio. */
  drawFish(ctx, clock) {
    const s = this.cover.scale;
    for (let i = 0; i < 2; i++) {
      const period = 17 + i * 6;
      const t = fract((clock + i * 7.3) / period);
      if (t > 0.62) continue; // pausas entre pasadas
      const k = t / 0.62;
      const dir = i ? -1 : 1;
      const path = q => this.toScreen(dir > 0 ? 0.28 + q * 0.44 : 0.72 - q * 0.44,
        0.72 + i * 0.1 + Math.sin(q * TAU * 0.8 + i) * 0.03);
      const p = path(k), ahead = path(k + 0.01);
      const alpha = Math.sin(Math.PI * k) * (i ? 0.26 : 0.3);
      const len = (i ? 30 : 36) * s, wiggle = Math.sin(clock * 9 + i) * 0.35;
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(ahead.y - p.y, ahead.x - p.x)); ctx.scale(1, 0.55);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = i ? '#062a2a' : '#ff9b5c';
      ctx.beginPath(); ctx.ellipse(0, 0, len * 0.5, len * 0.2, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(-len * 0.45, 0); ctx.rotate(wiggle);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-len * 0.32, -len * 0.2); ctx.lineTo(-len * 0.26, 0); ctx.lineTo(-len * 0.32, len * 0.2); ctx.closePath(); ctx.fill();
      ctx.restore();
      if (!i) { ctx.fillStyle = '#fff2e0'; ctx.globalAlpha = alpha * 0.6; ctx.beginPath(); ctx.ellipse(len * 0.1, -len * 0.04, len * 0.12, len * 0.06, 0, 0, TAU); ctx.fill(); }
      ctx.restore();
      // Una onda suave cada pocos segundos, cuando el pez roza la superficie.
      const bubble = fract(clock * 0.35 + i * 0.5);
      if (bubble < 0.35 && alpha > 0.1) {
        const q = bubble / 0.35;
        ctx.globalAlpha = (1 - q) * 0.22; ctx.strokeStyle = '#bff7e6'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(p.x + dir * len * 0.4, p.y, 4 + q * 16 * s, (4 + q * 16 * s) * 0.32, 0, 0, TAU); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Flores de loto flotando alrededor del nenúfar. Se pasa de capullo a medio abierta y a abierta
   * fundiendo los tres dibujos, que tienen la hoja en el mismo sitio. Las abiertas brillan un poco.
   */
  drawLotus(ctx, clock, { closed, half, open, alpha = 1 }, calm = false) {
    const ok = img => img?.naturalWidth > 0;
    if (!ok(closed) || !ok(half) || !ok(open) || alpha <= 0.01) return;
    const aspect = closed.naturalHeight / closed.naturalWidth;
    LOTUS_SPOTS.forEach((spot, i) => {
      const p = this.toScreen(spot.u, spot.v);
      if (p.x < -60 || p.x > this.width + 60) return;
      const w = 64 * this.cover.scale * spot.s, h = w * aspect;
      const y = p.y + (calm ? 0 : Math.sin(clock * 1.2 + i * 1.7) * 1.2 * spot.s);
      const o = this.bloom[i];
      const [under, over, k] = o <= 0.5 ? [closed, half, o / 0.5] : [half, open, (o - 0.5) / 0.5];
      const x0 = p.x - w / 2, y0 = y - h * LOTUS_FLOAT;
      if (k < 0.98) { ctx.globalAlpha = alpha; ctx.drawImage(under, x0, y0, w, h); }
      if (k > 0.02) { ctx.globalAlpha = k * alpha; ctx.drawImage(over, x0, y0, w, h); }
      if (o > 0.6) {
        const glow = alpha * (o - 0.6) / 0.4 * (calm ? 0.8 : 0.75 + 0.25 * Math.sin(clock * 2 + i));
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, '255,214,120', p.x, y0 + h * 0.42, w * 0.5, glow * 0.45, 0.2);
        ctx.restore();
      }
    });
    ctx.globalAlpha = 1;
  }

  /**
   * Juncos y hojas en primer plano, en las dos esquinas de abajo, meciéndose desde la base (más con
   * lluvia y tormenta). Van detrás de los botones. `zoom` es el de la cámara: al zambullirse, el
   * primer plano se abre más deprisa que el fondo.
   */
  drawForeground(ctx, clock, { left, right }, { calm = false, zoom = 1 } = {}) {
    const ok = img => img?.naturalWidth > 0;
    const { width, height } = this, m = this.mood;
    const wind = m.storm ? 2.4 : m.rain ? 1.6 : 1;
    ctx.save();
    if (zoom > 1.001) {
      const z = 1 + (zoom - 1) * 1.8;
      ctx.translate(width / 2, height); ctx.scale(z, z); ctx.translate(-width / 2, -height);
    }
    for (const [side, img] of [['left', left], ['right', right]]) {
      if (!ok(img)) continue;
      const h = Math.min(height * 0.34, width * 0.78, 330), w = h * img.naturalWidth / img.naturalHeight;
      const base = PLANT_BASE[side] * w;
      const bx = side === 'left' ? Math.max(6, width * 0.03) : width - Math.max(6, width * 0.03);
      const phase = side === 'left' ? 0 : 2.1;
      const sway = calm ? 0 : (Math.sin(clock * 0.9 + phase) * 0.035 + Math.sin(clock * 2.3 + phase * 1.7) * 0.012) * wind;
      ctx.save();
      ctx.translate(bx, height + 2);
      ctx.transform(1, 0, sway, 1, 0, 0); // se dobla desde la base: arriba se mueve más
      ctx.drawImage(nightVersion(img), -base, -h, w, h);
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * De vez en cuando un pez salta en el agua del fondo (lejos del nenúfar), con su salpicadura
   * al salir y al caer. Cada salto cae en otro sitio, pero todo depende solo del reloj.
   */
  drawJumpingFish(ctx, clock, phase) {
    const PERIOD = 8.5, START = 2.6, LEAP = .62, AFTER = .55;
    const n = Math.floor(clock / PERIOD), t = clock - n * PERIOD - START;
    if (t < 0 || t > LEAP + AFTER) return;
    // En el menú salta a los lados, lejos de los textos; en las oleadas, en el agua del fondo.
    const menu = phase === 'menu', v = menu ? .27 + .1 * hash(n * 1.7 + 3) : .3 + .1 * hash(n * 1.7 + 3);
    const x0 = this.width * (menu ? (hash(n + 13) > .5 ? .8 : .1) + .1 * hash(n * 3.1 + 7) : .2 + .6 * hash(n * 3.1 + 7));
    const y0 = this.toScreen(.5, v).y;
    const s = this.cover.scale * (.62 + v * .9), dir = menu ? (x0 > this.width / 2 ? 1 : -1) : hash(n + 11) > .5 ? 1 : -1;
    const span = 62 * s, rise = 42 * s, koi = hash(n + 5.3) > .45;
    const splash = (x, k, big) => {
      if (k <= 0 || k >= 1) return;
      ctx.globalAlpha = .5 * (1 - k); ctx.strokeStyle = '#c9fff0'; ctx.lineWidth = 1.2;
      const r = (6 + 22 * k) * s * (big ? 1.2 : 1);
      ctx.beginPath(); ctx.ellipse(x, y0, r, r * .3, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#e4fff7';
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * (1.15 + .7 * hash(n * 9 + i)), sp = (14 + 18 * hash(n + i * 2.3)) * s;
        const px = x + Math.cos(a) * sp * k * 1.4, py = y0 + Math.sin(a) * sp * k * 2 + 60 * s * k * k;
        ctx.globalAlpha = .7 * (1 - k);
        ctx.beginPath(); ctx.arc(px, py, Math.max(.8, 1.6 * s), 0, TAU); ctx.fill();
      }
    };
    ctx.save();
    const xIn = x0 - dir * span / 2, xOut = x0 + dir * span / 2;
    splash(xIn, t / .5, false);
    splash(xOut, (t - LEAP) / AFTER, true);
    if (t < LEAP) {
      const q = t / LEAP, x = xIn + dir * span * q, y = y0 - 4 * rise * q * (1 - q);
      // Espejo primero: así la panza queda siempre abajo y la cabeza mira hacia donde va.
      const angle = Math.atan2(-4 * rise * (1 - 2 * q), span);
      const len = 30 * s, tail = Math.sin(clock * 30) * .35;
      ctx.translate(x, y); ctx.scale(dir, 1); ctx.rotate(angle);
      ctx.globalAlpha = Math.min(1, q * 9, (1 - q) * 9);
      ctx.fillStyle = koi ? '#ff9b5c' : '#9fc9c2';
      ctx.beginPath(); ctx.ellipse(0, 0, len * .5, len * .17, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(-len * .45, 0); ctx.rotate(tail);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-len * .3, -len * .19); ctx.lineTo(-len * .22, 0); ctx.lineTo(-len * .3, len * .19); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = koi ? '#fff2e0' : '#e8fffa'; ctx.globalAlpha *= .75;
      ctx.beginPath(); ctx.ellipse(len * .06, len * .05, len * .26, len * .06, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#04161a'; ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(len * .32, -len * .03, Math.max(.8, len * .035), 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Libélulas que cruzan zumbando por el fondo: vuelo a tirones (se paran y salen disparadas)
   * y alas que vibran. Pequeñas, translúcidas y de color agua, para no confundirlas con bichos.
   */
  drawDragonflies(ctx, clock, phase, calm = false) {
    if (calm || this.mood.rain > 0 || !(phase === 'menu' || phase === 'waves')) return;
    const count = phase === 'menu' ? 2 : 1;
    ctx.save();
    for (let i = 0; i < count; i++) {
      const period = 12 + i * 5, duration = 4.6, local = clock + i * 6.1;
      const n = Math.floor(local / period), t = local - n * period;
      if (t > duration) continue;
      const q = t / duration;
      const prog = q - Math.sin(q * TAU * 3) / (TAU * 3) * .92;
      const dir = hash(n * 2 + i + .5) > .5 ? 1 : -1;
      const yBase = this.height * (phase === 'menu' ? .3 + .16 * hash(n * 5 + i * 3) : .24 + .1 * hash(n * 5 + i * 3));
      const x = dir > 0 ? -30 + (this.width + 60) * prog : this.width + 30 - (this.width + 60) * prog;
      const y = yBase + Math.sin(q * TAU * 1.2 + i * 2) * this.height * .03 + Math.sin(clock * 6 + i) * 1.2;
      const size = (phase === 'menu' ? 17 : 13) * (.9 + .25 * hash(i + 2.2));
      ctx.save();
      ctx.translate(x, y); ctx.scale(dir, 1); ctx.rotate(Math.sin(clock * 2.3 + i) * .06);
      ctx.globalAlpha = Math.min(1, q * 10, (1 - q) * 10) * (phase === 'menu' ? .95 : .7);
      // Vista desde arriba: dos pares de alas largas (las de delante un poco hacia la cabeza)
      // que vibran, abdomen fino, tórax y cabeza con ojos claros.
      const flap = .78 + .22 * Math.sin(clock * 62 + i * 1.7), wing = size * .56 * flap;
      ctx.fillStyle = 'rgba(214,246,255,.36)';
      for (const [wx, lean] of [[.2, .28], [.06, -.22]]) {
        for (const up of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(wx * size + Math.sin(lean) * wing / 2, up * Math.cos(lean) * wing / 2, size * .075, wing / 2, -up * lean, 0, TAU);
          ctx.fill();
        }
      }
      const color = i % 2 ? '#6fa6ff' : '#37d3c4';
      ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.2, size * .08);
      ctx.beginPath(); ctx.moveTo(-size * .62, 0); ctx.lineTo(size * .14, 0); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(size * .19, 0, size * .12, size * .075, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c9fbff';
      ctx.beginPath(); ctx.arc(size * .34, 0, size * .075, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  /** Luciérnagas con brillo (o brasas rojas si el jefe está furioso). */
  drawFireflies(ctx, clock, enraged) {
    const count = this.mood.flies;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
      const seed = hash(i + 0.37);
      let x, y;
      if (enraged) {
        const rise = fract(seed + clock * (0.05 + hash(i + 4) * 0.05));
        x = this.width * hash(i + 7) + Math.sin(clock * 1.3 + i) * 12;
        y = this.height * (1.02 - rise * 1.1);
      } else {
        x = this.width * (0.04 + 0.92 * hash(i + 11)) + Math.sin(clock * (0.3 + seed * 0.4) + i) * 22;
        y = this.height * (0.16 + 0.62 * hash(i + 21)) + Math.cos(clock * (0.25 + seed * 0.3) + i * 2) * 16;
      }
      const pulse = 0.5 + 0.5 * Math.sin(clock * (1.4 + seed * 1.6) + i * 1.4);
      drawGlow(ctx, enraged ? '255,120,80' : '220,255,120', x, y, 7 + pulse * 5, 0.25 + pulse * 0.5);
    }
    ctx.restore();
  }

  /** Lluvia, salpicaduras en el agua y relámpagos: por encima de los personajes. */
  drawWeather(ctx, clock, calm = false) {
    const { width, height } = this, m = this.mood;
    if (m.rain > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(190,230,240,.32)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      const slant = 0.18, len = 16;
      ctx.beginPath();
      for (let i = 0; i < m.rain; i++) {
        const speed = 620 + hash(i) * 280;
        const x = fract(hash(i + 1) + clock * 0.03) * (width + 60) - 30;
        const y = fract(hash(i + 2) + clock * speed / height) * (height + 40) - 20;
        const l = len * (0.6 + hash(i + 3) * 0.8);
        ctx.moveTo(x - slant * y * 0.05, y); ctx.lineTo(x - slant * (y * 0.05 + l), y + l);
      }
      ctx.stroke();
      // Salpicaduras deterministas sobre el agua.
      ctx.strokeStyle = 'rgba(200,245,240,.35)'; ctx.lineWidth = 1;
      const splashes = Math.round(m.rain / 4);
      for (let i = 0; i < splashes; i++) {
        const cycle = clock * (1.6 + hash(i + 40) * 0.8) + hash(i + 41);
        const q = fract(cycle), n = Math.floor(cycle);
        const band = WATER_BANDS[(i + n) % 2];
        const u = band.u0 + (band.u1 - band.u0) * hash(i * 13.1 + n * 7.7);
        const v = band.v0 + (band.v1 - band.v0) * hash(i * 5.3 + n * 3.1);
        const p = this.toScreen(u, v), r = (2 + q * 10) * Math.max(0.6, this.cover.scale);
        ctx.globalAlpha = 1 - q;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.3, 0, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }
    if (this.lightning > 0) {
      const l = this.lightning;
      // Dos parpadeos, como un relámpago de verdad.
      const flicker = calm ? l * 0.3 : l > 0.8 ? 1 : l > 0.62 ? 0.25 : l > 0.45 ? 0.8 : l * 0.9;
      ctx.save();
      ctx.fillStyle = `rgba(210,220,255,${0.32 * flicker})`;
      ctx.fillRect(0, 0, width, height);
      if (this.bolt && l > 0.35) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        for (const [w, a] of [[9, 0.18], [3.5, 0.55], [1.4, 1]]) {
          ctx.strokeStyle = `rgba(225,232,255,${a * flicker})`; ctx.lineWidth = w;
          ctx.beginPath();
          this.bolt.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }
}
