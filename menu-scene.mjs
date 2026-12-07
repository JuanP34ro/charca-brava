/**
 * Charca Brava · menú vivo.
 * La luna detrás del título; de vez en cuando la silueta de Don Zumbón la cruza volando; un
 * brillo recorre las espadas de Solar y Lunar; y al pulsar JUGAR las ranas saltan y la cámara
 * se zambulle en la charca. Solo presentación: nada de esto toca la partida ni sus tiempos.
 * Con «Reducir movimiento» la luna queda quieta y no hay vuelo, brillo ni zambullida.
 */
import { glowSprite } from './fx.mjs?v=blade-1';

const TAU = Math.PI * 2;
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const ease = n => { const p = clamp(n); return p * p * (3 - 2 * p); };
const easeOut = n => 1 - (1 - clamp(n)) ** 3;
const modulo = (n, m) => ((n % m) + m) % m;
const hash = k => { const n = Math.sin(k * 12.9898) * 43758.5453; return n - Math.floor(n); };
const usable = img => img?.naturalWidth > 0;

/** Vuelo de Don Zumbón: cada `period` segundos cruza durante `duration`. */
export const FLYBY = Object.freeze({ period: 14, duration: 3.8, offset: 3 });
const HOVER = [.3, .56]; // tramo del vuelo en que se queda delante de la luna
const MOON_DISC = .856;    // radio del disco en menu-moon.webp, en fracción de medio lado (tools/montar_ambiente.py)
/** Brillo de las espadas: Solar y Lunar por turnos, en reposo entre sus saltitos del menú. */
export const GLEAM = Object.freeze({ period: 9.6, duration: .62, at: Object.freeze({ left: 1.75, right: 4.15 }) });
/** Zambullida al pulsar JUGAR: salto, chapuzón (`splash`) y llegada a la charca (`time`). */
export const DIVE = Object.freeze({ time: .95, splash: .42 });

/** Luna a la derecha del título (caja del <h1> sin transformaciones, en píxeles CSS). */
export function menuMoon(title) {
  if (!title || !(title.w > 0) || !(title.h > 0)) return null;
  const r = clamp(title.h * .3, 26, 60);
  return { x: title.x + title.w * .87, y: title.y + title.h * .14, r };
}

/** 0..1 mientras Don Zumbón cruza; null el resto del tiempo. */
export function flybyProgress(clock) {
  const t = clock - FLYBY.offset;
  if (t < 0) return null;
  const local = modulo(t, FLYBY.period);
  return local < FLYBY.duration ? local / FLYBY.duration : null;
}

/** 0..1 mientras el brillo recorre la espada de ese lado; null el resto del tiempo. */
export function gleamProgress(clock, side) {
  const t = modulo(clock - (GLEAM.at[side] ?? 0), GLEAM.period);
  return t < GLEAM.duration ? t / GLEAM.duration : null;
}

/** Zoom de la cámara durante la zambullida: se acerca al agua y, tras el chapuzón, se abre. */
export function diveZoom(t) {
  if (!(t >= 0) || t >= DIVE.time) return 1;
  if (t < DIVE.splash) { const p = t / DIVE.splash; return 1 + .14 * p * p; }
  return 1 + .1 * (1 - easeOut((t - DIVE.splash) / (DIVE.time - DIVE.splash)));
}

let moonCache = null, shadowCache = null;
function moonSprite(r, dpr) {
  const px = Math.max(8, Math.round(r * dpr));
  if (moonCache?.px === px) return moonCache.canvas;
  const size = px * 2 + 4, c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), m = size / 2;
  const fill = g.createRadialGradient(m - px * .3, m - px * .35, px * .1, m, m, px);
  fill.addColorStop(0, '#fffbf0'); fill.addColorStop(.6, '#ffe8bd'); fill.addColorStop(1, '#ffd197');
  g.fillStyle = fill; g.beginPath(); g.arc(m, m, px, 0, TAU); g.fill();
  // Mares suaves y una sombra cálida abajo a la derecha, como en el cuadro de la charca.
  g.save(); g.clip();
  g.fillStyle = 'rgba(222,160,104,.16)';
  for (const [u, v, a, b] of [[-.32, -.12, .3, .22], [.18, .22, .26, .18], [.3, -.34, .16, .12], [-.08, .45, .18, .1]]) {
    g.beginPath(); g.ellipse(m + u * px, m + v * px, a * px, b * px, .4, 0, TAU); g.fill();
  }
  const shade = g.createRadialGradient(m - px * .5, m - px * .5, px * .6, m, m, px * 1.5);
  shade.addColorStop(0, 'rgba(170,96,64,0)'); shade.addColorStop(1, 'rgba(170,96,64,.2)');
  g.fillStyle = shade; g.fillRect(0, 0, size, size);
  g.restore();
  moonCache = { px, canvas: c };
  return c;
}

