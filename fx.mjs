/**
 * Charca Brava · efectos visuales.
 * Partículas, tajos, ondas en el agua, golpes, textos flotantes, destellos y
 * «empujones» de cámara. El propietario (game.mjs) decide cuándo envejecen:
 * en pausa no se llama a update(), así que todo queda congelado.
 * Se evita shadowBlur (caro en Safari/iPhone): los brillos usan texturas
 * radiales precalculadas y mezcla aditiva.
 */
const TAU = Math.PI * 2;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const rand = (a, b) => a + Math.random() * (b - a);
const easeOut = t => 1 - (1 - t) ** 3;
const easeOutBack = t => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };

const glowCache = new Map();
/** Textura radial blanca en el centro y del color dado hacia fuera. `rgb` = 'r,g,b'. */
export function glowSprite(rgb, core = 0.18) {
  const key = rgb + '|' + core;
  let sprite = glowCache.get(key);
  if (sprite) return sprite;
  sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  const g = sprite.getContext('2d');
  const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(core, `rgba(${rgb},.9)`);
  gradient.addColorStop(0.45, `rgba(${rgb},.28)`);
  gradient.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gradient; g.fillRect(0, 0, 64, 64);
  glowCache.set(key, sprite);
  return sprite;
}

export function drawGlow(ctx, rgb, x, y, radius, alpha = 1, core) {
  if (radius <= 0 || alpha <= 0) return;
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(glowSprite(rgb, core), x - radius, y - radius, radius * 2, radius * 2);
}

let tintCanvas = null;
/**
 * Dibuja un recorte de imagen teñido (golpe blanco, daño rojo) sin filtros CSS,
 * que Safari no admite en canvas. Destino centrado en (dx, dy) del contexto actual.
 */
export function drawTinted(ctx, image, sx, sy, sw, sh, dx, dy, dw, dh, rgb, amount) {
  ctx.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh);
  if (!(amount > 0.01)) return;
  const scale = Math.min(2, (globalThis.devicePixelRatio || 1));
  const w = Math.max(1, Math.ceil(Math.abs(dw) * scale)), h = Math.max(1, Math.ceil(Math.abs(dh) * scale));
  if (!tintCanvas) tintCanvas = document.createElement('canvas');
  if (tintCanvas.width < w || tintCanvas.height < h) {
    tintCanvas.width = Math.max(tintCanvas.width, w); tintCanvas.height = Math.max(tintCanvas.height, h);
  }
  const t = tintCanvas.getContext('2d');
  t.globalCompositeOperation = 'source-over';
  t.clearRect(0, 0, w, h);
  t.drawImage(image, sx, sy, sw, sh, 0, 0, w, h);
  t.globalCompositeOperation = 'source-atop';
  t.fillStyle = `rgba(${rgb},1)`; t.fillRect(0, 0, w, h);
  t.globalCompositeOperation = 'source-over';
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * clamp(amount, 0, 1);
  ctx.drawImage(tintCanvas, 0, 0, w, h, dx, dy, dw, dh);
  ctx.globalAlpha = alpha;
}

const CONFETTI = ['#ffd86b', '#d7ff70', '#7ff5e0', '#ff9fbd', '#fff4c8', '#b99bff'];

export class Effects {
  constructor() { this.clear(); }

  clear() {
    this.particles = [];
    this.ripples = [];
    this.slashes = [];
    this.impacts = [];
    this.shocks = [];
    this.popups = [];
    this.flash = 0; this.flashMax = 1; this.flashColor = '255,255,255';
    this.punch = 0;
    /** Zona tapada por el HUD del jefe ({left,right,bottom}); los textos no se meten debajo. */
    this.ceiling = null;
  }

  // ───────── emisores ─────────
  add(particle) {
    this.particles.push(particle);
    if (this.particles.length > 320) this.particles.splice(0, this.particles.length - 320);
  }

