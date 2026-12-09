// Charca Brava · Aventura — escenario pintado.
// El suelo de cada nivel se pinta una sola vez: agua honda con reflejos, hierba a pinceladas, caminos de losas
// con musgo, el bosque que cierra el mapa, sombras suaves y el tono del anochecer. Aquí también se pintan, una
// vez por tamaño de casilla, los árboles, las rocas, los cofres, el molino y demás cosas del mundo.
// Todo en unidades de casilla (el lienzo se escala por S). Sin shadowBlur ni ctx.filter: en iPhone cuestan
// demasiado; los desenfoques se hacen reduciendo y ampliando, y miles de pinceladas se juntan por color.

import { SUELO } from './nucleo.mjs';

const TAU = Math.PI * 2;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export function lienzo(w, h) {
  const c = typeof OffscreenCanvas !== 'undefined' && !globalThis.document ? new OffscreenCanvas(w, h) : document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}

/** Azar con semilla (cada nivel se pinta siempre igual). */
export function azar(semilla = 1) {
  let n = semilla >>> 0;
  return () => { n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ───────────────────────── herramientas de pintor ─────────────────────────
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgba = (c, a = 1) => `rgba(${clamp(c[0] | 0, 0, 255)},${clamp(c[1] | 0, 0, 255)},${clamp(c[2] | 0, 0, 255)},${a})`;
const aclarar = (c, v) => [c[0] + v, c[1] + v, c[2] + v];

// Manchas suaves: un degradado radial por color, pintado una vez y reutilizado (mucho más barato que crear miles).
const MANCHAS = new Map();
function mancha(color) {
  let c = MANCHAS.get(color);
  if (!c) {
    c = lienzo(64, 64);
    const q = c.getContext('2d'), k = hex(color);
    const gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(k, 1)); gr.addColorStop(.35, rgba(k, .72)); gr.addColorStop(.7, rgba(k, .24)); gr.addColorStop(1, rgba(k, 0));
    q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
    MANCHAS.set(color, c);
  }
  return c;
}
/** Relieve de una losa: claro arriba a la izquierda y oscuro abajo a la derecha, en un solo dibujo. */
let RELIEVE = null;
function relieve() {
  if (RELIEVE) return RELIEVE;
  const c = lienzo(64, 64), q = c.getContext('2d');
  for (const [x, y, r, color] of [[22, 21, 19, 'rgba(255,242,214,A)'], [42, 43, 21, 'rgba(0,0,0,A)']]) {
    const gr = q.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, color.replace('A', '.15')); gr.addColorStop(.5, color.replace('A', '.08')); gr.addColorStop(1, color.replace('A', '0'));
    q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
  }
  return (RELIEVE = c);
}

function pon(g, color, x, y, rx, a, ry = rx) {
  if (a <= 0) return;
  g.globalAlpha = Math.min(1, a);
  g.drawImage(mancha(color), x - rx, y - ry, rx * 2, ry * 2);
  g.globalAlpha = 1;
}

/** Pinceladas agrupadas por color: miles de trazos en unas pocas llamadas a fill o stroke. */
class Lotes {
  constructor(orden = []) { this.m = new Map(orden.map(c => [c, new Path2D()])); }
  de(color) { let p = this.m.get(color); if (!p) this.m.set(color, p = new Path2D()); return p; }
  hoja(color, x, y, rx, ry, giro) { const p = this.de(color); p.moveTo(x + rx * Math.cos(giro), y + rx * Math.sin(giro)); p.ellipse(x, y, rx, ry, giro, 0, TAU); }
  brizna(color, x, y, l, a, curva) {
    const p = this.de(color), ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l;
    p.moveTo(x, y); p.quadraticCurveTo((x + ex) / 2 + curva, (y + ey) / 2, ex, ey);
  }
  rellenar(g) { for (const [c, p] of this.m) { g.fillStyle = c; g.fill(p); } }
  trazar(g, ancho) { g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = ancho; for (const [c, p] of this.m) { g.strokeStyle = c; g.stroke(p); } }
}

/** Ruido de valor suave (para que la hierba, el bosque y las piedras cambien a manchas grandes). */
function ruido(W, H, celda, rnd) {
  const gw = Math.ceil(W / celda) + 2, gh = Math.ceil(H / celda) + 2;
  const v = new Float32Array(gw * gh).map(() => rnd());
  const s = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / celda, fy = y / celda, ix = Math.floor(fx), iy = Math.floor(fy);
    const tx = s(fx - ix), ty = s(fy - iy), i = clamp(iy, 0, gh - 2) * gw + clamp(ix, 0, gw - 2);
    const a = v[i] + (v[i + 1] - v[i]) * tx, b = v[i + gw] + (v[i + gw + 1] - v[i + gw]) * tx;
    return a + (b - a) * ty;
  };
}

/** Desenfoque barato: reducir a la mitad varias veces (luego se amplía al dibujarlo). */
function reducir(c, veces) {
  let cur = c;
  for (let i = 0; i < veces; i++) {
    const n = lienzo(Math.max(1, cur.width >> 1), Math.max(1, cur.height >> 1)), q = n.getContext('2d');
    q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high';
    q.drawImage(cur, 0, 0, n.width, n.height);
    cur = n;
  }
  return cur;
}

// Luz del atardecer: viene de arriba a la izquierda.
const LUZ = (() => { const v = [-.5, -.62, .6], n = Math.hypot(...v); return v.map(x => x / n); })();

const PALETAS = {
  verde: ['#0d2115', '#183820', '#25512a', '#376d32', '#518c3a', '#7fb24a', '#c6de7a'],
  oliva: ['#16230e', '#253b19', '#3a5722', '#56782a', '#799a32', '#a9bd45', '#e2e08a'],
  sauce: ['#0b201d', '#13352c', '#1e4e39', '#2f6b45', '#488c50', '#76b265', '#bde09a'],
  noche: ['#0a1b20', '#122d36', '#1b4545', '#2a6152', '#40805c', '#69a46e', '#aad29c']
};

/**
 * Copa de árbol pintada hoja a hoja: varios bultos, cada uno con su luz (arriba a la izquierda) y su sombra.
 * Coordenadas en casillas.
 */
export function copa(g, cx, cy, R, pal, rnd, { hojas = 650, lobulos = 9, hoja = .085, colgantes = 0 } = {}) {
  const lob = [{ x: cx, y: cy + R * .05, r: R * .62 }];
  for (let i = 0; i < lobulos; i++) {
    const a = (i / lobulos) * TAU + (rnd() - .5) * .6, d = R * (.42 + rnd() * .14);
    lob.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * .82, r: R * (.36 + rnd() * .16) });
  }
  lob.sort((a, b) => a.y - b.y);
  // Silueta oscura: lo que asoma entre los bultos.
  g.fillStyle = pal[0]; g.beginPath();
  for (const l of lob) { g.moveTo(l.x + l.r * 1.05, l.y); g.arc(l.x, l.y, l.r * 1.05, 0, TAU); }
  g.fill();
  const area = lob.reduce((s, l) => s + l.r * l.r, 0);
  for (const l of lob) {
    const gr = g.createLinearGradient(l.x - l.r * .7, l.y - l.r * .8, l.x + l.r * .6, l.y + l.r * .8);
    gr.addColorStop(0, pal[3]); gr.addColorStop(1, pal[1]);
    g.fillStyle = gr; g.beginPath(); g.arc(l.x, l.y, l.r, 0, TAU); g.fill();
    const lotes = new Lotes(pal.slice(1));
    const n = Math.round(hojas * l.r * l.r / area);
    for (let k = 0; k < n; k++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * l.r * 1.03;
      const x = l.x + Math.cos(a) * d, y = l.y + Math.sin(a) * d;
      const nx = (x - l.x) / l.r, ny = (y - l.y) / l.r, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const gx = (x - cx) / R, gy = (y - cy) / R;
      const b = clamp((nx * LUZ[0] + ny * LUZ[1] + nz * LUZ[2]) * .62 + (gx * LUZ[0] + gy * LUZ[1]) * .38 + .18 + (rnd() - .5) * .22, 0, .999);
      const rx = hoja * (.65 + rnd() * .7);
      lotes.hoja(pal[1 + Math.floor(b * (pal.length - 1))], x, y, rx, rx * (.4 + rnd() * .2), rnd() * TAU);
    }
    lotes.rellenar(g);
  }
  if (colgantes) {
    const lotes = new Lotes();
    for (let k = 0; k < colgantes; k++) {
      const x = cx + (rnd() - .5) * R * 1.7, y0 = cy + (rnd() - .1) * R * .55;
      const l = R * (.3 + rnd() * .5), c = (rnd() - .5) * .12;
      const p = lotes.de(pal[3 + Math.floor(rnd() * 3)]);
      p.moveTo(x, y0); p.quadraticCurveTo(x + c, y0 + l * .5, x + c * 1.5, y0 + l);
    }
    lotes.trazar(g, hoja * .32);
  }
  // Unos brillos cálidos en el lado de la luz.
  for (let k = 0; k < 10; k++) {
    const a = Math.PI * 1.1 + rnd() * Math.PI * .6, d = R * (.55 + rnd() * .35);
    pon(g, '#fff1b0', cx + Math.cos(a) * d, cy + Math.sin(a) * d * .85, hoja * 1.1, .25);
  }
}

// ───────────────────────── el suelo de un nivel ─────────────────────────
const TIERRA = new Set([SUELO.hierba, SUELO.camino, SUELO.arena, SUELO.piedra]);
const V4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Pinta el suelo entero de un nivel en `g` (S píxeles por casilla).
 * interiores: casillas de árbol rodeadas de árboles, que se pintan aquí como bosque continuo.
 */
export function pintarSuelo(g, av, S, rnd, { mazmorra = false, interiores = new Set() } = {}) {
  const W = av.ancho, H = av.alto;
  const m = {
    av, W, H, rnd, mazmorra,
    tipo: (x, y) => av.sueloEn(x, y),
    agua: (x, y) => av.dentro(x, y) && av.sueloEn(x, y) === SUELO.agua,
    tierra: (x, y) => TIERRA.has(av.sueloEn(x, y)),
    dist: distanciaAlAgua(av)
  };
  g.save();
  g.scale(S, S);
  g.imageSmoothingEnabled = true;
  pintarAgua(g, m);
  const { forma, talud } = formas(m);
  if (mazmorra) pintarMazmorra(g, m, forma);
  else pintarOrilla(g, m, forma, talud, interiores);
  g.restore();
}

