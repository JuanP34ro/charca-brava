/**
 * Charca Brava · dirección del primer duelo contra Don Zumbón.
 *
 * Solo presentación, igual que boss-fx.mjs para el Eclipse: no toca reglas,
 * tiempos ni la geometría de bossScreenPosition (la fijan las pruebas).
 *  - Pose viva: se agacha y se echa atrás antes de embestir, se estira al
 *    cargar, empuja contra la espada, retrocede con muelle al recibir golpes y
 *    se marea cuando las ranas lo bloquean.
 *  - Luz de contorno, destello blanco del golpe, ojos y cuerno que se encienden.
 *  - Estela de siluetas y agua al embestir, chispas de espada contra armadura,
 *    escamas de caparazón, rugido de la fase 2 y estallido del último golpe.
 *  - Cámara suave que se acerca al cargar y golpea en los impactos.
 * Rendimiento: sin shadowBlur ni filtros; siluetas precalculadas y brillos en sprite.
 */
import { BossDirector, COLORS, starLines } from './boss-fx.mjs?v=duelo-10';
import { bossScreenPosition } from './combat-visuals.mjs?v=duelo-3';
import { glowSprite } from './fx.mjs?v=blade-1';

const TAU = Math.PI * 2;
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const mix = (a, b, t) => a + (b - a) * t;
const ease = n => { const p = clamp(n); return p * p * (3 - 2 * p); };
const rand = (a, b) => a + Math.random() * (b - a);

// Puntos del dibujo royal-beetle (420 × 417 px): ojos, punta del cuerno, hocico, corona.
const ART = { w: 420, h: 417, eyes: [[76, 209], [132, 197]], horn: [127, 45], snout: [58, 262], crown: [175, 40], back: [330, 330] };
const EVENTS = new Set(['bossStart', 'bossPhase', 'bossHit', 'bossBlocked', 'bossRage', 'damage']);
const CHARGE_RIM = '255,140,110';

// Siluetas a resolución reducida (se pintan a ~140 px): una sola copia barata por color.
const baked = new WeakMap();
const BAKE = 220;
function bake(img, rgb, rim) {
  let byKey = baked.get(img);
  if (!byKey) { byKey = new Map(); baked.set(img, byKey); }
  const key = rgb + (rim ? '|rim' : '');
  let canvas = byKey.get(key);
  if (canvas) return canvas;
  const w = Math.min(BAKE, img.naturalWidth), h = Math.round(w * img.naturalHeight / img.naturalWidth);
  canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d');
  if (rim) {
    // Contorno: la silueta desplazada a los lados y hacia arriba, menos el propio dibujo.
    const o = w * 0.016;
    c.drawImage(img, -o, -o * 1.3, w, h); c.drawImage(img, o, -o * 1.3, w, h);
    c.globalCompositeOperation = 'destination-out'; c.drawImage(img, 0, 0, w, h);
  } else c.drawImage(img, 0, 0, w, h);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = 'rgb(' + rgb + ')'; c.fillRect(0, 0, w, h);
  byKey.set(key, canvas);
  return canvas;
}

export class DuelDirector extends BossDirector {
  constructor() {
    super();
    this.paint = this.paint.bind(this);
  }

  reset() {
    super.reset();
    this.pos = null; this.boss = null; this.img = null;
    this.zoomS = 1; this.anchor = null; this.dt = 0;
    this.eyeFlare = 0; this.roar = 0; this.roarAt = null;
    this.emit = { gather: 0, paw: 0, trail: 0, grind: 0, steam: 0 };
    this.lookState = null;
    this.burst = null;
  }

  observe(events) {
    for (const event of events) {
      if (!EVENTS.has(event.type)) continue;
      if (event.type === 'damage' && event.source !== 'boss') continue;
      this.queue.push(event);
    }
    return events;
  }

  /** Dónde cae en pantalla un punto del dibujo (u, v), con la pose actual. */
  art(p, u, v, look = this.lookState) {
    const img = this.img, nw = img?.naturalWidth || ART.w, nh = img?.naturalHeight || ART.h;
    const w = p.drawSize * 1.12, h = w * nh / nw;
    let lx = (-w / 2 + u / nw * w) * p.mirror, ly = -h * 0.54 + v / nh * h;
    const foot = p.drawSize * 0.4;
    if (look) { lx *= look.sx; ly = foot + (ly - foot) * look.sy; }
    const a = p.rotation + (look ? look.rot : 0), c = Math.cos(a), s = Math.sin(a);
    return { x: p.x + (look ? look.dx : 0) + lx * c - ly * s, y: p.y + (look ? look.dy : 0) + lx * s + ly * c };
  }

