// Prólogo y epílogo: viñetas pintadas (docs/DIBUJOS.md, quinta tanda) con movimiento de cámara,
// rótulos de cine y luz encima. Solo presentación: no toca reglas, tiempos ni puntos.
import { glowSprite } from './fx.mjs?v=blade-1';

/** Viñetas (tools/montar_cine.py): 1024×1536, se cargan aparte, sin retrasar la pantalla de carga. */
export const FILM_FILES = Object.freeze({
  zumbonLlega: 'cine-1-zumbon-llega.webp?v=cine-1', ranas: 'cine-2-ranas.webp?v=cine-1',
  fiesta: 'cine-3-fiesta.webp?v=cine-1', zumbonSeVa: 'cine-4-zumbon-se-va.webp?v=cine-1'
});

const NIGHT = ['#fff6c8', '#9ff07a'], VILLAIN = ['#f3d7ff', '#b678ff'], HEROES = ['#fff2c4', '#9fe8ff'], LOGO = ['#fff7d1', '#ffc94d'];

/**
 * Cada plano: `img` (null = la charca viva del juego, detrás), de `from` a `to` en segundos, con fundidos
 * de `fade`. `cam`: [inicio, final] como [x, y, zoom], el punto de la viñeta (0–1) que queda en el centro.
 * Los rótulos van abajo, sobre el agua; `line` es lo que dice un personaje.
 */
export const FILMS = Object.freeze({
  prologue: {
    duration: 17.4, fade: .7,
    shots: [
      { img: null, from: 0, to: 4.3 },
      { img: 'zumbonLlega', from: 3.7, to: 9.4, cam: [[.5, .2, 1.3], [.45, .5, 1]], fx: 'night' },
      { img: 'ranas', from: 8.8, to: 17.4, cam: [[.5, .12, 1.25], [.5, .5, 1]], fx: 'night' }
    ],
    captions: [
      { from: .5, to: 3.6, kicker: 'ÉRASE UNA VEZ', title: 'UNA CHARCA TRANQUILA', colors: NIGHT },
      { from: 4.6, to: 8.8, kicker: 'HASTA QUE LLEGÓ', title: 'DON ZUMBÓN', line: '«¡Esta charca será mi merienda!»', colors: VILLAIN },
      { from: 9.7, to: 13.7, kicker: 'PERO DOS RANAS DE BARRIO', title: 'DIJERON QUE NO', colors: HEROES },
      { from: 14.1, to: 16.8, kicker: '¡A LAS ESPADAS!', title: 'CHARCA BRAVA', colors: LOGO, big: true }
    ]
  },
  epilogue: {
    duration: 17.6, fade: .7,
    shots: [
      { img: null, from: 0, to: 3.4 },
      { img: 'fiesta', from: 2.8, to: 9, cam: [[.5, .14, 1.32], [.5, .42, 1]], fx: 'petals' },
      { img: 'zumbonSeVa', from: 8.4, to: 17.6, cam: [[.6, .36, 1.45], [.5, .46, 1]], fx: 'dawn', sun: [.645, .55] }
    ],
    captions: [
      { from: .3, to: 3, kicker: 'Y POR FIN', title: 'AMANECIÓ EN LA CHARCA', colors: HEROES },
      { from: 3.8, to: 8.3, kicker: 'SOLAR Y LUNAR', title: '¡LA CHARCA ESTÁ A SALVO!', colors: LOGO },
      { from: 9.2, to: 13.4, kicker: 'Y DON ZUMBÓN…', title: 'SE QUEDÓ SIN MERIENDA', colors: VILLAIN },
      { from: 13.9, to: 17.3, kicker: 'GRACIAS POR JUGAR', title: 'FIN', colors: LOGO, big: true }
    ]
  }
});

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = n => { const p = clamp(n); return p * p * (3 - 2 * p); };
const mix = (a, b, t) => a + (b - a) * t;
/** Sube en `fade` segundos al empezar y baja otros tantos al acabar. */
const window01 = (t, from, to, fade) => ease((t - from) / fade) * (1 - ease((t - (to - fade)) / fade));