function distanciaAlAgua(av) {
  const W = av.ancho, H = av.alto, d = new Float32Array(W * H).fill(99), cola = new Int32Array(W * H);
  let ini = 0, fin = 0;
  for (let i = 0; i < W * H; i++) if (av.suelo[i] !== SUELO.agua) { d[i] = 0; cola[fin++] = i; }
  while (ini < fin) {
    const i = cola[ini++], x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of V4) {
      const nx = x + dx, ny = y + dy, j = ny * W + nx;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || d[j] <= d[i] + 1) continue;
      d[j] = d[i] + 1; cola[fin++] = j;
    }
  }
  return (x, y) => d[y * W + x];
}

function pintarAgua(g, m) {
  const { W, H, rnd, mazmorra } = m;
  g.fillStyle = mazmorra ? '#05161d' : '#08222e';
  g.fillRect(0, 0, W, H);
  const orilla = mazmorra ? '#1a4b55' : '#256467', medio = mazmorra ? '#0d313b' : '#113f4b';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!m.agua(x, y)) continue;
    const d = m.dist(x, y);
    if (d === 1) pon(g, orilla, x + .5, y + .5, 1.3, .62);
    else if (d === 2) pon(g, medio, x + .5, y + .5, 1.5, .55);
  }
  // El cielo del anochecer reflejado: manchas alargadas azul violeta.
  if (!mazmorra) {
    for (let i = 0; i < W * H * .07; i++) {
      const x = rnd() * W, y = rnd() * H;
      if (!m.agua(Math.floor(x), Math.floor(y))) continue;
      pon(g, rnd() < .7 ? '#34508a' : '#6a5a9a', x, y, 1 + rnd() * 1.8, .2, .35 + rnd() * .35);
    }
  }
  // Vetas: el agua corre y refleja.
  const vetas = new Lotes();
  for (let i = 0; i < W * H * 1.2; i++) {
    const x = rnd() * W, y = rnd() * H;
    if (!m.agua(Math.floor(x), Math.floor(y))) continue;
    const l = .15 + rnd() * .8, p = vetas.de(rnd() < .55 ? 'rgba(150,215,225,.10)' : 'rgba(0,8,16,.2)');
    p.moveTo(x - l / 2, y); p.quadraticCurveTo(x, y - .02, x + l / 2, y + (rnd() - .5) * .03);
  }
  vetas.trazar(g, .028);
  // Hojas y piedras hundidas en el fondo.
  for (let i = 0; i < W * H * .06; i++) {
    const x = rnd() * W, y = rnd() * H;
    if (!m.agua(Math.floor(x), Math.floor(y)) || m.dist(Math.floor(x), Math.floor(y)) > 2) continue;
    g.fillStyle = rnd() < .5 ? 'rgba(4,18,14,.4)' : 'rgba(60,90,60,.18)';
    g.beginPath(); g.ellipse(x, y, .05 + rnd() * .09, .03 + rnd() * .04, rnd() * 3, 0, TAU); g.fill();
  }
}

function rectRedondo(p, x, y, w, h, [a, b, c, d]) {
  p.moveTo(x + a, y);
  p.lineTo(x + w - b, y); if (b) p.arcTo(x + w, y, x + w, y + b, b); else p.lineTo(x + w, y);
  p.lineTo(x + w, y + h - c); if (c) p.arcTo(x + w, y + h, x + w - c, y + h, c); else p.lineTo(x + w, y + h);
  p.lineTo(x + d, y + h); if (d) p.arcTo(x, y + h, x, y + h - d, d); else p.lineTo(x, y + h);
  p.lineTo(x, y + a); if (a) p.arcTo(x, y, x + a, y, a); else p.lineTo(x, y);
  p.closePath();
}

/** La forma de la tierra (esquinas redondeadas junto al agua) y el talud de las orillas que miran al sur. */
function formas(m) {
  const { W, H, mazmorra } = m;
  const forma = new Path2D(), talud = new Path2D(), R = .42;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!(m.tierra(x, y) || m.tipo(x, y) === SUELO.muro)) continue;
    const a = (dx, dy) => m.agua(x + dx, y + dy);
    const r = mazmorra ? [0, 0, 0, 0] : [a(-1, 0) && a(0, -1) ? R : 0, a(1, 0) && a(0, -1) ? R : 0, a(1, 0) && a(0, 1) ? R : 0, a(-1, 0) && a(0, 1) ? R : 0];
    rectRedondo(forma, x - .002, y - .002, 1.004, 1.004, r);
    if (a(0, 1)) rectRedondo(talud, x, y + .5, 1, .9, [0, 0, r[2], r[3]]);
  }
  return { forma, talud };
}

/** Zona de un tipo de suelo con las puntas redondeadas (caminos, arena). */
function zona(m, cual, crece = .02) {
  const p = new Path2D(), es = (x, y) => m.tipo(x, y) === cual;
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
    if (!es(x, y)) continue;
    const n = [es(x - 1, y), es(x, y - 1), es(x + 1, y), es(x, y + 1)], r = .45;
    const radios = [!n[0] && !n[1] ? r : 0, !n[2] && !n[1] ? r : 0, !n[2] && !n[3] ? r : 0, !n[0] && !n[3] ? r : 0];
    const e = i => (n[i] ? .01 : crece);
    rectRedondo(p, x - e(0), y - e(1), 1 + e(0) + e(2), 1 + e(1) + e(3), radios);
  }
  return p;
}

/** Recorta un polígono por un semiplano: se queda con los puntos p tales que (p − a)·n ≤ 0. */
function recortar(poli, ax, ay, nx, ny) {
  const out = [];
  for (let i = 0; i < poli.length; i++) {
    const [px, py] = poli[i], [qx, qy] = poli[(i + 1) % poli.length];
    const dp = (px - ax) * nx + (py - ay) * ny, dq = (qx - ax) * nx + (qy - ay) * ny;
    if (dp <= 0) out.push([px, py]);
    if ((dp <= 0) !== (dq <= 0)) { const t = dp / (dp - dq); out.push([px + (qx - px) * t, py + (qy - py) * t]); }
  }
  return out;
}

/**
 * Empedrado de losas que encajan (celdas de Voronoi sobre una rejilla con azar), con juntas finas,
 * luz por arriba a la izquierda, algo de musgo y grietas. celda(x, y) dice si en esa casilla hay losas.
 */
function empedrado(g, m, celda, { tam = .55, jit = .75, colores, musgo = .3, oscuro = false, regular = false, junta = .042 }) {
  const { W, H, rnd } = m;
  const tonos = colores.map(hex);
  const gw = Math.ceil(W / tam) + 3, gh = Math.ceil(H / tam) + 3;
  const sx = new Float32Array(gw * gh), sy = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const off = regular ? (j % 2) * .5 : 0;
    sx[j * gw + i] = (i - 1 + .5 + off + (rnd() - .5) * jit) * tam;
    sy[j * gw + i] = (j - 1 + .5 + (rnd() - .5) * jit * (regular ? .3 : 1)) * tam;
  }
  // Todo va por lotes: sombras, losas por color, bordes con luz y bordes en sombra (miles de losas, pocas llamadas).
  const sombra = new Path2D(), luz = new Path2D(), oscuridad = new Path2D(), grietas = new Path2D();
  const porColor = new Map(), manchas = [];
  for (let j = 1; j < gh - 1; j++) for (let i = 1; i < gw - 1; i++) {
    const k = j * gw + i, cx = sx[k], cy = sy[k];
    if (!celda(Math.floor(cx), Math.floor(cy))) continue;
    let poli = [[cx - tam * 2, cy - tam * 2], [cx + tam * 2, cy - tam * 2], [cx + tam * 2, cy + tam * 2], [cx - tam * 2, cy + tam * 2]];
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      if (!di && !dj) continue;
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= gw || jj >= gh) continue;
      const q = jj * gw + ii;
      poli = recortar(poli, (cx + sx[q]) / 2, (cy + sy[q]) / 2, sx[q] - cx, sy[q] - cy);
    }
    if (poli.length < 3) continue;
    let mx = 0, my = 0;
    for (const [x, y] of poli) { mx += x; my += y; }
    mx /= poli.length; my /= poli.length;
    const pts = poli.map(([x, y]) => { const d = Math.hypot(x - mx, y - my) || 1, f = Math.max(0, 1 - junta / d); return [mx + (x - mx) * f, my + (y - my) * f]; });
    const color = rgba(aclarar(tonos[Math.floor(rnd() * tonos.length)], (Math.floor(rnd() * 3) - 1) * 9));
    let p = porColor.get(color);
    if (!p) porColor.set(color, p = new Path2D());
    pts.forEach(([x, y], n) => {
      n ? p.lineTo(x, y) : p.moveTo(x, y);
      n ? sombra.lineTo(x + .018, y + .026) : sombra.moveTo(x + .018, y + .026);
    });
    p.closePath(); sombra.closePath();
    // Bordes: los que miran a la luz (arriba a la izquierda) se aclaran; los otros se oscurecen.
    for (let n = 0; n < pts.length; n++) {
      const [ax, ay] = pts[n], [bx, by] = pts[(n + 1) % pts.length];
      const l = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / l, ny = -(bx - ax) / l;
      const d = nx * -.6 + ny * -.8;
      if (d > .3) { luz.moveTo(ax, ay); luz.lineTo(bx, by); } else if (d < -.3) { oscuridad.moveTo(ax, ay); oscuridad.lineTo(bx, by); }
    }
    const r = tam * .6;
    manchas.push([mx, my, r]);
    if (rnd() < .18) {
      let px = mx + (rnd() - .5) * r * .6, py = my + (rnd() - .5) * r * .6; grietas.moveTo(px, py);
      for (let n = 0; n < 3; n++) { px += (rnd() - .5) * r * .5; py += (rnd() - .5) * r * .5; grietas.lineTo(px, py); }
    }
  }
  g.fillStyle = oscuro ? 'rgba(0,0,0,.45)' : 'rgba(8,10,6,.35)'; g.fill(sombra);
  g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = .03;
  for (const [color, p] of porColor) { g.fillStyle = color; g.strokeStyle = color; g.fill(p); g.stroke(p); }
  // Cada losa con su degradado de luz (una mancha clara arriba a la izquierda y una oscura abajo a la derecha), musgo a veces.
  const rel = relieve();
  for (const [mx, my, r] of manchas) g.drawImage(rel, mx - r, my - r, r * 2, r * 2);
  const verdes = [mancha('#56782c'), mancha('#3c6634')];
  g.globalAlpha = .5;
  for (const [mx, my, r] of manchas) {
    if (rnd() >= musgo) continue;
    const a = rnd() * TAU, rr = r * (.3 + rnd() * .15);
    g.drawImage(verdes[rnd() < .6 ? 0 : 1], mx + Math.cos(a) * r * .45 - rr, my + Math.sin(a) * r * .45 - rr, rr * 2, rr * 2);
  }
  g.globalAlpha = 1;
  g.lineWidth = .02;
  g.strokeStyle = 'rgba(255,240,205,.16)'; g.stroke(luz);
  g.strokeStyle = 'rgba(0,0,0,.3)'; g.stroke(oscuridad);
  g.lineWidth = .01; g.strokeStyle = 'rgba(0,0,0,.25)'; g.stroke(grietas);
}

