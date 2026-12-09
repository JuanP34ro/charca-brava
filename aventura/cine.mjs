// Charca Brava · Aventura — cinemáticas: láminas pintadas a pantalla completa, con movimiento lento de cámara,
// fundidos y luces encima (piedras cantoras, la Corona, luciérnagas). Canvas 2D, sin shadowBlur ni ctx.filter.
//
// Una escena (véase historia.mjs):
//   fondo: ruta del dibujo · desde/hasta: [x, y, zoom] (x e y de 0 a 1 sobre el dibujo) · dura: segundos del viaje
//   centro: a qué altura de la pantalla queda el punto de interés (0,45 si no se dice)
//   noche: 0..1 (oscurece y enfría) · luciernagas: cuántas · polvo: true (tierra que cae)
//   luces: [{ x, y, r, color: [r, g, b], fuerza, pulso, canta, enciende: [t0, t1], apaga: [t0, t1] }]
//   corona: { x, y, tam, dibujo, enciende: [t0, t1] } — la Corona (el dibujo del clásico), con su brillo y sus chispas.

const TAU = Math.PI * 2;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const suave = k => k * k * (3 - 2 * k);
const FUNDIDO = 1.4;

/** Un brillo redondo prehecho: dibujarlo es mucho más barato que crear un degradado en cada fotograma. */
function brillo(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, `rgba(${color},1)`);
  d.addColorStop(.25, `rgba(${color},.55)`);
  d.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = d; g.fillRect(0, 0, 64, 64);
  return c;
}