/** Qué se ve en el instante `t`: planos con su opacidad y cámara, rótulos con la suya y las franjas de cine. */
export function filmFrame(film, t, { moving = true } = {}) {
  const f = film.fade;
  const shots = film.shots.map((s, i) => {
    // El primer plano ya está en pantalla al empezar; el último se funde con la charca al acabar.
    const alpha = s.img ? ease((t - s.from) / f) * (1 - ease((t - (s.to - f)) / f)) : (i === 0 ? 1 - ease((t - (s.to - f)) / f) : 0);
    let cam = null;
    if (s.cam) {
      const p = moving ? ease((t - s.from) / (s.to - s.from)) : 1;
      cam = { x: mix(s.cam[0][0], s.cam[1][0], p), y: mix(s.cam[0][1], s.cam[1][1], p), z: mix(s.cam[0][2], s.cam[1][2], p) };
    }
    return { img: s.img, fx: s.fx || '', sun: s.sun || null, alpha: clamp(alpha), cam, local: t - s.from };
  });
  const captions = film.captions.map(c => ({ ...c, alpha: window01(t, c.from, c.to, .45) })).filter(c => c.alpha > .001);
  const bars = ease(t / .6) * (1 - ease((t - film.duration + .6) / .6));
  return { shots, captions, bars, done: t >= film.duration };
}

/** Encaje «cubrir» con zoom hacia el punto de la cámara, sin dejar nunca bordes vacíos. */
export function coverRect(iw, ih, W, H, cam = { x: .5, y: .5, z: 1 }) {
  const scale = Math.max(W / iw, H / ih) * Math.max(1, cam.z);
  const w = iw * scale, h = ih * scale;
  const x = clamp(W / 2 - cam.x * w, W - w, 0), y = clamp(H / 2 - cam.y * h, H - h, 0);
  return { x, y, w, h };
}

const hash = k => { const n = Math.sin(k * 12.9898) * 43758.5453; return n - Math.floor(n); };