/** Mata de hojas tipo helecho o hoja ancha que sale de un punto (pinceladas en lotes). */
function mata(lotes, pal, x, y, s, rnd) {
  const n = 5 + Math.floor(rnd() * 3);
  for (let k = 0; k < n; k++) {
    const a = -Math.PI / 2 + (k / (n - 1) - .5) * 2.5 + (rnd() - .5) * .3;
    const l = s * (.18 + rnd() * .12);
    const b = clamp(.55 - Math.cos(a) * .25 - Math.sin(a) * .15 + (rnd() - .5) * .3, 0, .999);
    lotes.hoja(pal[1 + Math.floor(b * (pal.length - 1))], x + Math.cos(a) * l * .55, y + Math.sin(a) * l * .55 * .8, l * .55, l * .17, a);
  }
}

function pintarOrilla(g, m, forma, talud, interiores) {
  const { W, H, rnd, av } = m;
  const tipo = m.tipo;
  const n1 = ruido(W, H, 3.5, rnd), n2 = ruido(W, H, 1.3, rnd);
  const hay = (x, y, t) => av.cosas.some(c => c.tx === x && c.ty === y && (!t || c.tipo === t));

  // 1 · Talud: la orilla vista de frente donde la tierra mira al sur.
  g.fillStyle = '#35271a'; g.fill(talud);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!m.tierra(x, y) || !m.agua(x, y + 1)) continue;
    let gr = g.createLinearGradient(0, y + 1, 0, y + 1.42);
    gr.addColorStop(0, 'rgba(70,52,34,.0)'); gr.addColorStop(1, 'rgba(4,10,12,.75)');
    g.fillStyle = gr; g.fillRect(x, y + 1, 1, .42);
    gr = g.createLinearGradient(0, y + 1.38, 0, y + 2.1);
    gr.addColorStop(0, 'rgba(2,10,16,.55)'); gr.addColorStop(1, 'rgba(2,10,16,0)');
    g.fillStyle = gr; g.fillRect(x, y + 1.38, 1, .72);
  }

  // 2 · Tierra con hierba: base y manchas grandes (claras, oscuras, cálidas, frías).
  g.fillStyle = '#356030'; g.fill(forma);
  g.save(); g.clip(forma);
  for (let i = 0; i < W * H * .9; i++) {
    const x = rnd() * W, y = rnd() * H, k = n1(x, y);
    if (k < .4) pon(g, '#173221', x, y, .8 + rnd() * 1.6, .38);
    else if (k > .6) pon(g, '#7aab42', x, y, .7 + rnd() * 1.3, .4);
    else pon(g, rnd() < .5 ? '#2c5d4a' : '#a39a44', x, y, .6 + rnd() * 1.2, .22);
  }

  // 3 · Arena de la orilla: tierra oscura con guijarros.
  const arena = zona(m, SUELO.arena, .06);
  g.fillStyle = '#4a4630'; g.fill(arena);
  g.save(); g.clip(arena);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tipo(x, y) !== SUELO.arena) continue;
    pon(g, rnd() < .5 ? '#6b6640' : '#2e2c1e', x + rnd(), y + rnd(), .5 + rnd() * .4, .4);
    pon(g, '#5a7c30', x + rnd(), y + rnd(), .35 + rnd() * .3, .45);
  }
  const sombraG = new Lotes(['rgba(10,8,4,.45)']), guijarros = new Lotes(['#3c3830', '#56503f', '#746b56', '#958a6e']), brillos = new Lotes(['rgba(255,240,210,.35)']);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tipo(x, y) !== SUELO.arena) continue;
    for (let i = 0; i < 7; i++) {
      const px = x + rnd(), py = y + rnd(), r = .03 + rnd() * .05, a = rnd() * 3;
      sombraG.hoja('rgba(10,8,4,.45)', px + .015, py + .02, r, r * .7, a);
      guijarros.hoja(['#3c3830', '#56503f', '#746b56', '#958a6e'][Math.floor(rnd() * 4)], px, py, r, r * .7, a);
      if (rnd() < .3) brillos.hoja('rgba(255,240,210,.35)', px - r * .3, py - r * .3, r * .3, r * .18, a);
    }
  }
  sombraG.rellenar(g); guijarros.rellenar(g); brillos.rellenar(g);
  g.restore();

  // 4 · Caminos de losas con musgo entre las juntas.
  const camino = zona(m, SUELO.camino, .04);
  g.fillStyle = '#2e3220'; g.fill(camino);
  g.save(); g.clip(camino);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tipo(x, y) === SUELO.camino) pon(g, '#3f5a26', x + rnd(), y + rnd(), .45, .5);
  empedrado(g, m, (x, y) => tipo(x, y) === SUELO.camino, { tam: .56, jit: .8, colores: ['#917c5b', '#826d51', '#9c8665', '#78674d', '#8f8169'], musgo: .34 });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tipo(x, y) === SUELO.camino && rnd() < .5) pon(g, '#ffd79a', x + rnd(), y + rnd(), .6 + rnd() * .5, .07);
  g.restore();

  // 5 · La plaza del molino: losas más regulares.
  empedrado(g, m, (x, y) => tipo(x, y) === SUELO.piedra, { tam: .5, jit: .18, colores: ['#8a8273', '#7b7467', '#968e7f', '#857a68'], musgo: .25, regular: true });

  // 6 · Hierba a pinceladas, con matas más claras y más oscuras; también invade los bordes del camino.
  const tonos = ['#16301c', '#214527', '#2f5c2e', '#417a36', '#5a9841', '#80b851', '#b4d878'];
  const finas = new Lotes(tonos);
  const brizna = (x, y, l, b) => finas.brizna(tonos[clamp(Math.floor(b * tonos.length), 0, tonos.length - 1)], x, y, l, -Math.PI / 2 + (rnd() - .5) * 1.5, (rnd() - .5) * .06);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tipo(x, y) !== SUELO.hierba) continue;
    for (let i = 0; i < 30; i++) {
      const px = x + rnd(), py = y + rnd();
      const b = clamp(n1(px, py) * .55 + n2(px, py) * .35 + (rnd() - .5) * .45 + .08, 0, .999);
      brizna(px, py, .05 + rnd() * .09, b);
    }
    for (const [dx, dy] of V4) {
      const t = tipo(x + dx, y + dy);
      if (t !== SUELO.camino && t !== SUELO.arena && t !== SUELO.piedra) continue;
      for (let i = 0; i < 7; i++) {
        const along = rnd(), bx = x + (dx ? (dx > 0 ? .97 : .03) : along), by = y + (dy ? (dy > 0 ? .99 : .03) : along);
        brizna(bx + dx * .04, by + dy * .04, .08 + rnd() * .1, .3 + rnd() * .6);
      }
    }
  }
  finas.trazar(g, .024);

  // 7 · Matas de helecho, más tupidas junto al bosque; flores lilas y blancas.
  const matas = new Lotes(PALETAS.verde.slice(1));
  const lilas = new Lotes(['#5b3d8f', '#8a62c4', '#b892ea', '#e1cdfa']);
  const cercaArbol = (x, y) => V4.some(([dx, dy]) => hay(x + dx, y + dy, 'arbol')) || [[1, 1], [-1, 1], [1, -1], [-1, -1]].some(([dx, dy]) => hay(x + dx, y + dy, 'arbol'));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tipo(x, y) === SUELO.arena && !hay(x, y) && rnd() < .14) mata(matas, PALETAS.verde, x + .2 + rnd() * .6, y + .3 + rnd() * .5, .7 + rnd() * .3, rnd);
    if (tipo(x, y) !== SUELO.hierba || hay(x, y)) continue;
    const borde = cercaArbol(x, y);
    if (rnd() < (borde ? .55 : .16)) mata(matas, PALETAS.verde, x + .2 + rnd() * .6, y + .3 + rnd() * .5, .9 + rnd() * .5, rnd);
    if (rnd() < (borde ? .2 : .06)) {
      // Espigas de lavanda: un poco inclinadas, con hojas en la base.
      const px = x + .2 + rnd() * .6, py = y + .35 + rnd() * .45;
      mata(matas, PALETAS.verde, px, py + .02, .55, rnd);
      for (let k = 0; k < 3; k++) {
        const inc = (k - 1) * .25 + (rnd() - .5) * .2, alto = .2 + rnd() * .1;
        for (let j = 0; j < 7; j++) {
          const f = j / 6, sx = px + (k - 1) * .05 + Math.sin(inc) * alto * f, sy = py - .04 - Math.cos(inc) * alto * f;
          lilas.hoja(['#4e3480', '#7d55b8', '#a985e0', '#dcc6fa'][Math.min(3, Math.floor(f * 4))], sx, sy, .038 - f * .016, .028 - f * .01, inc + Math.PI / 2);
        }
      }
    }
  }
  matas.rellenar(g); lilas.rellenar(g);
  for (const c of av.cosas) if (c.tipo === 'flores') flores(g, c.tx, c.ty, rnd);
  g.restore(); // fin del recorte a la tierra

  // 8 · Sombras suaves (árboles, rocas, molino, el borde del bosque), antes de pintar el bosque.
  sombras(g, m, interiores);

  // 9 · El bosque que cierra el mapa: copas continuas.
  if (interiores.size) {
    g.fillStyle = '#0a1a11';
    for (const i of interiores) g.fillRect(i % W - .03, ((i / W) | 0) - .03, 1.06, 1.06);
    const tono = ruido(W, H, 4, rnd);
    const lista = [...interiores].map(i => [i % W, (i / W) | 0]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    for (const [x, y] of lista) {
      const k = tono(x, y);
      const pal = k < .3 ? PALETAS.noche : k < .62 ? PALETAS.verde : k < .8 ? PALETAS.oliva : PALETAS.sauce;
      copa(g, x + .5 + (rnd() - .5) * .3, y + .45 + (rnd() - .5) * .3, .78 + rnd() * .2, pal, rnd, { hojas: 260, lobulos: 6, hoja: .1 });
    }
  }

  // 10 · Bordes del agua: piedras con musgo y hojas que cuelgan sobre el agua.
  const hojas = new Lotes(PALETAS.verde.slice(1, 6));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!m.tierra(x, y)) continue;
    for (const [dx, dy] of V4) {
      if (!m.agua(x + dx, y + dy)) continue;
      for (let k = 0; k < 1 + (rnd() < .3); k++) {
        if (rnd() < .35) continue;
        const along = .1 + rnd() * .8;
        let sx = x + (dx ? (dx > 0 ? 1.02 : -.02) : along), sy = y + (dy ? (dy > 0 ? 1.12 + rnd() * .14 : -.02) : along);
        piedra(g, sx, sy, .06 + rnd() * .1, rnd);
      }
      if (tipo(x, y) === SUELO.hierba) for (let k = 0; k < 4; k++) {
        const along = rnd(), ex = x + (dx ? (dx > 0 ? 1 : 0) : along), ey = y + (dy ? (dy > 0 ? 1 : 0) : along);
        const a = Math.atan2(dy, dx) + (rnd() - .5) * 1.2, l = .14 + rnd() * .14;
        hojas.hoja(PALETAS.verde[1 + Math.floor(rnd() * 5)], ex + Math.cos(a) * l * .5, ey + Math.sin(a) * l * .5, l * .55, l * .2, a);
      }
    }
  }
  hojas.rellenar(g);

  // 11 · El tono del anochecer.
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = '#cdd2ea'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
}

