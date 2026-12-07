/**
 * Charca Brava · escenario vivo.
 * Fondo en caché (una sola imagen por fotograma), color de ambiente por oleada,
 * destellos y reflejo de la luna en el agua, niebla, peces bajo la superficie,
 * luciérnagas, lluvia y tormenta con relámpagos. Todo es determinista respecto
 * al reloj del juego salvo los relámpagos, que llevan su propio temporizador.
 */
import { glowSprite, drawGlow } from './fx.mjs';

const TAU = Math.PI * 2;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const fract = n => n - Math.floor(n);
const hash = n => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);

// Zonas de la ilustración pond.webp en coordenadas normalizadas de la imagen.
const MOON_REFLECTION = { u: 0.655, v0: 0.16, v1: 0.36 };
const PAD = { u: 0.5, v: 0.537, ru: 0.189, rv: 0.084 };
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

export class Ambient {
  constructor() {
    this.cache = null; this.cacheKey = '';
    this.cover = { scale: 1, ox: 0, oy: 0, iw: 1536, ih: 1024 };
    this.width = 1; this.height = 1;
    this.lightning = 0; this.nextBolt = 3; this.bolt = null;
    this.mood = mood('menu', 1, false);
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
  update(dt, { phase, wave, enraged }) {
    this.mood = mood(phase, wave, enraged);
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
  drawBase(ctx, { clock, phase }) {
    const { width, height } = this;
    if (this.cache) ctx.drawImage(this.cache, 0, 0, width, height);
    const m = this.mood;
    if (m.tint) { ctx.fillStyle = `rgba(${m.tint},${m.tintAlpha})`; ctx.fillRect(0, 0, width, height); }
    ctx.save();
    this.drawFish(ctx, clock);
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