  // ───────── reacciones ─────────
  recoil(power, side) {
    if (!this.motion) return;
    // Rebota hacia arriba (no hacia el borde, para no salirse de la pantalla).
    this.knock.vx += side * 70 * power;
    this.knock.vy -= 190 * power;
    this.knock.vr += side * 1.4 * power;
    this.squash = Math.max(this.squash, 0.8 * power);
  }

  react(event, v) {
    const snap = event.boss || this.boss;
    const p = snap ? bossScreenPosition(snap, v.layout, v.clock) : this.pos;
    if (!p) return;
    const side = p.side, S = p.drawSize, water = p.lowY + S * 0.42, L = v.layout;
    switch (event.type) {
      case 'bossStart':
        this.reset();
        break;
      case 'bossPhase':
        if (event.phase === 'telegraph') { this.eyeFlare = 1; this.ting = 1; }
        else if (event.phase === 'charge') {
          // Arranque: salpicón trasero y destello del cuerno.
          const horn = this.art(p, ...ART.horn);
          this.motes(horn.x, horn.y, { n: 6, rgb: snap.enraged ? COLORS.crimson : '255,170,120', speed: [40, 140], size: [2, 5], life: [0.25, 0.45] });
          this.drops(p.x + side * S * 0.25, water, water, { n: 10, speed: [140, 320], spread: 1.1 });
          this.impulse({ shake: 2.5 });
        } else if (event.phase === 'vulnerable') {
          // Choque contra la espada de la rana: chispas, onda en el agua y un pequeño rebote.
          const c = p.contact || { x: p.x - side * S * 0.35, y: p.y };
          this.sparks(c.x, c.y, { n: 16, rgb: COLORS.gold, speed: [180, 520], dir: -Math.PI / 2, spread: 2.8, width: 2.2 });
          this.sparks(c.x, c.y, { n: 6, rgb: COLORS.white, speed: [120, 300], dir: -Math.PI / 2, spread: 2.2, width: 1.5 });
          this.burst = { x: c.x, y: c.y, life: 0.22, total: 0.22, size: S * 0.55, rgb: COLORS.gold };
          this.ring(p.x, water, { r0: S * 0.2, r1: S * 0.75, life: 0.6, rgb: '190,240,255', width: 2.4, aspect: 0.22, alpha: 0.7 });
          this.drops(p.x - side * S * 0.1, water, water, { n: 12, speed: [160, 380], spread: 1.2 });
          this.recoil(0.25, side);
          this.impulse({ shake: 5, punch: 0.5, at: c });
        } else if (event.phase === 'recover') {
          this.drops(p.x, water, water, { n: 6, speed: [90, 220] });
        }
        break;
      case 'bossHit': {
        const meet = !event.superAttack && p.phase === 'vulnerable' && p.contact ? p.contact : { x: p.x, y: p.y + S * 0.12 };
        const away = side < 0 ? Math.PI : 0, up = side < 0 ? -2.3 : -0.84;
        if (event.hp <= 0) { this.finalBlow(p, meet, water); break; }
        const power = event.superAttack ? 1 : event.blocked ? 0.8 : 0.55;
        this.recoil(power, side);
        this.hit = Math.max(this.hit, 0.8); this.hitRgb = event.superAttack ? '205,255,240' : COLORS.white;
        this.sparks(meet.x, meet.y, { n: Math.round(10 + 10 * power), rgb: COLORS.gold, dir: away, spread: 1.9, speed: [200, 580] });
        this.sparks(meet.x, meet.y, { n: 5, rgb: COLORS.white, dir: away, spread: 2.6, speed: [120, 320], width: 1.6 });
        this.shards(meet.x, meet.y, { n: Math.round(3 + 7 * power), dir: up, spread: 1.5, speed: [170, 420], size: [3, 7], floor: water });
        this.burst = { x: meet.x, y: meet.y, life: 0.2, total: 0.2, size: S * (0.45 + 0.35 * power), rgb: event.superAttack ? COLORS.lunar : COLORS.gold };
        if (event.superAttack) {
          this.ring(p.x, p.y, { r0: S * 0.2, r1: S * 1.1, life: 0.55, rgb: '170,255,230', width: 7, aspect: 0.8 });
          this.motes(p.x, p.y, { n: 14, rgb: '190,255,235', speed: [60, 220] });
        }
        this.eyeFlare = Math.max(this.eyeFlare, 0.6);
        this.impulse({ shake: 3 + 5 * power, punch: 0.35 + 0.45 * power, at: meet, flash: event.superAttack ? 0.1 : 0, flashRgb: '205,255,240' });
        break;
      }
      case 'bossBlocked': {
        const head = this.art(p, ...ART.crown);
        this.ring(p.x, p.y, { r0: S * 0.2, r1: S * 0.85, life: 0.5, rgb: COLORS.lunar, width: 5, aspect: 0.78 });
        this.motes(head.x, head.y, { n: 10, rgb: '160,255,235', speed: [40, 160], size: [2, 5] });
        break;
      }
      case 'bossRage': {
        // Rugido: anillos rojos desde el hocico, vapor y temblor fuerte.
        this.roar = 0.75; this.roarAt = null; this.eyeFlare = 1;
        this.motes(p.x, p.y, { n: 22, rgb: COLORS.crimson, speed: [60, 260], size: [3, 7], life: [0.6, 1.1], gravity: -60 });
        this.impulse({ shake: 12, punch: 0.9, at: { x: p.x, y: p.y }, flash: 0.1, flashRgb: '255,70,60' });
        break;
      }
      case 'damage': {
        // El jefe arrolla a las ranas: embestida hacia ellas y vuelta con muelle.
        if (this.motion) { this.knock.vx -= side * 560; this.knock.vr -= side * 1.2; }
        this.eyeFlare = 1;
        this.ring(L.x, L.y, { r0: L.size * 0.1, r1: L.size * 0.75, life: 0.45, rgb: COLORS.crimson, width: 6, aspect: 0.7 });
        this.sparks(L.x, L.y, { n: 14, rgb: '255,120,150', speed: [160, 420] });
        this.impulse({ shake: 10, punch: 0.6, at: { x: L.x, y: L.y } });
        break;
      }
    }
  }