function piedra(g, x, y, r, rnd, oscura = false) {
  g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(x + r * .15, y + r * .3, r * 1.05, r * .7, 0, 0, TAU); g.fill();
  const gr = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r * 1.1);
  gr.addColorStop(0, oscura ? '#7d7668' : '#9a957f'); gr.addColorStop(.6, oscura ? '#4a463e' : '#5e5b4c'); gr.addColorStop(1, '#2a2822');
  g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * .72, (rnd() - .5) * .6, 0, TAU); g.fill();
  if (rnd() < .6) pon(g, '#5f8a32', x - r * .2, y - r * .35, r * .7, .55, r * .4);
}

function flores(g, x, y, rnd) {
  const tallos = new Lotes(['#1f3d22']), petalos = new Lotes();
  for (let i = 0; i < 6; i++) {
    const px = x + .15 + rnd() * .7, py = y + .2 + rnd() * .65;
    tallos.brizna('#1f3d22', px, py + .12, .12, -Math.PI / 2, 0);
    const c = ['#f2a7c4', '#fff1b8', '#c9a7ff', '#ffffff', '#ffc58a'][Math.floor(rnd() * 5)];
    for (let k = 0; k < 5; k++) { const a = k * TAU / 5; petalos.hoja(c, px + Math.cos(a) * .035, py + Math.sin(a) * .03, .032, .022, a); }
    petalos.hoja('#e8a23a', px, py, .02, .02, 0);
  }
  tallos.trazar(g, .02); petalos.rellenar(g);
}

/** Sombras suaves: un lienzo pequeño con las formas en negro, reducido (desenfocado) y ampliado encima. */
function sombras(g, m, interiores) {
  const { W, H, av } = m;
  const k = 8, c = lienzo(W * k, H * k), q = c.getContext('2d');
  q.scale(k, k);
  q.fillStyle = '#000';
  const elipse = (x, y, rx, ry) => { q.beginPath(); q.ellipse(x, y, rx, ry, 0, 0, TAU); q.fill(); };
  for (const i of interiores) q.fillRect(i % W + .18, ((i / W) | 0) + .3, 1, 1);
  for (const o of av.cosas) {
    const x = o.tx, y = o.ty;
    if (o.tipo === 'arbol' && !interiores.has(y * W + x)) elipse(x + .66, y + .92, .85, .5);
    else if (o.tipo === 'roca') elipse(x + .62, y + .86, .55, .3);
    else if (o.tipo === 'tronco') elipse(x + .6, y + .82, .6, .22);
    else if (o.tipo === 'edificio') { q.fillRect(x - .1, y + o.h - .3, o.w - .7, .6); q.fillRect(x + o.w - 1.1, y + .3, .8, o.h - .5); }
    else if (['cofre', 'vasija', 'cartel', 'bloque', 'renacuajo'].includes(o.tipo)) elipse(x + .6, y + .85, .4, .2);
  }
  const blando = reducir(c, 3);
  g.globalAlpha = .55;
  g.drawImage(blando, 0, 0, W, H);
  g.globalAlpha = 1;
}

// ───────────────────────── la mazmorra ─────────────────────────
function pintarMazmorra(g, m, forma) {
  const { W, H, rnd } = m;
  const tipo = m.tipo;
  // Suelo: losas grandes con musgo en las juntas y charcos que brillan.
  g.fillStyle = '#14160f'; g.fill(forma);
  g.save(); g.clip(forma);
  for (let i = 0; i < W * H * .5; i++) {
    const x = rnd() * W, y = rnd() * H;
    if (tipo(Math.floor(x), Math.floor(y)) !== SUELO.piedra) continue;
    pon(g, rnd() < .6 ? '#2f4826' : '#2c2a1e', x, y, .4 + rnd() * .5, .55);
  }
  empedrado(g, m, (x, y) => tipo(x, y) === SUELO.piedra, { tam: .62, jit: .8, colores: ['#625746', '#564c3e', '#6d614f', '#4d463a', '#665b4b'], musgo: .38, oscuro: true, junta: .06 });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tipo(x, y) !== SUELO.piedra) continue;
    const junto = tipo(x, y - 1) === SUELO.muro || tipo(x - 1, y) === SUELO.muro || tipo(x + 1, y) === SUELO.muro;
    if (junto && rnd() < .7) pon(g, '#3f5e2c', x + rnd(), y + rnd() * .5, .5 + rnd() * .4, .55);
    if (rnd() < .05) { pon(g, '#2c4e5a', x + .5, y + .5, .5 + rnd() * .3, .5, .25 + rnd() * .1); pon(g, '#9ad0dc', x + .4, y + .45, .15, .2, .05); }
  }
  g.restore();

  // Muros: cara de arriba (tierra y raíces) y cara de delante (sillares con musgo).
  const raices = new Lotes(['#2a1d12', '#3d2a19', '#563b22']);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tipo(x, y) !== SUELO.muro) continue;
    g.fillStyle = '#120f0b'; g.fillRect(x, y, 1.01, 1.01);
    pon(g, rnd() < .5 ? '#2a2318' : '#1f2a18', x + rnd(), y + rnd(), .5, .7);
    if (rnd() < .5) { const x0 = x + rnd(), y0 = y + rnd(); raices.brizna(['#2a1d12', '#3d2a19', '#563b22'][Math.floor(rnd() * 3)], x0, y0, .4 + rnd() * .6, rnd() * TAU, (rnd() - .5) * .4); }
  }
  raices.trazar(g, .05);
  const colgantes = new Lotes(['#3a2817', '#4f3720']), musgo = new Lotes(['#2c4524', '#3f6030', '#56803a']);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tipo(x, y) !== SUELO.muro || y + 1 >= H || tipo(x, y + 1) === SUELO.muro) continue;
    const top = y + .38, h = .62;
    let gr = g.createLinearGradient(0, top, 0, top + h);
    gr.addColorStop(0, '#4f483d'); gr.addColorStop(1, '#221e18');
    g.fillStyle = gr; g.fillRect(x, top, 1.01, h);
    // Sillares en dos hileras.
    for (let f = 0; f < 2; f++) {
      const yy = top + .04 + f * .29, off = ((x + f) % 2) * .25;
      for (let b = -off; b < 1; b += .5) {
        const bx = x + Math.max(0, b) + .02, bw = Math.min(b + .5, 1) - Math.max(0, b) - .04;
        if (bw <= .05) continue;
        const v = (rnd() - .5) * 16;
        gr = g.createLinearGradient(bx, yy, bx + bw * .4, yy + .27);
        gr.addColorStop(0, rgba(aclarar([118, 108, 92], v - f * 14))); gr.addColorStop(1, rgba(aclarar([62, 56, 46], v - f * 14)));
        g.fillStyle = gr; g.beginPath(); g.roundRect ? g.roundRect(bx, yy, bw, .25, .04) : g.rect(bx, yy, bw, .25); g.fill();
      }
    }
    g.fillStyle = 'rgba(255,230,180,.13)'; g.fillRect(x, top, 1.01, .025);
    for (let k = 0; k < 3; k++) musgo.hoja(['#2c4524', '#3f6030', '#56803a'][Math.floor(rnd() * 3)], x + rnd(), top + .03 + rnd() * .06, .06 + rnd() * .08, .03 + rnd() * .05, 0);
    if (rnd() < .45) { const x0 = x + .1 + rnd() * .8; colgantes.brizna(rnd() < .5 ? '#3a2817' : '#4f3720', x0, top - .02, .2 + rnd() * .35, Math.PI / 2 + (rnd() - .5) * .3, (rnd() - .5) * .08); }
    // Sombra al pie del muro.
    gr = g.createLinearGradient(0, y + 1, 0, y + 1.55);
    gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x, y + 1, 1.01, .55);
  }
  musgo.rellenar(g); colgantes.trazar(g, .035);
  const trepan = new Lotes(['#2a1c10', '#3e2a18', '#55391f']), matasM = new Lotes(PALETAS.noche.slice(1, 6));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tipo(x, y) !== SUELO.piedra) continue;
    if (tipo(x, y - 1) === SUELO.muro && rnd() < .35) {
      const x0 = x + rnd(), l = .3 + rnd() * .5;
      trepan.brizna(['#2a1c10', '#3e2a18', '#55391f'][Math.floor(rnd() * 3)], x0, y + .02, l, Math.PI / 2 + (rnd() - .5) * 1.2, (rnd() - .5) * .3);
    }
    const lado = tipo(x - 1, y) === SUELO.muro ? -1 : tipo(x + 1, y) === SUELO.muro ? 1 : 0;
    if ((lado || tipo(x, y - 1) === SUELO.muro) && rnd() < .3) mata(matasM, PALETAS.noche, x + (lado ? (lado < 0 ? .2 : .8) : .2 + rnd() * .6), y + .3 + rnd() * .5, .7 + rnd() * .4, rnd);
  }
  trepan.trazar(g, .045); matasM.rellenar(g);
  // Bordes de los muros que dan a la sala por los lados.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tipo(x, y) !== SUELO.muro) continue;
    g.fillStyle = 'rgba(160,140,110,.14)';
    if (x > 0 && tipo(x - 1, y) === SUELO.piedra) g.fillRect(x, y, .05, 1);
    if (x < W - 1 && tipo(x + 1, y) === SUELO.piedra) g.fillRect(x + .95, y, .05, 1);
  }
  // Bordes de piedra del caz y del estanque.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!m.agua(x, y)) continue;
    if (tipo(x, y - 1) === SUELO.piedra) {
      const gr = g.createLinearGradient(0, y, 0, y + .14); gr.addColorStop(0, '#7a7262'); gr.addColorStop(1, '#3c372e');
      g.fillStyle = gr; g.fillRect(x, y, 1.01, .14);
    }
    if (tipo(x, y + 1) === SUELO.piedra) {
      const gr = g.createLinearGradient(0, y + .66, 0, y + 1); gr.addColorStop(0, '#2b271f'); gr.addColorStop(1, '#4a443a');
      g.fillStyle = gr; g.fillRect(x, y + .66, 1.01, .34);
    }
    if (tipo(x - 1, y) === SUELO.piedra) { g.fillStyle = '#3c372e'; g.fillRect(x, y, .07, 1); }
    if (tipo(x + 1, y) === SUELO.piedra) { g.fillStyle = '#3c372e'; g.fillRect(x + .93, y, .07, 1); }
  }
}