  /** Chispas alargadas por su velocidad. `dir` (radianes) y `spread` orientan el abanico. */
  sparks(x, y, { count = 10, rgb = '235,255,150', speed = [140, 380], dir = 0, spread = TAU, life = [0.22, 0.45], width = 2.2 } = {}) {
    for (let i = 0; i < count; i++) {
      const a = dir + (Math.random() - 0.5) * spread, s = rand(speed[0], speed[1]);
      this.add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 5.5, gravity: 120,
        life: rand(life[0], life[1]), total: 0, rgb, width: width * rand(0.7, 1.2) });
    }
  }

  glows(x, y, { count = 8, rgb = '215,255,112', speed = [30, 150], size = [3, 7], life = [0.35, 0.8], gravity = 60, drag = 2 } = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, s = rand(speed[0], speed[1]);
      this.add({ kind: 'glow', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag, gravity,
        life: rand(life[0], life[1]), total: 0, rgb, size: rand(size[0], size[1]) });
    }
  }

  /** Gotas de agua que caen y dejan una onda al tocar `floor`. */
  drops(x, y, floor, count = 10, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9, s = rand(90, 230) * power;
      this.add({ kind: 'drop', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 0.6, gravity: 620,
        life: 1.4, total: 0, floor, size: rand(1.6, 3.2) });
    }
  }

  confetti(x, y, count = 60, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, s = rand(180, 520) * power;
      this.add({ kind: 'confetti', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 1.6, gravity: 260,
        life: rand(1.3, 2.3), total: 0, color: CONFETTI[i % CONFETTI.length], size: rand(4, 8),
        rotation: Math.random() * TAU, spin: rand(-11, 11), flutter: Math.random() * TAU });
    }
  }

  /** Brasas o motas que flotan hacia arriba. */
  embers(x, y, { count = 1, rgb = '255,170,90', rise = [30, 70], spread = 16, size = [2, 4], life = [0.7, 1.3] } = {}) {
    for (let i = 0; i < count; i++) {
      this.add({ kind: 'ember', x: x + rand(-spread, spread), y: y + rand(-spread * 0.4, spread * 0.4),
        vx: rand(-14, 14), vy: -rand(rise[0], rise[1]), drag: 0.4, gravity: 0,
        life: rand(life[0], life[1]), total: 0, rgb, size: rand(size[0], size[1]), seed: Math.random() * TAU });
    }
  }

  /** Estrella de impacto: un destello de cuatro puntas que se abre y se apaga. */
  impact(x, y, { rgb = '255,248,200', size = 46, life = 0.2, rotation = Math.random() } = {}) {
    this.impacts.push({ x, y, rgb, size, life, total: life, rotation });
    if (this.impacts.length > 24) this.impacts.shift();
  }

  /** Onda en el agua (elipse en perspectiva). */
  ripple(x, y, { radius = 40, life = 0.9, rgb = '170,250,225', width = 2, alpha = 0.55, aspect = 0.32 } = {}) {
    this.ripples.push({ x, y, radius, life, total: life, rgb, width, alpha, aspect });
    if (this.ripples.length > 48) this.ripples.shift();
  }

  /** Onda expansiva grande (supercroac, jefe). */
  shock(x, y, { radius = 400, life = 0.7, rgb = '143,255,241', width = 26, aspect = 0.62 } = {}) {
    this.shocks.push({ x, y, radius, life, total: life, rgb, width, aspect });
  }

  slash(side, { perfect = false, power = 1 } = {}) {
    this.slashes.push({ side, perfect, power, life: 0.26, total: 0.26 });
    if (this.slashes.length > 8) this.slashes.shift();
  }

  popup(text, x, y, { color = '#faffc2', size = 21, life = 0.95, vy = -36, stack = true } = {}) {
    const popup = { text, x, y, vy, life, total: life, color, size, lift: 0 };
    // Caja aproximada de cada texto: nunca deben montarse unos sobre otros.
    const gap = (a, b) => {
      const dx = Math.abs(a.x - b.x) - (a.text.length * a.size + b.text.length * b.size) * 0.3;
      const dy = Math.abs(a.y - a.lift - b.y + b.lift) - (a.size + b.size) * 0.52;
      return dx < 0 && dy < 0 ? (a.size + b.size) * 0.52 - (a.y - a.lift - b.y + b.lift) : 0;
    };
    const visible = this.popups.filter(other => other.life > other.total * 0.12);
    if (stack) {
      // El nuevo sube por encima de los que estorban.
      for (let tries = 0; tries < 8; tries++) {
        const other = visible.find(o => gap(o, popup) > 0);
        if (!other) break;
        popup.y = other.y - other.lift - (other.size + popup.size) * 0.54;
      }
    } else {
      // Un titular fijo (¡CROOOAC!) aparta hacia arriba a los demás y los apaga antes.
      for (const other of visible) {
        const push = gap(popup, other);
        if (push > 0) {
          other.lift += push + 6; other.life = Math.min(other.life, other.total * 0.55);
          other.vy = Math.min(other.vy, popup.vy * 1.9); // sube al ritmo del titular
        }
      }
    }
    this.popups.push(popup);
    if (this.popups.length > 18) this.popups.shift();
  }

  screenFlash(rgb = '255,255,255', amount = 0.5) {
    if (amount >= this.flash) { this.flash = amount; this.flashMax = amount; this.flashColor = rgb; }
  }

  kick(amount) { this.punch = Math.max(this.punch, amount); }

  // ───────── tiempo ─────────
  update(dt) {
    if (!(dt > 0)) return;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.total += dt; p.life -= dt;
      const drag = Math.exp(-(p.drag || 0) * dt);
      p.vx *= drag; p.vy = p.vy * drag + (p.gravity || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'confetti') { p.rotation += p.spin * dt; p.flutter += dt * 9; p.vx += Math.sin(p.flutter) * 40 * dt; }
      if (p.kind === 'drop' && p.vy > 0 && p.y >= p.floor) {
        this.ripple(p.x, p.floor, { radius: 9 + p.size * 3, life: 0.45, width: 1.2, alpha: 0.5 });
        p.life = 0;
      }
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (const p of this.popups) {
      // Desplazamiento suave cuando otro texto los aparta.
      if (p.lift > 0.5) { const step = p.lift * Math.min(1, dt * 16); p.y -= step; p.lift -= step; }
    }
    for (const list of [this.ripples, this.slashes, this.impacts, this.shocks, this.popups]) {
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].life -= dt;
        if (list[i].vy) list[i].y += list[i].vy * dt * (list[i].life / list[i].total);
        if (list[i].life <= 0) list.splice(i, 1);
      }
    }
    this.flash = Math.max(0, this.flash - dt * 3.2);
    this.punch = Math.max(0, this.punch - dt * 5);
  }

  // ───────── dibujo ─────────
  /** Ondas sobre el agua: se dibujan antes que los personajes. */
  drawWater(ctx) {
    if (!this.ripples.length) return;
    ctx.save();
    for (const r of this.ripples) {
      const t = 1 - r.life / r.total, e = easeOut(t);
      const radius = r.radius * (0.25 + e * 0.75);
      ctx.globalAlpha = r.alpha * (1 - t) ** 1.4;
      ctx.strokeStyle = `rgb(${r.rgb})`;
      ctx.lineWidth = r.width * (1.4 - t);
      ctx.beginPath(); ctx.ellipse(r.x, r.y, radius, radius * r.aspect, 0, 0, TAU); ctx.stroke();
      if (radius > 18) {
        ctx.globalAlpha *= 0.5;
        ctx.beginPath(); ctx.ellipse(r.x, r.y, radius * 0.62, radius * 0.62 * r.aspect, 0, 0, TAU); ctx.stroke();
      }
    }
    ctx.restore();
  }

  draw(ctx, layout) {
    ctx.save();
    this.drawShocks(ctx);
    this.drawSlashes(ctx, layout);
    this.drawParticles(ctx);
    this.drawImpacts(ctx);
    ctx.restore();
    this.drawPopups(ctx);
  }

  drawShocks(ctx) {
    for (const s of this.shocks) {
      const t = 1 - s.life / s.total, e = easeOut(t);
      const r = s.radius * (0.12 + e * 0.88);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(${s.rgb},${0.30 * (1 - t)})`;
      ctx.lineWidth = s.width * (1 - t * 0.6);
      ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r * s.aspect, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${0.75 * (1 - t)})`;
      ctx.lineWidth = 2.5 * (1 - t) + 0.5;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r * s.aspect, 0, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  /** Tajo en forma de media luna que se afila por los extremos y barre de arriba abajo. */
  drawSlashes(ctx, layout) {
    for (const slash of this.slashes) {
      const t = 1 - slash.life / slash.total;
      const sign = slash.side === 'left' ? -1 : 1;
      // El arco pasa justo por la zona donde se golpea a los bichos.
      const cx = layout.x + sign * layout.size * 0.13, cy = layout.y - layout.size * 0.02;
      const radius = layout.size * (slash.perfect ? 0.40 : 0.37) + t * layout.size * 0.04;
      // Ángulos de arriba hacia abajo en cada lado.
      const from = slash.side === 'left' ? Math.PI + 1.3 : -1.3;
      const to = slash.side === 'left' ? Math.PI - 1.1 : 1.1;
      const head = easeOut(clamp(t / 0.32, 0, 1));
      const tail = clamp((t - 0.1) / 0.9, 0, 1) ** 2 * 0.95;
      const a0 = from + (to - from) * tail, a1 = from + (to - from) * head;
      if (Math.abs(a1 - a0) < 0.02) continue;
      const fade = 1 - clamp((t - 0.42) / 0.58, 0, 1) ** 1.5;
      const thick = layout.size * (slash.perfect ? 0.16 : 0.13) * (0.85 + 0.15 * slash.power);
      const outer = slash.perfect ? '120,255,232' : '214,255,120';
      ctx.globalCompositeOperation = 'lighter';
      crescent(ctx, cx, cy, radius + thick * 0.25, a0, a1, thick * 1.5, `rgba(${outer},${0.32 * fade})`);
      crescent(ctx, cx, cy, radius, a0, a1, thick, `rgba(${outer},${0.75 * fade})`);
      crescent(ctx, cx, cy, radius - thick * 0.05, a0, a1, thick * 0.42, `rgba(255,255,240,${0.95 * fade})`);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  drawParticles(ctx) {
    for (const p of this.particles) {
      const fade = clamp(p.life * 2.6, 0, 1);
      switch (p.kind) {
        case 'spark': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = fade;
          ctx.strokeStyle = `rgb(${p.rgb})`; ctx.lineCap = 'round';
          ctx.lineWidth = p.width * fade + 0.4;
          const k = 0.045;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * k, p.y - p.vy * k); ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'glow':
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(ctx, p.rgb, p.x, p.y, p.size * 2.6, fade);
          ctx.globalCompositeOperation = 'source-over';
          break;
        case 'ember': {
          ctx.globalCompositeOperation = 'lighter';
          const flicker = 0.65 + 0.35 * Math.sin(p.total * 18 + p.seed);
          drawGlow(ctx, p.rgb, p.x + Math.sin(p.total * 4 + p.seed) * 5, p.y, p.size * 2.4, fade * flicker);
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'drop':
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = '#d6fff6';
          ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 0.75, p.size * 1.25, Math.atan2(p.vy, p.vx) + Math.PI / 2, 0, TAU); ctx.fill();
          break;
        case 'confetti': {
          ctx.globalAlpha = clamp(p.life * 1.5, 0, 1);
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rotation);
          ctx.scale(1, Math.abs(Math.cos(p.flutter)) * 0.85 + 0.15);
          ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
          ctx.restore();
          break;
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  drawImpacts(ctx) {
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.impacts) {
      const t = 1 - s.life / s.total;
      const size = s.size * (0.4 + easeOut(t) * 0.8);
      const alpha = 1 - t;
      drawGlow(ctx, s.rgb, s.x, s.y, size * 0.9, alpha * 0.8);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = `rgb(${s.rgb})`;
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rotation);
      starCross(ctx, size, size * 0.075);
      ctx.rotate(Math.PI / 4);
      starCross(ctx, size * 0.55, size * 0.06);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  drawPopups(ctx) {
    if (!this.popups.length) return;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const p of this.popups) {
      const t = 1 - p.life / p.total;
      const scale = t < 0.16 ? Math.max(0.2, easeOutBack(t / 0.16)) : 1;
      ctx.globalAlpha = clamp(p.life / (p.total * 0.35), 0, 1);
      const c = this.ceiling;
      const y = c && p.x > c.left - 40 && p.x < c.right + 40 ? Math.max(p.y, c.bottom + p.size * 0.6) : p.y;
      ctx.save(); ctx.translate(p.x, y); ctx.scale(scale, scale);
      ctx.font = `900 ${p.size}px ui-rounded, "Avenir Next", system-ui, sans-serif`;
      ctx.lineWidth = Math.max(4, p.size * 0.26);
      ctx.strokeStyle = 'rgba(8,34,30,.92)';
      ctx.strokeText(p.text, 0, p.size * 0.08);
      ctx.strokeText(p.text, 0, 0);
      const gradient = ctx.createLinearGradient(0, -p.size * 0.5, 0, p.size * 0.5);
      gradient.addColorStop(0, '#ffffff'); gradient.addColorStop(0.45, p.color); gradient.addColorStop(1, p.color);
      ctx.fillStyle = gradient; ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  /** Destello de pantalla completa (al final de todo). */
  drawFlash(ctx, width, height, calm = false) {
    if (this.flash <= 0.005) return;
    ctx.save();
    ctx.globalAlpha = calm ? Math.min(0.12, this.flash * 0.3) : this.flash;
    ctx.fillStyle = `rgb(${this.flashColor})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

/** Cruz de rombos finos (centro en el origen). */
function starCross(ctx, long, narrow) {
  ctx.beginPath();
  ctx.moveTo(-long, 0); ctx.lineTo(0, -narrow); ctx.lineTo(long, 0); ctx.lineTo(0, narrow); ctx.closePath();
  ctx.moveTo(0, -long); ctx.lineTo(narrow, 0); ctx.lineTo(0, long); ctx.lineTo(-narrow, 0); ctx.closePath();
  ctx.fill();
}

/** Media luna afilada entre los ángulos a0 y a1 con grosor máximo `thick`. */
function crescent(ctx, cx, cy, radius, a0, a1, thick, fill) {
  const steps = 18;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (a1 - a0) * i / steps;
    ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
  }
  for (let i = steps; i >= 0; i--) {
    const a = a0 + (a1 - a0) * i / steps;
    // Más grueso cerca de la cabeza (a1) que de la cola, como un tajo real.
    const u = i / steps, w = thick * Math.sin(Math.PI * u) ** 0.7 * (0.35 + 0.65 * u);
    ctx.lineTo(cx + Math.cos(a) * (radius - w), cy + Math.sin(a) * (radius - w));
  }
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
}