  /** Último golpe del primer duelo: el caparazón estalla en luz y escamas. */
  finalBlow(p, meet, water) {
    const S = p.drawSize;
    this.hit = 1; this.hitRgb = COLORS.white;
    this.recoil(1.2, p.side);
    this.shards(p.x, p.y, { n: 30, speed: [220, 620], spread: 2.9, size: [4, 10], floor: water });
    this.sparks(meet.x, meet.y, { n: 36, rgb: COLORS.gold, speed: [260, 760], width: 3 });
    this.sparks(p.x, p.y, { n: 18, rgb: COLORS.white, speed: [200, 540], width: 2 });
    this.motes(p.x, p.y, { n: 22, rgb: COLORS.violet, speed: [60, 260], size: [3, 8] });
    this.ring(p.x, p.y, { r0: S * 0.1, r1: S * 1.5, life: 0.6, rgb: COLORS.gold, width: 8, aspect: 0.8 });
    this.ring(p.x, p.y, { r0: S * 0.1, r1: S * 2.3, life: 0.85, rgb: COLORS.violet, width: 6, aspect: 0.6 });
    this.ring(p.x, water, { r0: S * 0.3, r1: S * 1.6, life: 0.9, rgb: '190,240,255', width: 3, aspect: 0.22 });
    this.impulse({ shake: 14, punch: 1, at: { x: p.x, y: p.y }, flash: 0.35, flashRgb: '255,246,215', freeze: 0.12 });
  }

  // ───────── por fotograma ─────────
  /** `v` = { boss, layout, clock, moving, img }; boss es null fuera del duelo (las partículas siguen). */
  update(dt, v) {
    this.dt = dt;
    this.motion = v ? v.moving : true;
    if (v?.img) this.img = v.img;
    const boss = v?.boss && v.boss.hp > 0 && v.layout ? v.boss : null;
    // Primero los eventos (con la última posición conocida: el golpe final llega cuando el jefe ya no está).
    if (v?.layout) for (const event of this.queue.splice(0)) this.react(event, v);
    else this.queue.length = 0;
    this.boss = boss;
    if (boss) this.pos = bossScreenPosition(boss, v.layout, v.clock);
    this.view = boss ? v : null;
    this.time += dt;
    if (boss && dt > 0) this.emitters(dt, boss, this.pos, v);
    this.eyeFlare = Math.max(0, this.eyeFlare - dt * 1.6);
    if (this.burst && (this.burst.life -= dt) <= 0) this.burst = null;
    this.stepParts(dt);
    this.camera = boss ? this.frame(v) : { ax: 0, ay: 0, zoom: 1, x: 0, y: 0 };
    if (!boss) { this.zoomS = 1; this.anchor = null; }
  }