// ───────────────────────── el caz seco ─────────────────────────
/**
 * El lecho del caz del molino mientras no lleva agua: barro agrietado en placas, guijarros y hojas secas,
 * sombra bajo la orilla de arriba y barro oscuro donde toca el agua de siempre. El suelo del nivel se pinta
 * con el caz lleno; esto va encima, solo donde ese suelo pinta agua: las casillas del caz y las esquinas de
 * tierra redondeadas hacia él. Devuelve { lienzo, x, y, w, h } (en casillas: la esquina y el tamaño).
 */
export function pintarLechoSeco(av, S) {
  const W = av.ancho, H = av.alto, cauce = av.cauce;
  const es = (x, y) => av.dentro(x, y) && av.esCauce[y * W + x] === 1;
  const aguaDeSiempre = (x, y) => av.dentro(x, y) && !es(x, y) && av.sueloEn(x, y) === SUELO.agua;
  const tierra = (x, y) => av.dentro(x, y) && !es(x, y) && (TIERRA.has(av.sueloEn(x, y)) || av.sueloEn(x, y) === SUELO.muro);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (const c of cauce) { x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); x1 = Math.max(x1, c.x); y1 = Math.max(y1, c.y); }
  x0--; y0--; x1 += 2; y1 += 2;
  const w = x1 - x0, h = y1 - y0, c = lienzo(w * S, h * S), g = c.getContext('2d');
  g.scale(S, S); g.translate(-x0, -y0);
  g.imageSmoothingEnabled = true;
  // Dónde: el caz menos el talud de la orilla de arriba (que el suelo ya pinta: la pared de la zanja vista de
  // frente), y las esquinas de tierra redondeadas hacia él por arriba (las de abajo las tapa ese talud).
  const R = .42, TALUD = .4, sitio = new Path2D();
  const arriba = k => (tierra(k.x, k.y - 1) ? TALUD : 0);
  for (const k of cauce) sitio.rect(k.x, k.y + arriba(k), 1, 1 - arriba(k));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!tierra(x, y)) continue;
    for (const sx of [-1, 1]) {
      if (!es(x + sx, y) || !es(x, y - 1)) continue;
      const cx = x + (sx > 0 ? 1 : 0), cy = y;
      sitio.moveTo(cx - sx * R, cy); sitio.arcTo(cx, cy, cx, cy + R, R); sitio.lineTo(cx, cy); sitio.closePath();
    }
  }
  const rnd = azar(cauce.length * 97 + W * 13 + H);
  g.save();
  g.clip(sitio);
  // Barro seco: base con manchas grandes, claras (lo más seco) y oscuras (lo que aún guarda algo de humedad).
  g.fillStyle = '#58432f'; g.fillRect(x0, y0, w, h);
  for (const k of cauce) for (let i = 0; i < 6; i++) pon(g, rnd() < .5 ? '#7f6548' : '#3e2e1f', k.x + rnd(), k.y + rnd(), .25 + rnd() * .35, .3 + rnd() * .25);
  // Grietas finas que lo parten en placas: una rejilla movida al azar, cada nudo unido (casi siempre) con el de
  // la derecha y el de abajo; las placas, un poco más claras en el centro (se curvan al secarse).
  const P = .27, cols = Math.ceil(w / P) + 2, filas = Math.ceil(h / P) + 2, nudo = [];
  for (let j = 0; j < filas; j++) for (let i = 0; i < cols; i++) nudo.push([x0 + (i - .5 + (j % 2) * .5 + (rnd() - .5) * .7) * P, y0 + (j - .5 + (rnd() - .5) * .7) * P * .87]);
  const grieta = new Path2D(), luz = new Path2D();
  const une = (a, b) => {
    const mx = (a[0] + b[0]) / 2 + (rnd() - .5) * P * .3, my = (a[1] + b[1]) / 2 + (rnd() - .5) * P * .3;
    grieta.moveTo(a[0], a[1]); grieta.quadraticCurveTo(mx, my, b[0], b[1]);
    luz.moveTo(a[0] + .011, a[1] + .013); luz.quadraticCurveTo(mx + .011, my + .013, b[0] + .011, b[1] + .013);
  };
  // Filas desplazadas media celda: cada nudo se une a la derecha y a los dos de abajo, y se quitan algunas
  // uniones al azar, así las placas salen de formas distintas (no ladrillos).
  for (let j = 0; j < filas; j++) for (let i = 0; i < cols; i++) {
    const a = nudo[j * cols + i], d = j % 2;
    if (i + 1 < cols && rnd() < .82) une(a, nudo[j * cols + i + 1]);
    if (j + 1 < filas) {
      if (i - 1 + d >= 0 && rnd() < .6) une(a, nudo[(j + 1) * cols + i - 1 + d]);
      if (i + d < cols && rnd() < .6) une(a, nudo[(j + 1) * cols + i + d]);
    }
    pon(g, '#927758', a[0] + P / 2, a[1] + P * .45, P * .3, .28);
  }
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = 'rgba(205,175,130,.22)'; g.lineWidth = .013; g.stroke(luz);
  g.strokeStyle = 'rgba(26,16,9,.82)'; g.lineWidth = .02; g.stroke(grieta);
  // Hondo: sombra bajo la pared de arriba y en las de los lados; el borde de abajo, con algo de luz;
  // barro oscuro donde toca el agua de siempre.
  const banda = (k, dx, dy, desde, ancho, color) => {
    const ax = k.x + (dx > 0 ? 1 - desde : dx < 0 ? desde : 0), ay = k.y + (dy > 0 ? 1 - desde : dy < 0 ? desde : 0);
    const gr = g.createLinearGradient(dx ? ax : 0, dy ? ay : 0, dx ? ax - dx * ancho : 0, dy ? ay - dy * ancho : 0);
    gr.addColorStop(0, color); gr.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = gr;
    // A lo largo del caz, solo su casilla (para no oscurecer dos veces); en los extremos, hasta la esquina redondeada.
    const a = (ex, ey) => (es(k.x + ex, k.y + ey) ? 0 : .5);
    if (dy) g.fillRect(k.x - a(-1, 0), dy > 0 ? ay - ancho : ay, 1 + a(-1, 0) + a(1, 0), ancho);
    else g.fillRect(dx > 0 ? ax - ancho : ax, k.y - a(0, -1), ancho, 1 + a(0, -1) + a(0, 1));
  };
  for (const k of cauce) {
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
      if (es(k.x + dx, k.y + dy)) continue;
      if (aguaDeSiempre(k.x + dx, k.y + dy)) banda(k, dx, dy, 0, .5, 'rgba(22,14,8,.7)');
      else if (dy < 0) banda(k, dx, dy, arriba(k), .4, 'rgba(12,8,4,.68)');
      else if (dy > 0) { banda(k, dx, dy, 0, .2, 'rgba(12,8,4,.3)'); banda(k, dx, dy, 0, .05, 'rgba(235,205,160,.3)'); }
      else banda(k, dx, dy, 0, .28, 'rgba(12,8,4,.5)');
    }
  }
  // Guijarros y hojas secas.
  for (const k of cauce) {
    for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) {
      const x = k.x + .15 + rnd() * .7, y = k.y + .45 + rnd() * .45, r = .035 + rnd() * .04;
      g.fillStyle = 'rgba(20,12,6,.45)'; g.beginPath(); g.ellipse(x + .012, y + .018, r, r * .75, 0, 0, TAU); g.fill();
      g.fillStyle = rnd() < .5 ? '#8d8576' : '#9a8a72'; g.beginPath(); g.ellipse(x, y, r, r * .75, rnd() * 3, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,245,220,.35)'; g.beginPath(); g.ellipse(x - r * .3, y - r * .3, r * .35, r * .25, 0, 0, TAU); g.fill();
    }
    if (rnd() < .45) {
      const x = k.x + .2 + rnd() * .6, y = k.y + .45 + rnd() * .4, a = rnd() * TAU;
      g.fillStyle = rnd() < .5 ? '#a4652c' : '#8a5a2a';
      g.beginPath(); g.ellipse(x, y, .09, .035, a, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(60,30,10,.5)'; g.lineWidth = .01;
      g.beginPath(); g.moveTo(x - Math.cos(a) * .08, y - Math.sin(a) * .08); g.lineTo(x + Math.cos(a) * .08, y + Math.sin(a) * .08); g.stroke();
    }
  }
  g.restore();
  return { lienzo: c, x: x0, y: y0, w, h };
}