/** Luciérnagas, pétalos o rayos de sol encima de la viñeta (nada si se reduce el movimiento). */
function drawOverlay(ctx, kind, alpha, local, W, H, moving, sun) {
  if (!moving || alpha <= .01 || !kind) return;
  ctx.save();
  if (kind === 'night') {
    ctx.globalCompositeOperation = 'lighter';
    const glow = glowSprite('190,255,150', .3);
    for (let i = 0; i < 14; i++) {
      const x = (hash(i) + local * (.012 + hash(i + 7) * .02) * (hash(i + 3) < .5 ? -1 : 1) + 1) % 1 * W;
      const y = (.35 + hash(i + 11) * .55) * H + Math.sin(local * (.8 + hash(i + 5)) + i) * H * .02;
      const r = (5 + hash(i + 13) * 7) * (.6 + .4 * Math.sin(local * (2 + hash(i + 2) * 2) + i * 2));
      ctx.globalAlpha = alpha * .8;
      ctx.drawImage(glow, x - r, y - r, r * 2, r * 2);
    }
  } else if (kind === 'petals') {
    for (let i = 0; i < 18; i++) {
      const fall = (hash(i + 4) + local * (.06 + hash(i + 9) * .05)) % 1;
      const x = (hash(i) + Math.sin(local * .9 + i) * .03) * W, y = (fall * 1.1 - .05) * H;
      const r = 4 + hash(i + 6) * 5;
      ctx.globalAlpha = alpha * .85;
      ctx.fillStyle = i % 3 ? '#ff9ec7' : '#ffd1e3';
      ctx.save(); ctx.translate(x, y); ctx.rotate(local * (1 + hash(i + 1) * 2) + i);
      ctx.beginPath(); ctx.ellipse(0, 0, r, r * .45, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  } else if (kind === 'dawn' && sun) {
    // Rayos que nacen del sol pintado, solo por encima del horizonte.
    ctx.globalCompositeOperation = 'lighter';
    const x = sun.x, y = sun.y, L = Math.hypot(W, H);
    ctx.beginPath(); ctx.rect(0, 0, W, y); ctx.clip();
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * .32 + Math.sin(local * .4 + i) * .04;
      const g = ctx.createLinearGradient(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L);
      g.addColorStop(0, 'rgba(255,214,150,.16)'); g.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.globalAlpha = alpha * (.5 + .5 * Math.sin(local * .7 + i * 1.7));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a - .05) * L, y + Math.sin(a - .05) * L); ctx.lineTo(x + Math.cos(a + .05) * L, y + Math.sin(a + .05) * L);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

/** Rótulo: antetítulo, título con degradado y, si lo hay, lo que dice el personaje. Se encoge en pantallas estrechas. */
function drawCaption(ctx, c, W, H, bottom) {
  const room = Math.min(W * .9, 560);
  let big = Math.round(Math.min(c.big ? 64 : 40, W * (c.big ? .15 : .085))), small = Math.round(Math.max(11, big * (c.big ? .26 : .36)));
  const y = bottom - (c.line ? big * 1.5 : big * .9);
  const rise = (1 - c.alpha) * 12;
  ctx.save();
  ctx.globalAlpha = c.alpha;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const font = (w, px) => `${w} ${px}px ui-rounded, "Avenir Next", system-ui, sans-serif`;
  ctx.font = font(900, big);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0.04em';
  const wide = ctx.measureText(c.title).width;
  if (wide > room) big = Math.max(18, Math.floor(big * room / wide));
  ctx.font = font(800, small);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0.28em';
  const kw = ctx.measureText(c.kicker).width;
  if (kw > room) { small = Math.max(9, Math.floor(small * room / kw)); ctx.font = font(800, small); }
  ctx.fillStyle = 'rgba(255,240,215,.92)';
  ctx.fillText(c.kicker, W / 2, y - big * .85 + rise);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0.04em';
  ctx.font = font(900, big);
  ctx.lineWidth = Math.max(4, big * .16); ctx.strokeStyle = 'rgba(10,4,26,.88)';
  ctx.strokeText(c.title, W / 2, y + rise);
  const grad = ctx.createLinearGradient(0, y - big / 2, 0, y + big / 2);
  grad.addColorStop(0, c.colors[0]); grad.addColorStop(1, c.colors[1]);
  ctx.fillStyle = grad; ctx.fillText(c.title, W / 2, y + rise);
  if (c.line) {
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0';
    let px = Math.round(Math.max(13, big * .42));
    ctx.font = `italic 700 ${px}px ui-rounded, "Avenir Next", system-ui, sans-serif`;
    const lw = ctx.measureText(c.line).width;
    if (lw > room) { px = Math.max(11, Math.floor(px * room / lw)); ctx.font = `italic 700 ${px}px ui-rounded, "Avenir Next", system-ui, sans-serif`; }
    ctx.lineWidth = Math.max(3, px * .2); ctx.strokeText(c.line, W / 2, y + big * 1.05 + rise);
    ctx.fillStyle = '#ffe3fb'; ctx.fillText(c.line, W / 2, y + big * 1.05 + rise);
  }
  const lw = Math.min(W * .35, 200) * clamp(c.alpha * 1.3);
  const line = ctx.createLinearGradient(W / 2 - lw, 0, W / 2 + lw, 0);
  line.addColorStop(0, 'rgba(255,230,170,0)'); line.addColorStop(.5, 'rgba(255,230,170,.9)'); line.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = line; ctx.fillRect(W / 2 - lw, y + big * (c.line ? 1.55 : .72) + rise, lw * 2, 2);
  ctx.restore();
}

/**
 * Dibuja el instante `frame` (de filmFrame) sobre la escena del juego: viñetas, luz, franjas y rótulos.
 * `images`: las viñetas cargadas (si falta una, se ve la charca viva con su rótulo).
 */
export function drawFilm(ctx, frame, images, { width: W, height: H, moving = true, safeTop = 0, safeBottom = 0 }) {
  ctx.save();
  for (const s of frame.shots) {
    const img = s.img && images[s.img];
    if (!img || !(img.naturalWidth > 0) || s.alpha <= .002) continue;
    const r = coverRect(img.naturalWidth, img.naturalHeight, W, H, s.cam || undefined);
    ctx.globalAlpha = s.alpha;
    ctx.drawImage(img, r.x, r.y, r.w, r.h);
    const sun = s.sun ? { x: r.x + s.sun[0] * r.w, y: r.y + s.sun[1] * r.h } : null;
    drawOverlay(ctx, s.fx, s.alpha, s.local, W, H, moving, sun);
    ctx.globalAlpha = 1;
  }
  // Sombra abajo para que los rótulos se lean sobre cualquier dibujo.
  const shade = Math.max(...frame.captions.map(c => c.alpha), 0) * .85;
  if (shade > .01) {
    const g = ctx.createLinearGradient(0, H * .55, 0, H);
    g.addColorStop(0, 'rgba(6,8,22,0)'); g.addColorStop(1, 'rgba(6,8,22,.78)');
    ctx.globalAlpha = shade; ctx.fillStyle = g; ctx.fillRect(0, H * .55, W, H * .45); ctx.globalAlpha = 1;
  }
  // Franjas de cine.
  const bar = (Math.min(H * .07, 56) + 0) * frame.bars;
  if (bar > .5) {
    ctx.fillStyle = '#04050c';
    ctx.fillRect(0, 0, W, bar + safeTop * frame.bars);
    ctx.fillRect(0, H - bar - safeBottom * frame.bars, W, bar + safeBottom * frame.bars);
  }
  const bottom = H - Math.min(H * .07, 56) - safeBottom - Math.max(18, H * .05);
  for (const c of frame.captions) drawCaption(ctx, c, W, H, bottom);
  ctx.restore();
}