/** Silueta oscura de Don Zumbón (de perfil, mira a la izquierda), recortada de su dibujo. */
function beetleShadow(img) {
  if (shadowCache?.img === img) return shadowCache.canvas;
  const c = document.createElement('canvas');
  c.width = 200; c.height = Math.max(1, Math.round(200 * img.naturalHeight / img.naturalWidth));
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#050b12'; g.fillRect(0, 0, c.width, c.height);
  shadowCache = { img, canvas: c };
  return c;
}

let cloudCache = null;
function nightCloud() {
  if (cloudCache) return cloudCache;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(9,17,31,.95)'); grad.addColorStop(.5, 'rgba(9,17,31,.82)'); grad.addColorStop(1, 'rgba(9,17,31,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return (cloudCache = c);
}

/**
 * Cielo del menú: la luna y, a veces, Don Zumbón cruzándola a lo lejos. `hide` es la luna del
 * cuadro de fondo, que en vertical asoma en una esquina: una nube oscura la tapa para que no
 * se vean dos lunas.
 */
export function drawMenuSky(ctx, { moon, hide, clock = 0, moving = true, beetle, moonImg, width = 390, dpr = 1 } = {}) {
  if (!moon) return;
  if (hide && hide.r > 0 && Math.hypot(hide.x - moon.x, hide.y - moon.y) > moon.r + hide.r) {
    const d = hide.r * 6;
    ctx.drawImage(nightCloud(), hide.x - d / 2, hide.y - d / 2, d, d);
  }
  const breathe = moving ? Math.sin(clock * .8) * .05 : 0;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const painted = usable(moonImg);
  ctx.globalAlpha = (painted ? .38 : .55) + breathe;
  const halo = moon.r * 5;
  ctx.drawImage(glowSprite('255,214,150', .12), moon.x - halo / 2, moon.y - halo / 2, halo, halo);
  ctx.restore();
  if (painted) {
    // Luna pintada (menu-moon.webp): el disco ocupa el 85,6 % del medio lado; el resto es su halo.
    const d = moon.r * 2 / MOON_DISC;
    ctx.drawImage(moonImg, moon.x - d / 2, moon.y - d / 2, d, d);
  } else {
    const disc = moonSprite(moon.r, dpr), d = disc.width / dpr;
    ctx.drawImage(disc, moon.x - d / 2, moon.y - d / 2, d, d);
  }
  const p = moving ? flybyProgress(clock) : null;
  if (p === null || !usable(beetle)) return;
  // Entra por la derecha, se queda un instante delante de la luna mirando a la charca y se va
  // por la izquierda, subiendo.
  const size = moon.r * 1.3, from = width + size, to = -size, drift = moon.r * .35;
  let x, y, tilt;
  if (p < HOVER[0]) {
    const k = easeOut(p / HOVER[0]);
    x = from + (moon.x - from) * k; y = moon.y - moon.r * .7 * (1 - k); tilt = -.1 * (1 - k);
  } else if (p < HOVER[1]) {
    const k = (p - HOVER[0]) / (HOVER[1] - HOVER[0]);
    x = moon.x - drift * k; y = moon.y + Math.sin(k * Math.PI) * moon.r * .1; tilt = .1 * Math.sin(k * Math.PI);
  } else {
    const k = (p - HOVER[1]) / (1 - HOVER[1]);
    x = moon.x - drift + (to - moon.x + drift) * k * k; y = moon.y - moon.r * 1.6 * k * k; tilt = .16 * k;
  }
  y += Math.sin(clock * 9) * moon.r * .04;
  const shadow = beetleShadow(beetle), h = size * shadow.height / shadow.width;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  // Alas que zumban: dos borrones translúcidos sobre el caparazón.
  ctx.fillStyle = 'rgba(5,11,18,.42)';
  for (const [k, phase] of [[0, 0], [1, 1.9]]) {
    const flap = Math.sin(clock * 46 + phase);
    ctx.save();
    ctx.translate(size * (.12 + k * .08), -h * .22);
    ctx.rotate(-.5 - k * .25 + flap * .45);
    ctx.beginPath(); ctx.ellipse(size * .3, 0, size * .38, size * (.07 + .05 * Math.abs(flap)), 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.drawImage(shadow, -size / 2, -h / 2, size, h);
  // Ojos encendidos: lo único que se ve de él fuera de la luna.
  ctx.globalCompositeOperation = 'lighter';
  const eye = glowSprite('255,96,64', .3), blink = .75 + .25 * Math.sin(clock * 5.3);
  for (const [u, v, s] of [[-.19, -.03, .16], [-.31, -.01, .12]]) {
    ctx.globalAlpha = blink;
    ctx.drawImage(eye, u * size - s * size / 2, v * size - s * size / 2, s * size, s * size);
  }
  ctx.restore();
}

/** Estrella de cuatro puntas (destello en la punta de la espada). */
function sparkle(ctx, x, y, r, turn) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(turn);
  ctx.beginPath();
  for (let i = 0; i < 2; i++) {
    const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), w = r * .16;
    ctx.moveTo(-r * c, -r * s); ctx.lineTo(-w * s, w * c); ctx.lineTo(r * c, r * s); ctx.lineTo(w * s, -w * c); ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

/** Un brillo que sube por la hoja, de la guarda a la punta, y un destello al llegar. */
export function drawSwordGleam(ctx, sword, p) {
  if (!sword || !(p >= 0) || p > 1) return;
  const { hilt, tip } = sword, dx = tip.x - hilt.x, dy = tip.y - hilt.y, len = Math.hypot(dx, dy);
  if (len < 4) return;
  const run = clamp(p / .72), head = .1 + .9 * ease(run), tail = Math.max(.08, head - .3);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (run < 1) {
    const ax = hilt.x + dx * tail, ay = hilt.y + dy * tail, bx = hilt.x + dx * head, by = hilt.y + dy * head;
    const g = ctx.createLinearGradient(ax, ay, bx, by);
    g.addColorStop(0, 'rgba(255,255,240,0)'); g.addColorStop(1, 'rgba(255,255,240,.9)');
    ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, run * 1.1 + .05));
    ctx.strokeStyle = g; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, len * .05);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    const glow = len * .34;
    ctx.drawImage(glowSprite('255,250,220', .2), bx - glow / 2, by - glow / 2, glow, glow);
  }
  const star = clamp((p - .6) / .4);
  if (star > 0) {
    const s = Math.sin(Math.PI * star), r = len * .26 * s;
    ctx.globalAlpha = s;
    ctx.drawImage(glowSprite('255,245,200', .25), tip.x - r, tip.y - r, r * 2, r * 2);
    ctx.fillStyle = '#fffbe8';
    sparkle(ctx, tip.x, tip.y, r, star * .9);
  }
  ctx.restore();
}