// ───────────────────────── decorado que se dibuja con los personajes ─────────────────────────
/**
 * Juncos en el agua, lotos, setas que brillan y rayos de luz. Nunca cerca de lo que se usa para jugar
 * (nenúfares, puente, troncos, cofres, losas), para no confundir.
 */
export function decorar(av, rnd, mazmorra) {
  const W = av.ancho, H = av.alto;
  const deco = { altas: [], planas: [], rayos: [], motas: [] };
  const cerca = new Set();
  for (const c of av.cosas) {
    if (['arbol', 'flores', 'seta', 'juncos', 'roca', 'vasija'].includes(c.tipo)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2 + (c.w ?? 1) - 1; dx++) cerca.add((c.ty + dy) * W + c.tx + dx);
  }
  // La acequia crecida se decora como la orilla que queda al bajar (sin juncos ni lotos que luego floten en la arena).
  const suelo = (x, y) => (av.dentro(x, y) && av.esCrecida?.[y * W + x] ? SUELO.arena : av.sueloEn(x, y));
  const tierra = (x, y) => TIERRA.has(suelo(x, y));
  const arbol = (x, y) => av.cosas.some(c => c.tipo === 'arbol' && c.tx === x && c.ty === y);
  const libre = (x, y) => !av.cosas.some(c => c.tx === x && c.ty === y);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, t = suelo(x, y);
    if (av.esCauce?.[i]) continue; // el caz del molino, seco o con agua, va limpio
    if (mazmorra) {
      const muro = suelo(x, y - 1) === SUELO.muro || suelo(x - 1, y) === SUELO.muro || suelo(x + 1, y) === SUELO.muro;
      if (t === SUELO.piedra && libre(x, y) && !cerca.has(i) && muro && rnd() < .12) {
        deco.altas.push({ tipo: 'setas', color: 'turquesa', x: x + .25 + rnd() * .5, y: y + .35, s: .95 + rnd() * .35, fase: rnd() * 9, flip: rnd() < .5 });
      }
      continue;
    }
    if (t === SUELO.agua && !cerca.has(i)) {
      const canal = tierra(x, y - 1) && tierra(x, y + 1);
      const junto = tierra(x, y - 1) || tierra(x - 1, y) || tierra(x + 1, y);
      if (junto && !canal && rnd() < .22) deco.altas.push({ tipo: 'juncos', x: x + .3 + rnd() * .4, y: y + .45 + rnd() * .2, s: .8 + rnd() * .3, flip: rnd() < .5, fase: rnd() * 9 });
      else if (!canal && rnd() < .06) deco.planas.push({ tipo: 'loto', v: Math.floor(rnd() * 3), x: x + .3 + rnd() * .4, y: y + .3 + rnd() * .4, s: .5 + rnd() * .2, fase: rnd() * 9 });
    } else if (t === SUELO.hierba && libre(x, y) && !cerca.has(i)) {
      const junto = arbol(x - 1, y) || arbol(x + 1, y) || arbol(x, y - 1) || arbol(x, y + 1);
      if (junto && rnd() < .12) deco.altas.push({ tipo: 'setas', color: rnd() < .78 ? 'naranja' : 'turquesa', x: x + .25 + rnd() * .5, y: y + .4 + rnd() * .4, s: .6 + rnd() * .35, fase: rnd() * 9, flip: rnd() < .5 });
      if (rnd() < .035) deco.motas.push({ x: x + rnd(), y: y + rnd(), fase: rnd() * 20 });
    }
  }
  if (mazmorra) {
    // Rayos de luz que se cuelan por las grietas del techo.
    const sitios = [];
    for (let y = 1; y < H - 3; y++) for (let x = 2; x < W - 2; x++) if (suelo(x, y) === SUELO.muro && suelo(x, y + 1) === SUELO.piedra && suelo(x, y + 2) === SUELO.piedra) sitios.push([x, y]);
    for (let k = 0; k < 4 && sitios.length; k++) {
      const [x, y] = sitios.splice(Math.floor(rnd() * sitios.length), 1)[0];
      deco.rayos.push({ x: x + .5, y: y + .6, fase: rnd() * 9 });
    }
  }
  return deco;
}