export class Cine {
  constructor(canvas, { reducido = false } = {}) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.reducido = reducido;
    this.imgs = new Map();
    this.actual = null;
    this.anterior = null;
    this.encendido = false;
    this.w = this.h = 0;
    this.brillos = new Map();
    this.luciernaga = brillo('255,236,140');
    this.chispa = brillo('255,210,120');
    this.bichos = Array.from({ length: 24 }, (_, i) => ({ x: Math.random(), y: .25 + Math.random() * .7, f: .4 + Math.random() * .8, fase: Math.random() * TAU, tam: .6 + Math.random() * .7, i }));
    this.motas = Array.from({ length: 40 }, () => ({ x: Math.random(), y: Math.random(), v: .02 + Math.random() * .05, tam: .5 + Math.random() }));
    this.bucle = this.bucle.bind(this);
  }

  /** Carga un dibujo (una sola vez). */
  cargar(src) {
    if (!this.imgs.has(src)) {
      const img = new Image();
      img.decoding = 'async';
      const p = new Promise(ok => { img.onload = () => ok(img); img.onerror = () => ok(null); });
      img.src = src;
      this.imgs.set(src, { img, p, lista: false });
      p.then(r => { this.imgs.get(src).lista = !!r; });
    }
    return this.imgs.get(src).p;
  }
  precargar(escenas) { for (const e of escenas) { this.cargar(e.fondo); if (e.corona?.dibujo) this.cargar(e.corona.dibujo); } }

  /** Pasa a otra escena con un fundido. */
  escena(def) {
    this.precargar([def]);
    this.anterior = this.actual;
    this.actual = { def, t0: null };
    if (!this.encendido) { this.encendido = true; this.c.hidden = false; requestAnimationFrame(this.bucle); }
  }
  apagar() { this.encendido = false; this.c.hidden = true; this.actual = this.anterior = null; }

  bucle(ahora) {
    if (!this.encendido) return;
    requestAnimationFrame(this.bucle);
    this.pintar(ahora / 1000);
  }

  medir() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(this.c.clientWidth * dpr), h = Math.round(this.c.clientHeight * dpr);
    if (w === this.w && h === this.h) return;
    this.w = this.c.width = w; this.h = this.c.height = h;
    this.dpr = dpr;
    // Viñeta: bordes oscuros, como una lámina de cuento.
    const v = this.vineta = document.createElement('canvas');
    v.width = w; v.height = h;
    const g = v.getContext('2d');
    const d = g.createRadialGradient(w / 2, h * .42, Math.min(w, h) * .3, w / 2, h * .5, Math.max(w, h) * .75);
    d.addColorStop(0, 'rgba(0,0,0,0)');
    d.addColorStop(1, 'rgba(2,6,4,.62)');
    g.fillStyle = d; g.fillRect(0, 0, w, h);
  }

  pintar(s) {
    this.medir();
    const g = this.g, { w, h } = this;
    const a = this.actual;
    if (a && a.t0 === null) {
      // Empieza a contar cuando el dibujo está cargado (o si no se pudo cargar, para no quedarse en negro).
      const i = this.imgs.get(a.def.fondo);
      if (i && (i.lista || i.img.complete)) a.t0 = s;
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = '#04080a';
    g.fillRect(0, 0, w, h);
    const k = a?.t0 == null ? 0 : clamp((s - a.t0) / FUNDIDO, 0, 1);
    if (this.anterior?.t0 != null && k < 1) this.lamina(this.anterior, s, 1);
    if (a?.t0 != null) this.lamina(a, s, suave(k));
    if (k >= 1) this.anterior = null;
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (this.vineta) g.drawImage(this.vineta, 0, 0);
  }

  /** Dónde cae en pantalla el punto (x, y) del dibujo, y a qué escala. */
  encuadre(e, img, s) {
    const d = e.def, t = s - e.t0;
    const iw = img.naturalWidth || 1, ih = img.naturalHeight || 1;
    const k = this.reducido ? 1 : suave(clamp(t / (d.dura ?? 14), 0, 1));
    const [x0, y0, z0] = d.desde ?? [.5, .5, 1], [x1, y1, z1] = d.hasta ?? d.desde ?? [.5, .5, 1];
    const cx = x0 + (x1 - x0) * k, cy = y0 + (y1 - y0) * k, z = z0 + (z1 - z0) * k;
    const esc = Math.max(this.w / iw, this.h / ih) * z;
    const dw = iw * esc, dh = ih * esc;
    // El punto de interés al centro, sin dejar nunca borde vacío.
    const ox = clamp(this.w / 2 - cx * dw, this.w - dw, 0);
    const oy = clamp(this.h * (d.centro ?? .45) - cy * dh, this.h - dh, 0);
    return { ox, oy, dw, dh, esc, t };
  }

  lamina(e, s, alfa) {
    const g = this.g, d = e.def;
    const img = this.imgs.get(d.fondo)?.img;
    if (!img || !img.complete || !img.naturalWidth) return;
    const q = this.encuadre(e, img, s);
    const P = (x, y) => [q.ox + x * q.dw, q.oy + y * q.dh];
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = alfa;
    g.drawImage(img, q.ox, q.oy, q.dw, q.dh);
    if (d.noche) { g.fillStyle = `rgba(8,16,40,${d.noche})`; g.fillRect(0, 0, this.w, this.h); }
    g.globalCompositeOperation = 'lighter';
    for (const l of d.luces ?? []) this.luz(l, P, q, alfa);
    if (d.corona) this.corona(d.corona, P, q, alfa);
    if (d.luciernagas) this.luciernagas(d.luciernagas, s, alfa);
    g.globalCompositeOperation = 'source-over';
    if (d.polvo) this.polvo(s, alfa);
  }

  /** Cuánto luce algo que se enciende o se apaga entre dos momentos de la escena. */
  static nivel(l, t) {
    let v = 1;
    if (l.enciende) v *= suave(clamp((t - l.enciende[0]) / (l.enciende[1] - l.enciende[0]), 0, 1));
    if (l.apaga) v *= 1 - suave(clamp((t - l.apaga[0]) / (l.apaga[1] - l.apaga[0]), 0, 1));
    return v;
  }

  sprite(color) {
    const clave = color.join(',');
    if (!this.brillos.has(clave)) this.brillos.set(clave, brillo(clave));
    return this.brillos.get(clave);
  }

  luz(l, P, q, alfa) {
    const g = this.g, t = q.t;
    const nivel = Cine.nivel(l, t);
    if (nivel <= .01) return;
    const [x, y] = P(l.x, l.y);
    const r = l.r * q.dw;
    const pulso = l.pulso ? 1 + Math.sin(t * l.pulso * TAU) * .18 : 1;
    const f = (l.fuerza ?? .8) * nivel * alfa;
    g.globalAlpha = clamp(f * pulso, 0, 1);
    const sp = this.sprite(l.color);
    g.drawImage(sp, x - r * pulso, y - r * pulso, r * 2 * pulso, r * 2 * pulso);
    g.globalAlpha = clamp(f * .9, 0, 1);
    g.drawImage(sp, x - r * .3, y - r * .3, r * .6, r * .6);
    // La piedra canta: ondas que se abren sobre el agua.
    if (l.canta && !this.reducido) {
      g.strokeStyle = `rgb(${l.color.join(',')})`;
      g.lineWidth = 1.6 * this.dpr;
      for (let n = 0; n < 3; n++) {
        const k = ((t * .45 + n / 3) % 1);
        g.globalAlpha = clamp((1 - k) * .55 * f, 0, 1);
        g.beginPath(); g.ellipse(x, y + r * .15, r * (.4 + k * 1.8), r * (.4 + k * 1.8) * .42, 0, 0, TAU); g.stroke();
      }
    }
  }

  /** La Corona: aro de oro con cinco puntas curvas como antenas y una piedra ámbar oscura con halo, como un eclipse. */
  corona(c, P, q, alfa) {
    const g = this.g, t = q.t;
    const nivel = Cine.nivel(c, t);
    const [x, y] = P(c.x, c.y);
    const s = c.tam * q.dw;
    const pulso = 1 + Math.sin(t * 1.3 * TAU) * .12;
    // Brillo.
    g.globalAlpha = clamp(nivel * alfa * .9 * pulso, 0, 1);
    const sp = this.sprite([255, 186, 80]);
    g.drawImage(sp, x - s * 3.2 * pulso, y - s * 2.6 * pulso, s * 6.4 * pulso, s * 5.2 * pulso);
    // La corona (siempre, aunque sin brillo apenas se ve: está a oscuras).
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = alfa * (.55 + .45 * nivel);
    const img = c.dibujo && this.imgs.get(c.dibujo)?.img;
    if (img?.complete && img.naturalWidth) {
      const w = s * 1.25, h = w * img.naturalHeight / img.naturalWidth;
      g.drawImage(img, x - w / 2, y - h * .78, w, h);
    } else this.coronaDeCodigo(g, x, y, s, nivel);
    g.globalCompositeOperation = 'lighter';
    // Chispas que suben.
    if (!this.reducido && nivel > .05) {
      for (let i = 0; i < 14; i++) {
        const k = (t * .35 + i / 14) % 1;
        const cx = x + Math.sin(i * 7.3 + t * 1.1) * s * (.4 + k * 1.2);
        const cy = y - s * .2 - k * s * 4;
        const r = s * .12 * (1 - k * .6);
        g.globalAlpha = clamp((1 - k) * nivel * alfa, 0, 1);
        g.drawImage(this.chispa, cx - r, cy - r, r * 2, r * 2);
      }
    }
  }

  /** Por si no carga su dibujo: aro de oro con puntas rematadas en bolas y una gema roja. */
  coronaDeCodigo(g, x, y, s, nivel) {
    g.save();
    g.translate(x, y);
    const oro = g.createLinearGradient(0, -s * .9, 0, s * .2);
    oro.addColorStop(0, '#fff1b8'); oro.addColorStop(.45, '#f0b444'); oro.addColorStop(1, '#7a4a10');
    g.strokeStyle = oro; g.fillStyle = oro;
    g.lineCap = 'round';
    g.lineWidth = s * .09;
    for (let i = -2; i <= 2; i++) {
      const bx = i * s * .2, alto = s * (.62 - Math.abs(i) * .1);
      g.beginPath();
      g.moveTo(bx, -s * .08);
      g.quadraticCurveTo(bx + i * s * .1, -alto * .6, bx + i * s * .16, -alto);
      g.stroke();
      g.beginPath(); g.arc(bx + i * s * .16, -alto, s * .075, 0, TAU); g.fill();
    }
    // El aro.
    g.beginPath();
    g.ellipse(0, 0, s * .52, s * .16, 0, 0, Math.PI); g.lineTo(-s * .52, -s * .14);
    g.ellipse(0, -s * .14, s * .52, s * .12, 0, Math.PI, 0, true);
    g.closePath(); g.fill();
    // La piedra: ámbar oscuro con un halo fino.
    g.fillStyle = '#4a1e04';
    g.beginPath(); g.arc(0, -s * .05, s * .1, 0, TAU); g.fill();
    g.strokeStyle = `rgba(255,214,110,${.5 + .5 * nivel})`;
    g.lineWidth = s * .03;
    g.beginPath(); g.arc(0, -s * .05, s * .13, 0, TAU); g.stroke();
    g.restore();
  }

  luciernagas(n, s, alfa) {
    const g = this.g, { w, h } = this;
    for (const b of this.bichos.slice(0, n)) {
      const mov = this.reducido ? 0 : s;
      const x = (b.x + Math.sin(mov * .13 * b.f + b.fase) * .05) * w;
      const y = (b.y + Math.sin(mov * .21 * b.f + b.fase * 2) * .04) * h;
      const parpadeo = .35 + .65 * Math.max(0, Math.sin(s * b.f * 1.7 + b.fase));
      const r = 9 * b.tam * this.dpr * (.7 + parpadeo * .5);
      g.globalAlpha = clamp(parpadeo * alfa, 0, 1);
      g.drawImage(this.luciernaga, x - r, y - r, r * 2, r * 2);
    }
  }

  polvo(s, alfa) {
    if (this.reducido) return;
    const g = this.g, { w, h } = this;
    g.fillStyle = 'rgb(176,150,110)';
    for (const m of this.motas) {
      const y = ((m.y + s * m.v) % 1) * h * .7;
      const x = (m.x + Math.sin(s * .7 + m.x * 9) * .01) * w;
      g.globalAlpha = .35 * alfa * (1 - y / (h * .7));
      g.fillRect(x, y, 2 * m.tam * this.dpr, 2 * m.tam * this.dpr);
    }
  }
}