/**
 * Chapuzón en el nenúfar (coordenadas del mundo, bajo la cámara): anillos que se abren y gotas
 * que saltan. `t` son los segundos desde que se pulsó JUGAR.
 */
export function drawDiveWater(ctx, t, pad) {
  if (!pad || !(t >= DIVE.splash) || t >= DIVE.time + .5) return;
  const q = t - DIVE.splash, span = DIVE.time + .5 - DIVE.splash;
  ctx.save();
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const k = clamp((q - i * .1) / (span - .2));
    if (k <= 0 || k >= 1) continue;
    const rx = pad.rx * (.35 + 1.05 * easeOut(k));
    ctx.globalAlpha = .55 * (1 - k);
    ctx.strokeStyle = '#d6fff3';
    ctx.beginPath(); ctx.ellipse(pad.x, pad.y, rx, rx * pad.ry / pad.rx, 0, 0, TAU); ctx.stroke();
  }
  ctx.fillStyle = '#e6fff8';
  for (let i = 0; i < 16; i++) {
    const life = .55, k = q / life;
    if (k >= 1) break;
    const a = Math.PI * (1.08 + .84 * hash(i + .3)), v = pad.rx * (.55 + .5 * hash(i + 1.7));
    const x = pad.x + Math.cos(a) * v * k * 1.1, y = pad.y + pad.ry * .2 + Math.sin(a) * v * .9 * k + v * 2.2 * k * k;
    ctx.globalAlpha = .8 * (1 - k);
    ctx.beginPath(); ctx.arc(x, y, 1.4 + 2.2 * hash(i + 4.1) * (1 - k * .5), 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/** Velo de pantalla: el agua se acerca, destello del chapuzón y vuelta a la noche. */
export function drawDiveVeil(ctx, t, width, height) {
  if (!(t >= 0) || t >= DIVE.time) return;
  ctx.save();
  if (t < DIVE.splash) {
    const p = t / DIVE.splash;
    ctx.fillStyle = `rgba(6,52,62,${(.32 * p * p).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  } else {
    const q = (t - DIVE.splash) / (DIVE.time - DIVE.splash);
    ctx.fillStyle = `rgba(6,52,62,${(.32 * (1 - easeOut(q))).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
    const flash = clamp(1 - (t - DIVE.splash) / .24);
    if (flash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(190,255,236,${(.42 * flash * flash).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }
  ctx.restore();
}