// ───────────────────────── cosas, pintadas una vez por tamaño de casilla ─────────────────────────
export function pintarCosas(S) {
  const C = {};
  const hacer = (w, h, f) => { const c = lienzo(w * S, h * S), g = c.getContext('2d'); g.scale(S, S); f(g); return c; };
  const rnd = azar(7);

  // Árboles: tres clases (verde, oliva y sauce con ramas que cuelgan).
  const pals = [PALETAS.verde, PALETAS.oliva, PALETAS.sauce];
  for (let v = 0; v < 3; v++) {
    C['arbol' + v] = hacer(2.3, 3, g => {
      const cx = 1.15, base = 2.72;
      g.fillStyle = '#2a1a0f';
      for (const [dir, len] of [[-1, .5], [1, .46], [-1, .28], [1, .3]]) {
        g.beginPath();
        g.moveTo(cx + dir * .05, base - .4);
        g.quadraticCurveTo(cx + dir * len * .5, base - .14, cx + dir * len, base + .05);
        g.quadraticCurveTo(cx + dir * len * .45, base + .02, cx - dir * .08, base - .05);
        g.closePath(); g.fill();
      }
      const gr = g.createLinearGradient(cx - .17, 0, cx + .17, 0);
      gr.addColorStop(0, '#7a5534'); gr.addColorStop(.45, '#4b301c'); gr.addColorStop(1, '#1f130b');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(cx - .2, base); g.quadraticCurveTo(cx - .1, base - .5, cx - .12, 1.45); g.lineTo(cx + .12, 1.45); g.quadraticCurveTo(cx + .1, base - .5, cx + .22, base); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(15,8,4,.5)'; g.lineWidth = .022; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const x0 = cx - .08 + i * .055; g.beginPath(); g.moveTo(x0, base - .05); g.quadraticCurveTo(x0 + (rnd() - .5) * .06, base - .5, x0 + (rnd() - .5) * .04, 1.6); g.stroke(); }
      pon(g, '#4f7a2c', cx - .12, base - .1, .2, .5, .1);
      copa(g, cx, 1.02, .98, pals[v], rnd, { hojas: 720, colgantes: v === 2 ? 70 : 0 });
    });
  }

  C.roca = hacer(1.3, 1.25, g => {
    const p = new Path2D();
    p.moveTo(.12, 1.0); p.quadraticCurveTo(.02, .55, .4, .34); p.quadraticCurveTo(.7, .16, 1.02, .42); p.quadraticCurveTo(1.25, .7, 1.12, 1.0); p.quadraticCurveTo(.65, 1.12, .12, 1.0); p.closePath();
    const gr = g.createRadialGradient(.45, .45, .05, .62, .7, .7);
    gr.addColorStop(0, '#a29c88'); gr.addColorStop(.55, '#686456'); gr.addColorStop(1, '#2c2a25');
    g.fillStyle = gr; g.fill(p);
    g.save(); g.clip(p);
    pon(g, '#5d8a32', .5, .36, .42, .85, .2); pon(g, '#86b24a', .42, .32, .2, .6, .09);
    g.strokeStyle = 'rgba(20,18,14,.45)'; g.lineWidth = .025;
    g.beginPath(); g.moveTo(.72, .45); g.lineTo(.8, .66); g.lineTo(.74, .85); g.moveTo(.8, .66); g.lineTo(.96, .74); g.stroke();
    g.restore();
    const hierba = new Lotes(['#1c3b22', '#386a32', '#5a9140']);
    for (let i = 0; i < 18; i++) hierba.brizna(['#1c3b22', '#386a32', '#5a9140'][Math.floor(rnd() * 3)], .15 + rnd() * .95, 1.02 + rnd() * .05, .08 + rnd() * .1, -Math.PI / 2 + (rnd() - .5) * 1.1, 0);
    hierba.trazar(g, .025);
  });

  C.bloque = hacer(1.04, 1.38, g => {
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(.55, 1.28, .55, .12, 0, 0, TAU); g.fill();
    let gr = g.createLinearGradient(0, .5, 0, 1.28); gr.addColorStop(0, '#5d564b'); gr.addColorStop(1, '#2c2822');
    g.fillStyle = gr; g.beginPath(); g.roundRect(.04, .48, .96, .8, .06); g.fill();
    gr = g.createLinearGradient(.04, .1, 1, .56); gr.addColorStop(0, '#a49a88'); gr.addColorStop(1, '#6c655a');
    g.fillStyle = gr; g.beginPath(); g.roundRect(.04, .1, .96, .46, .06); g.fill();
    g.fillStyle = 'rgba(255,245,220,.18)'; g.fillRect(.1, .13, .84, .04);
    pon(g, '#4f6e2c', .2, .2, .2, .6, .08);
    g.strokeStyle = '#6fd6ff'; g.lineWidth = .05; g.lineCap = 'round'; g.beginPath();
    for (let a = 0; a < 10; a += .25) { const r = .03 + a * .026; g.lineTo(.52 + Math.cos(a) * r, .88 + Math.sin(a) * r * .78); }
    g.stroke();
    pon(g, '#6fd6ff', .52, .88, .32, .35, .26);
  });

  C.juncosCortados = hacer(1, .7, g => {
    const l = new Lotes(['#2b4a22', '#4e7a34']);
    for (let i = 0; i < 9; i++) { const x = .18 + rnd() * .64; l.brizna(rnd() < .5 ? '#2b4a22' : '#4e7a34', x, .62, .1 + rnd() * .1, -Math.PI / 2 + (rnd() - .5) * .3, 0); }
    l.trazar(g, .045);
  });

  C.vasija = hacer(.8, 1.1, g => {
    const gr = g.createRadialGradient(.3, .52, .04, .42, .68, .42); gr.addColorStop(0, '#d1895a'); gr.addColorStop(.6, '#8a4a28'); gr.addColorStop(1, '#3e1f10');
    g.fillStyle = gr; g.beginPath(); g.ellipse(.4, .68, .3, .32, 0, 0, TAU); g.fill();
    g.fillStyle = '#6a3418'; g.fillRect(.27, .26, .26, .14);
    g.fillStyle = '#a65e34'; g.beginPath(); g.ellipse(.4, .26, .17, .06, 0, 0, TAU); g.fill();
    g.fillStyle = '#2a1308'; g.beginPath(); g.ellipse(.4, .26, .1, .03, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(40,20,8,.45)'; g.lineWidth = .025; g.beginPath(); g.ellipse(.4, .62, .29, .06, 0, 0, Math.PI); g.stroke();
    g.strokeStyle = 'rgba(255,215,160,.45)'; g.lineWidth = .03; g.beginPath(); g.arc(.4, .68, .22, 3.6, 4.6); g.stroke();
  });

  const cofre = abierto => g => {
    let gr = g.createLinearGradient(0, .56, 0, 1.06); gr.addColorStop(0, '#8e5a2c'); gr.addColorStop(1, '#4a2a12');
    g.fillStyle = gr; g.beginPath(); g.roundRect(.1, .56, .9, .5, .04); g.fill();
    g.strokeStyle = 'rgba(30,15,5,.5)'; g.lineWidth = .02; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(.12, .56 + i * .16); g.lineTo(.98, .56 + i * .16); g.stroke(); }
    const oro = (x, y, w, h) => { const o = g.createLinearGradient(x, y, x + w, y + h); o.addColorStop(0, '#ffe08a'); o.addColorStop(.5, '#d69a2e'); o.addColorStop(1, '#8a5a14'); g.fillStyle = o; g.fillRect(x, y, w, h); };
    oro(.08, .56, .08, .5); oro(.94, .56, .08, .5);
    if (abierto) {
      g.fillStyle = '#1e1208'; g.fillRect(.14, .44, .82, .16);
      pon(g, '#ffd060', .55, .5, .4, .5, .14);
      gr = g.createLinearGradient(0, .12, 0, .44); gr.addColorStop(0, '#9c6432'); gr.addColorStop(1, '#5e3616');
      g.fillStyle = gr; g.fillRect(.1, .12, .9, .32);
      oro(.1, .12, .9, .05);
    } else {
      gr = g.createLinearGradient(0, .26, 0, .6); gr.addColorStop(0, '#a86c38'); gr.addColorStop(1, '#6a3e1a');
      g.fillStyle = gr; g.beginPath(); g.moveTo(.1, .6); g.lineTo(.1, .42); g.quadraticCurveTo(.55, .18, 1, .42); g.lineTo(1, .6); g.closePath(); g.fill();
      g.strokeStyle = '#e8b448'; g.lineWidth = .06; g.beginPath(); g.moveTo(.1, .42); g.quadraticCurveTo(.55, .18, 1, .42); g.stroke();
      oro(.47, .5, .16, .18);
      g.fillStyle = '#3a2008'; g.beginPath(); g.arc(.55, .57, .025, 0, TAU); g.fill(); g.fillRect(.54, .57, .02, .06);
      g.fillStyle = 'rgba(255,250,220,.6)'; g.beginPath(); g.ellipse(.3, .34, .08, .025, -.3, 0, TAU); g.fill();
    }
  };
  C.cofre = hacer(1.1, 1.15, cofre(false));
  C.cofreAbierto = hacer(1.1, 1.15, cofre(true));

  C.cartel = hacer(1, 1.2, g => {
    let gr = g.createLinearGradient(.44, 0, .56, 0); gr.addColorStop(0, '#6a4626'); gr.addColorStop(1, '#2e1c0e');
    g.fillStyle = gr; g.fillRect(.45, .55, .1, .58);
    gr = g.createLinearGradient(0, .18, 0, .64); gr.addColorStop(0, '#b0844e'); gr.addColorStop(1, '#6e4a26');
    g.fillStyle = gr; g.beginPath(); g.roundRect(.1, .18, .8, .45, .06); g.fill();
    g.strokeStyle = '#3e2810'; g.lineWidth = .035; g.stroke();
    g.strokeStyle = 'rgba(50,28,10,.75)'; g.lineWidth = .03;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(.2, .3 + i * .1); g.lineTo(.8 - (i === 2 ? .2 : 0), .3 + i * .1); g.stroke(); }
    pon(g, '#5d8a32', .2, .2, .14, .5, .05);
  });

  C.puente = hacer(1, 1, g => {
    g.fillStyle = '#1a100a'; g.fillRect(0, 0, 1, 1);
    for (let i = 0; i < 3; i++) {
      const y = .02 + i * .333, v = (rnd() - .5) * 20;
      const gr = g.createLinearGradient(0, y, 0, y + .3);
      gr.addColorStop(0, rgba(aclarar([168, 120, 72], v))); gr.addColorStop(1, rgba(aclarar([98, 64, 36], v)));
      g.fillStyle = gr; g.beginPath(); g.roundRect(.02, y, .96, .3, .04); g.fill();
      g.strokeStyle = 'rgba(50,28,12,.45)'; g.lineWidth = .012;
      for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(.06, y + .1 + k * .1); g.quadraticCurveTo(.5, y + .08 + k * .1 + (rnd() - .5) * .04, .94, y + .1 + k * .1); g.stroke(); }
      g.fillStyle = '#2a1a0c'; g.beginPath(); g.arc(.1, y + .15, .025, 0, TAU); g.arc(.9, y + .15, .025, 0, TAU); g.fill();
    }
  });

  const placa = (pesada, on) => g => {
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(.5, .56, .44, .4, 0, 0, TAU); g.fill();
    const y = on ? .54 : .48;
    const gr = g.createRadialGradient(.4, y - .12, .05, .5, y, .45);
    gr.addColorStop(0, on ? '#6b7c86' : pesada ? '#a8957a' : '#9aa4aa'); gr.addColorStop(1, on ? '#2e3a42' : pesada ? '#4e4234' : '#4a5258');
    g.fillStyle = gr; g.beginPath(); g.ellipse(.5, y, .4, .36, 0, 0, TAU); g.fill();
    g.strokeStyle = on ? '#bff2ff' : 'rgba(220,240,255,.35)'; g.lineWidth = .045;
    g.beginPath(); g.ellipse(.5, y, .22, .19, 0, 0, TAU); g.stroke();
    if (pesada) { g.beginPath(); g.moveTo(.36, y); g.lineTo(.64, y); g.moveTo(.5, y - .13); g.lineTo(.5, y + .13); g.stroke(); }
    else { g.beginPath(); g.arc(.5, y, .06, 0, TAU); g.stroke(); }
  };
  C.placa = hacer(1, 1, placa(false, false));
  C.placaPesada = hacer(1, 1, placa(true, false));
  C.placaOn = hacer(1, 1, placa(false, true));

  C.reja = hacer(2, 1.35, g => {
    g.fillStyle = '#0c0806'; g.fillRect(0, 0, 2, 1.35);
    for (let i = 0; i < 7; i++) {
      const gr = g.createLinearGradient(.08 + i * .28, 0, .18 + i * .28, 0); gr.addColorStop(0, '#8a6a46'); gr.addColorStop(1, '#3a2614');
      g.fillStyle = gr; g.fillRect(.08 + i * .28, 0, .1, 1.35);
    }
    for (const y of [.3, .9]) { const gr = g.createLinearGradient(0, y, 0, y + .1); gr.addColorStop(0, '#6e6a66'); gr.addColorStop(1, '#2c2a28'); g.fillStyle = gr; g.fillRect(0, y, 2, .1); }
    g.fillStyle = '#c8c4bc'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(.13 + i * .28, .35, .03, 0, TAU); g.arc(.13 + i * .28, .95, .03, 0, TAU); g.fill(); }
  });

  C.cerradura = hacer(2, 1.35, g => {
    g.fillStyle = '#24160a'; g.fillRect(0, 0, 2, 1.35);
    for (let i = 0; i < 5; i++) {
      const gr = g.createLinearGradient(.04 + i * .4, 0, .4 + i * .4, 0); gr.addColorStop(0, '#8a5c30'); gr.addColorStop(1, '#4e3016');
      g.fillStyle = gr; g.fillRect(.04 + i * .4, .04, .36, 1.27);
    }
    for (const y of [.25, 1.0]) { const gr = g.createLinearGradient(0, y, 0, y + .08); gr.addColorStop(0, '#5e5a56'); gr.addColorStop(1, '#262422'); g.fillStyle = gr; g.fillRect(0, y, 2, .08); }
    const gr = g.createLinearGradient(.82, .5, 1.18, .9); gr.addColorStop(0, '#ffe08a'); gr.addColorStop(1, '#9a6a1c');
    g.fillStyle = gr; g.beginPath(); g.roundRect(.82, .5, .36, .4, .06); g.fill();
    g.fillStyle = '#2a1a0c'; g.beginPath(); g.arc(1, .64, .055, 0, TAU); g.fill(); g.fillRect(.977, .64, .046, .15);
  });

  C.charco = hacer(1, .6, g => {
    const gr = g.createRadialGradient(.45, .26, .04, .5, .3, .48); gr.addColorStop(0, '#4f98a4'); gr.addColorStop(1, '#173a44');
    g.fillStyle = gr; g.beginPath(); g.ellipse(.5, .3, .46, .24, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(200,240,250,.35)'; g.lineWidth = .02; g.beginPath(); g.ellipse(.5, .3, .44, .22, 0, 0, TAU); g.stroke();
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; piedra(g, .5 + Math.cos(a) * .47, .32 + Math.sin(a) * .25, .05 + rnd() * .03, rnd, true); }
  });

  // Setas que brillan (naranjas en la orilla, turquesas en la mazmorra).
  const setas = (sombrero, centro, borde) => hacer(.9, .9, g => {
    for (const [x, y, r] of [[.3, .62, .15], [.58, .7, .2], [.72, .56, .11]]) {
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x + .02, y + r * 1.05, r * 1.1, r * .3, 0, 0, TAU); g.fill();
      const pie = g.createLinearGradient(x - r * .3, 0, x + r * .3, 0); pie.addColorStop(0, '#f3ead6'); pie.addColorStop(1, '#a99c84');
      g.fillStyle = pie; g.beginPath(); g.roundRect(x - r * .28, y - r * .1, r * .56, r * 1.1, r * .2); g.fill();
      const gr = g.createRadialGradient(x - r * .25, y - r * .45, r * .05, x, y - r * .2, r * 1.1);
      gr.addColorStop(0, centro); gr.addColorStop(.6, sombrero); gr.addColorStop(1, borde);
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y - r * .1, r, r * .72, 0, Math.PI, TAU); g.quadraticCurveTo(x, y + r * .12, x - r, y - r * .1); g.fill();
      g.fillStyle = 'rgba(255,255,240,.75)';
      g.beginPath(); g.arc(x - r * .4, y - r * .42, r * .1, 0, TAU); g.arc(x + r * .25, y - r * .55, r * .08, 0, TAU); g.arc(x + r * .55, y - r * .25, r * .06, 0, TAU); g.fill();
    }
  });
  C.setasNaranja = setas('#f0862e', '#ffe39a', '#9a3a12');
  C.setasTurquesa = setas('#2fc6d0', '#d8fffb', '#0e5e6e');

  C.molino = hacer(6.4, 6.1, molino(rnd));
  return C;
}