  emitters(dt, boss, p, v) {
    const m = this.motion, S = p.drawSize, side = p.side, water = p.lowY + S * 0.42, q = p.phaseProgress;
    const look = this.look(v.clock);
    const pulse = (key, rate, fn) => { this.emit[key] += dt * rate; while (this.emit[key] >= 1) { this.emit[key]--; fn(); } };
    if (boss.phase === 'telegraph' && !boss.blocked) {
      // Energía que se concentra en el cuerno y patadas en el agua.
      const horn = this.art(p, ...ART.horn, look);
      if (m) pulse('gather', 10 + 34 * q, () => this.gather(horn.x, horn.y, S * (0.28 + 0.2 * (1 - q)), boss.enraged ? COLORS.crimson : '255,160,120'));
      pulse('paw', 3.2, () => {
        const back = this.art(p, ...ART.back, look);
        this.drops(back.x, water, water, { n: 4, speed: [80, 200], spread: 0.9 });
      });
    } else if (boss.phase === 'charge' && m) {
      // Estela de agua levantada por las patas.
      pulse('trail', 40, () => this.drops(p.x + side * S * rand(0, 0.3), water, water, { n: 1, speed: [120, 300], spread: 0.8 }));
    } else if (boss.phase === 'vulnerable' && !boss.blocked && p.contact) {
      // La espada rechina contra la armadura mientras el jefe empuja.
      pulse('grind', 9, () => this.sparks(p.contact.x, p.contact.y, { n: 2, rgb: COLORS.gold, speed: [90, 240], dir: -Math.PI / 2 + side * 0.6, spread: 1.2, width: 1.6, life: [0.18, 0.35] }));
    }
    if (boss.enraged && m) {
      pulse('steam', 2.2, () => {
        const snout = this.art(p, ...ART.snout, look);
        this.motes(snout.x, snout.y, { n: 2, rgb: '255,190,205', speed: [20, 60], dir: -Math.PI / 2, spread: 1, gravity: -70, size: [3, 6], life: [0.5, 0.8] });
      });
    }
    if (this.roar > 0) {
      const before = this.roar;
      this.roar = Math.max(0, this.roar - dt);
      const snout = this.art(p, ...ART.snout, look);
      for (const mark of [0.75, 0.55, 0.35]) {
        if (before >= mark && this.roar < mark) this.ring(snout.x, snout.y, { r0: S * 0.1, r1: S * 1.6, life: 0.6, rgb: COLORS.crimson, width: 5, aspect: 0.75 });
      }
    }
  }

  /** Cámara: se acerca entre el jefe y las ranas al cargar, y golpea en los impactos. */
  frame(v) {
    const p = this.pos, b = this.boss, L = v.layout;
    const cam = { ax: L.x, ay: L.y, zoom: 1, x: 0, y: 0 };
    if (!this.motion || !p || !b) return cam;
    const q = p.phaseProgress;
    let target = 1;
    if (b.phase === 'telegraph') target = 1 + 0.05 * ease(q);
    else if (b.phase === 'charge') target = 1.065;
    else if (b.phase === 'vulnerable') target = 1.065 - 0.065 * ease(q / 0.7);
    const k = 1 - Math.exp(-this.dt * 7);
    this.zoomS += (target - this.zoomS) * k;
    const want = { x: p.x, y: p.y - p.drawSize * 0.6 }; // ancla en la corona: el jefe no se mueve al acercar
    if (!this.anchor) this.anchor = { ...want };
    this.anchor.x += (want.x - this.anchor.x) * k; this.anchor.y += (want.y - this.anchor.y) * k;
    if (Math.abs(this.zoomS - target) < 0.0004) this.zoomS = target;
    cam.ax = this.anchor.x; cam.ay = this.anchor.y; cam.zoom = this.zoomS;
    if (this.punch > 0 && this.punchAt) {
      const pq = this.punch * this.punch;
      cam.zoom += 0.05 * pq;
      cam.ax = mix(cam.ax, this.punchAt.x, 0.5 * pq); cam.ay = mix(cam.ay, this.punchAt.y, 0.5 * pq);
    }
    if (this.shake > 0) { cam.x = Math.sin(this.time * 71) * this.shake * 0.8; cam.y = Math.cos(this.time * 59) * this.shake * 0.6; }
    return cam;
  }