/** El molino visto de tres cuartos: tejado de tablillas, piso de madera con ventanas encendidas y base de piedra. */
function molino(rnd) {
  return g => {
    const X = .2, W = 6, top = 2.1, H = 4;
    // Base de piedra.
    let gr = g.createLinearGradient(0, top + 1.4, 0, top + H);
    gr.addColorStop(0, '#2c2822'); gr.addColorStop(1, '#16130f');
    g.fillStyle = gr; g.fillRect(X, top + 1.4, W, H - 1.4);
    for (let f = 0; f < 6; f++) {
      let x = X + .02 - (f % 2) * .22;
      while (x < X + W) {
        const w = .34 + rnd() * .3, y = top + 1.45 + f * .43, v = (rnd() - .5) * 22 - f * 6;
        const x0 = Math.max(X + .02, x), x1 = Math.min(X + W - .02, x + w - .04);
        if (x1 - x0 > .08) {
          const sg = g.createLinearGradient(x0, y, x0 + .2, y + .38);
          sg.addColorStop(0, rgba(aclarar([158, 148, 128], v))); sg.addColorStop(1, rgba(aclarar([88, 80, 68], v)));
          g.fillStyle = sg; g.beginPath(); g.roundRect(x0, y, x1 - x0, .38, .07); g.fill();
        }
        x += w;
      }
    }
    for (let i = 0; i < 9; i++) pon(g, '#3f6a2a', X + rnd() * W, top + H - .1 - rnd() * .35, .3 + rnd() * .3, .7, .15);
    gr = g.createLinearGradient(0, top + H - .7, 0, top + H);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.45)');
    g.fillStyle = gr; g.fillRect(X, top + H - .7, W, .7);
    // Piso de madera.
    gr = g.createLinearGradient(0, top + .5, 0, top + 1.5);
    gr.addColorStop(0, '#5a3a20'); gr.addColorStop(1, '#3a2412');
    g.fillStyle = gr; g.fillRect(X, top + .5, W, 1.0);
    for (let i = 0; i < 20; i++) {
      const v = (rnd() - .5) * 24;
      g.fillStyle = rgba(aclarar([118, 80, 46], v)); g.fillRect(X + i * .3 + .015, top + .55, .27, .9);
    }
    g.fillStyle = '#24160a'; g.fillRect(X, top + .5, W, .1); g.fillRect(X, top + 1.4, W, .1);
    g.strokeStyle = '#24160a'; g.lineWidth = .1;
    for (const [a, b] of [[X + .1, X + 1.3], [X + W - 1.3, X + W - .1]]) { g.beginPath(); g.moveTo(a, top + 1.4); g.lineTo(b, top + .6); g.stroke(); }
    // Ventanas encendidas.
    for (const vx of [X + .9, X + W - 1.5]) {
      g.fillStyle = '#1c1108'; g.fillRect(vx - .06, top + .7, .72, .65);
      gr = g.createRadialGradient(vx + .3, top + 1.0, .05, vx + .3, top + 1.0, .45);
      gr.addColorStop(0, '#fff3c4'); gr.addColorStop(.6, '#ffc25a'); gr.addColorStop(1, '#c46a1e');
      g.fillStyle = gr; g.fillRect(vx, top + .76, .6, .53);
      g.fillStyle = '#1c1108'; g.fillRect(vx + .27, top + .76, .06, .53); g.fillRect(vx, top + .99, .6, .05);
      g.fillStyle = '#4a2e16'; g.fillRect(vx - .1, top + 1.32, .8, .07);
    }
    // Tejado de tablillas.
    const tejado = new Path2D();
    tejado.moveTo(X - .25, top + .62); tejado.lineTo(X + .55, .12); tejado.lineTo(X + W - .55, .08); tejado.lineTo(X + W + .25, top + .62); tejado.closePath();
    g.fillStyle = '#2a1410'; g.fill(tejado);
    g.save(); g.clip(tejado);
    for (let f = 0; f < 11; f++) {
      const y = .1 + f * .24, off = (f % 2) * .14;
      for (let x = X - .4 + off; x < X + W + .4; x += .28) {
        const v = (rnd() - .5) * 26 + f * 3;
        const sg = g.createLinearGradient(0, y, 0, y + .28);
        sg.addColorStop(0, rgba(aclarar([150, 78, 52], v))); sg.addColorStop(1, rgba(aclarar([78, 34, 24], v)));
        g.fillStyle = sg; g.beginPath(); g.roundRect(x, y, .26, .3, [0, 0, .08, .08]); g.fill();
      }
    }
    for (let i = 0; i < 7; i++) pon(g, '#4a6e2c', X + .3 + rnd() * (W - .6), .4 + rnd() * 2, .3 + rnd() * .35, .6, .15 + rnd() * .1);
    gr = g.createLinearGradient(X, 0, X + W, top);
    gr.addColorStop(0, 'rgba(255,190,120,.22)'); gr.addColorStop(.5, 'rgba(255,190,120,0)'); gr.addColorStop(1, 'rgba(10,10,40,.3)');
    g.fillStyle = gr; g.fillRect(X - .3, 0, W + .6, top + .7);
    g.restore();
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(X, top + .6, W, .12);
    // Chimenea.
    gr = g.createLinearGradient(X + W - 1.45, 0, X + W - 1.0, 0); gr.addColorStop(0, '#7a7264'); gr.addColorStop(1, '#3a352e');
    g.fillStyle = gr; g.fillRect(X + W - 1.45, -.05, .45, .85);
    g.fillStyle = '#2a2620'; g.fillRect(X + W - 1.5, -.08, .55, .1);
    // Puerta en arco.
    const px = X + W / 2;
    g.fillStyle = '#6a6052'; g.beginPath(); g.moveTo(px - .7, top + H); g.lineTo(px - .7, top + H - 1.1); g.arc(px, top + H - 1.1, .7, Math.PI, 0); g.lineTo(px + .7, top + H); g.closePath(); g.fill();
    gr = g.createLinearGradient(px - .55, 0, px + .55, 0); gr.addColorStop(0, '#5a3a1e'); gr.addColorStop(1, '#2e1c0c');
    g.fillStyle = gr; g.beginPath(); g.moveTo(px - .55, top + H); g.lineTo(px - .55, top + H - 1.1); g.arc(px, top + H - 1.1, .55, Math.PI, 0); g.lineTo(px + .55, top + H); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(20,10,4,.6)'; g.lineWidth = .03;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(px - .55 + i * .275, top + H - 1.6); g.lineTo(px - .55 + i * .275, top + H); g.stroke(); }
    g.fillStyle = '#2a2826'; g.fillRect(px - .55, top + H - .9, 1.1, .07); g.fillRect(px - .55, top + H - .4, 1.1, .07);
    // Farol junto a la puerta.
    g.fillStyle = '#1a1410'; g.fillRect(px + .85, top + H - 1.45, .2, .05); g.fillRect(px + 1.0, top + H - 1.45, .04, .2);
    gr = g.createLinearGradient(0, top + H - 1.3, 0, top + H - .95); gr.addColorStop(0, '#fff0b0'); gr.addColorStop(1, '#ff9a3a');
    g.fillStyle = gr; g.fillRect(px + .92, top + H - 1.27, .2, .3);
    g.strokeStyle = '#1a1410'; g.lineWidth = .03; g.strokeRect(px + .92, top + H - 1.27, .2, .3);
    // Cartel con espiga.
    g.fillStyle = '#b08850'; g.beginPath(); g.ellipse(px, top + 1.05, .35, .2, 0, 0, TAU); g.fill();
    g.strokeStyle = '#5a3a12'; g.lineWidth = .04; g.beginPath(); g.moveTo(px, top + .9); g.lineTo(px, top + 1.2);
    for (let i = 0; i < 3; i++) { g.moveTo(px, top + .95 + i * .08); g.lineTo(px + .1, top + .9 + i * .08); g.moveTo(px, top + .95 + i * .08); g.lineTo(px - .1, top + .9 + i * .08); }
    g.stroke();
  };
}

/** Dónde brillan las ventanas y el farol del molino (en casillas, respecto a la esquina del edificio). */
export const LUCES_MOLINO = [[1.2, 1.0, 'ventana'], [4.8, 1.0, 'ventana'], [4.02, 2.88, 'farol']];