  /** Pose extra para drawBoss (y estado de luces para paint). */
  look(clock) {
    const b = this.boss, p = this.pos;
    const L = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, rim: COLORS.violet, rimA: 0.45, eye: COLORS.gold, eyeA: 0.3, horn: 0, tint: COLORS.crimson, tintA: 0, stun: 0 };
    if (!b || !p) { this.lookState = L; return L; }
    const q = p.phaseProgress, side = p.side, S = p.drawSize;
    if (b.enraged) { L.rim = COLORS.crimson; L.eye = '255,80,90'; L.eyeA = 0.6 + 0.2 * Math.sin(clock * 9); L.tintA = 0.1 + 0.05 * Math.sin(clock * 9); }
    if (b.phase === 'telegraph' && !b.blocked) {
      // Anticipación: se agacha, se echa atrás y se le encienden ojos y cuerno.
      const e = ease(q);
      L.sy = 1 - 0.07 * e; L.sx = 1 + 0.045 * e; L.rot = side * 0.06 * e; L.dy = S * 0.02 * e;
      if (!b.enraged) { L.eye = '255,150,90'; L.rim = CHARGE_RIM; }
      L.eyeA = mix(L.eyeA, 1, e); L.horn = e; L.rimA = 0.45 + 0.45 * e;
    } else if (b.phase === 'charge') {
      L.sx = 1.07; L.sy = 0.95; L.rot = -side * 0.04; L.eyeA = 1; L.horn = 1; L.rimA = 0.9;
      if (!b.enraged) { L.eye = '255,150,90'; L.rim = CHARGE_RIM; }
    } else if (b.phase === 'vulnerable') {
      if (b.blocked) {
        // Mareado: se balancea, ojos apagados, contorno frío.
        L.rot = Math.sin(clock * 5) * 0.05; L.dy = -Math.abs(Math.sin(clock * 5)) * S * 0.012;
        L.eyeA = 0.12; L.rim = COLORS.lunar; L.rimA = 0.6; L.stun = 1; L.tintA = 0;
      } else {
        // Empuja contra la espada: tiembla y brilla en dorado («¡golpéalo!»).
        L.dx = -side * (1.5 + Math.sin(clock * 38) * 1.5);
        L.eyeA = Math.max(L.eyeA, 0.8); L.rim = COLORS.gold; L.rimA = 0.55 + 0.25 * Math.sin(clock * 8);
      }
    } else if (b.phase === 'recover') L.eyeA *= 0.6;
    L.eyeA = Math.min(1, L.eyeA + this.eyeFlare * 0.6);
    if (this.motion) {
      const k = this.knock;
      L.dx += k.x; L.dy += k.y; L.rot += k.r;
      L.sx *= 1 + 0.07 * this.squash; L.sy *= 1 - 0.08 * this.squash;
    } else { L.dx = L.dy = L.rot = 0; L.sx = L.sy = 1; }
    this.lookState = L;
    return L;
  }

  /** drawBoss llama a esto para pintar el dibujo real (ya con su transformación y espejo). */
  paint(ctx, img, x0, y0, w, h) {
    this.img = img;
    const L = this.lookState || this.look(0), base = ctx.globalAlpha;
    ctx.drawImage(img, x0, y0, w, h);
    if (L.rimA > 0.01) {
      // Luz de contorno (precalculada): un borde fino alrededor del dibujo.
      ctx.globalAlpha = base * clamp(L.rimA);
      ctx.drawImage(bake(img, L.rim, true), x0, y0, w, h);
    }
    if (L.tintA > 0.01) { ctx.globalAlpha = base * L.tintA; ctx.drawImage(bake(img, L.tint), x0, y0, w, h); }
    if (this.hit > 0.01) { ctx.globalAlpha = base * clamp(this.hit) * 0.85; ctx.drawImage(bake(img, this.hitRgb), x0, y0, w, h); }
    const at = (u, v) => [x0 + u / img.naturalWidth * w, y0 + v / img.naturalHeight * h];
    ctx.globalCompositeOperation = 'lighter';
    if (L.eyeA > 0.02) {
      for (const [u, v] of ART.eyes) {
        const [ex, ey] = at(u, v), r = w * (0.045 + 0.04 * L.eyeA);
        ctx.globalAlpha = base * clamp(L.eyeA);
        ctx.drawImage(glowSprite(L.eye, 0.22), ex - r, ey - r, r * 2, r * 2);
      }
    }
    const [hx, hy] = at(...ART.horn);
    if (L.horn > 0.01) {
      const r = w * (0.06 + 0.16 * L.horn);
      ctx.globalAlpha = base * clamp(0.35 + 0.65 * L.horn);
      ctx.drawImage(glowSprite(L.rim === COLORS.crimson ? COLORS.crimson : '255,170,110', 0.2), hx - r, hy - r, r * 2, r * 2);
    }
    if (this.ting > 0.01) {
      ctx.globalAlpha = base * clamp(this.ting);
      starLines(ctx, hx, hy, w * 0.14 * this.ting, w * 0.012, 'rgba(255,240,210,.95)');
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = base;
  }

  /** Detrás del jefe: estela de siluetas y líneas de velocidad al embestir. */
  drawBehind(ctx, clock) {
    const b = this.boss, p = this.pos, img = this.img;
    if (!b || !p || !img?.naturalWidth || !this.motion || b.phase !== 'charge') return;
    const L = this.view?.layout;
    if (!L) return;
    const w = p.drawSize * 1.12, h = w * img.naturalHeight / img.naturalWidth;
    const ghost = bake(img, b.enraged ? COLORS.crimson : COLORS.violet);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 4; i >= 1; i--) {
      const g = bossScreenPosition({ ...b, phaseTime: Math.max(0, b.phaseTime - i * 0.045) }, L, clock);
      ctx.save();
      ctx.globalAlpha = 0.3 * (5 - i) / 4;
      ctx.translate(g.x, g.y); ctx.rotate(g.rotation); ctx.scale(g.mirror, 1);
      ctx.drawImage(ghost, -w / 2, -h * 0.54, w, h);
      ctx.restore();
    }
    // Líneas de velocidad por detrás.
    const q = p.phaseProgress, back = -p.side;
    ctx.strokeStyle = 'rgba(255,225,240,.55)'; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const y = p.y + (i / 6 - 0.5) * p.drawSize * 0.7, len = p.drawSize * (0.35 + 0.35 * ((i * 37) % 5) / 5) * (0.5 + q);
      const x = p.x + back * p.drawSize * (0.35 + ((i * 53) % 7) / 30);
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(i * 2.1 + clock * 30) ** 2;
      ctx.lineWidth = 1.2 + (i % 3) * 0.6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + back * len, y); ctx.stroke();
    }
    ctx.restore();
  }

  /** Delante de todo: partículas y estrellas del mareo. */
  drawFront(ctx, clock) {
    this.drawParts(ctx);
    const f = this.burst;
    if (f) {
      // Destello de impacto: estrella de luz que se abre y se apaga muy rápido.
      const q = 1 - f.life / f.total, a = 1 - q, s = f.size * (0.6 + 0.6 * q);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      ctx.drawImage(glowSprite(f.rgb, 0.3), f.x - s * 0.7, f.y - s * 0.7, s * 1.4, s * 1.4);
      starLines(ctx, f.x, f.y, s * 0.75, s * 0.05, 'rgba(255,250,230,.95)');
      ctx.globalAlpha = a * 0.6;
      ctx.translate(f.x, f.y); ctx.rotate(0.6);
      starLines(ctx, 0, 0, s * 0.42, s * 0.035, 'rgba(255,240,200,.9)');
      ctx.restore();
    }
    const b = this.boss, p = this.pos, L = this.lookState;
    if (!b || !p || !L || !L.stun || b.phase !== 'vulnerable') return;
    const c = this.art(p, ...ART.crown, L), R = p.drawSize * 0.28, n = 4;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const a = clock * (this.motion ? 4.2 : 0) + i * TAU / n;
      const x = c.x + Math.cos(a) * R, y = c.y - p.drawSize * 0.06 + Math.sin(a) * R * 0.3;
      const front = Math.sin(a) > 0, s = p.drawSize * (front ? 0.068 : 0.05);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = front ? 0.9 : 0.55;
      ctx.drawImage(glowSprite('255,230,120', 0.25), x - s * 2.4, y - s * 2.4, s * 4.8, s * 4.8);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = front ? '#fff0a0' : '#e8c766';
      star(ctx, x, y, s, s * 0.45, a * 0.8);
    }
    ctx.restore();
  }

  /** Destello propio del duelo (la viñeta va en CSS: data-boss-grade). */
  drawGrade(ctx, width, height) {
    if (this.flash <= 0.005) return;
    ctx.save();
    ctx.globalAlpha = this.motion ? this.flash : Math.min(0.12, this.flash * 0.3);
    ctx.fillStyle = 'rgb(' + this.flashRgb + ')'; ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

function star(ctx, x, y, outer, inner, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer, a = rot + i * Math.PI / 5 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
}
