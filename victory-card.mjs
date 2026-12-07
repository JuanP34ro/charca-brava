/**
 * Escena de la tarjeta de victoria tras el Eclipse: Solar y Lunar en su pose de victoria, el sol
 * con rayos que giran detrás, la corona entre las dos y confeti dorado. Se dibuja en un canvas
 * pequeño de la tarjeta de resultado. Sin estado: todo depende de `t` (segundos desde que aparece).
 * Con `moving=false` («Reducir movimiento») queda quieta: sin giro, sin saltos ni confeti cayendo.
 */
import { POSE_RIG } from './duel-rig.mjs?v=duelo-11';
import { glowSprite } from './fx.mjs?v=blade-1';

export const VICTORY_FRAME = 5;
const TAU = Math.PI * 2;
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const ease = n => { const p = clamp(n); return p * p * (3 - 2 * p); };
const back = n => { const p = clamp(n), c = 1.7; return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2; };
const hash = k => { const n = Math.sin(k * 12.9898) * 43758.5453; return n - Math.floor(n); };
const usable = img => img?.naturalWidth > 0;
const CONFETTI = Array.from({ length: 30 }, (_, i) => ({
  x: hash(i + .1), y: hash(i + .7), speed: .35 + .45 * hash(i + 2.3), sway: hash(i + 4.1) * TAU,
  spin: 2 + 5 * hash(i + 5.9), size: .7 + .6 * hash(i + 7.7),
  color: ['#ffd76b', '#fff1b8', '#f6b84b', '#ffe9a0', '#d7f58a'][i % 5]
}));

/** Posición de cada heroína (pies) y de la corona, en píxeles CSS del canvas. */
export function victoryCardLayout(w, h) {
  const ground = h * .93, spread = Math.min(w * .2, h * .52);
  return {
    ground, sun: { x: w / 2, y: h * .4, r: Math.min(w, h) * .3 },
    heroes: [{ idx: 0, x: w / 2 - spread, mirror: 1 }, { idx: 1, x: w / 2 + spread, mirror: -1 }],
    crown: { x: w / 2, y: ground - h * .13, w: h * .3 },
    // Altura de la casilla dibujada: la rana con la espada en alto ocupa casi todo el alto.
    cellH: h * .95
  };
}

export function drawVictoryCard(ctx, w, h, t, sprites, moving = true) {
  ctx.clearRect(0, 0, w, h);
  const L = victoryCardLayout(w, h), clock = moving ? t : 2;
  const appear = moving ? ease(t / .5) : 1;
  // El sol: resplandor y rayos que giran despacio.
  const { x: sx, y: sy, r } = L.sun;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = .55 * appear;
  ctx.drawImage(glowSprite('255,206,104', .18), sx - r * 2.2, sy - r * 2.2, r * 4.4, r * 4.4);
  ctx.translate(sx, sy); ctx.rotate(clock * .22);
  const grad = ctx.createRadialGradient(0, 0, r * .3, 0, 0, r * 3);
  grad.addColorStop(0, 'rgba(255,236,170,.55)'); grad.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = grad; ctx.globalAlpha = appear;
  ctx.beginPath();
  for (let i = 0; i < 14; i++) {
    const a = i * TAU / 14, wdt = .085;
    ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - wdt) * r * 3, Math.sin(a - wdt) * r * 3);
    ctx.lineTo(Math.cos(a + wdt) * r * 3, Math.sin(a + wdt) * r * 3); ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
  // Brillo en el suelo, bajo las dos.
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35 * appear;
  ctx.drawImage(glowSprite('255,220,140', .3), w / 2 - w * .45, L.ground - h * .07, w * .9, h * .14);
  ctx.restore();
  // Solar y Lunar: entran con un saltito y luego celebran a destiempo.
  for (const hero of L.heroes) {
    const img = hero.idx ? sprites?.lunarSet : sprites?.solarSet;
    const rig = POSE_RIG[hero.idx]?.[VICTORY_FRAME];
    if (!usable(img) || !rig) continue;
    const delay = hero.idx * .12, pop = moving ? back((t - delay) / .45) : 1;
    const beat = moving ? Math.max(0, Math.sin((t - .6 - hero.idx * .35) * 4.2)) : 0;
    const hop = (t > .6 ? beat ** 3 : 0) * h * .045;
    const cells = POSE_RIG[hero.idx].length, cw = img.naturalWidth / cells, ch = img.naturalHeight;
    const dh = L.cellH * (rig.scale || 1), dw = dh / rig.aspect;
    ctx.save();
    ctx.globalAlpha = clamp(pop * 1.4);
    ctx.translate(hero.x, L.ground - hop); ctx.scale(hero.mirror * Math.max(.01, pop), Math.max(.01, pop));
    ctx.drawImage(img, VICTORY_FRAME * cw, 0, cw, ch, -rig.foot[0] * dw, -rig.foot[1] * dh, dw, dh);
    ctx.restore();
  }
  // La corona entre las dos, flotando con un destello.
  if (usable(sprites?.crown)) {
    const c = L.crown, cw = c.w, chh = cw * sprites.crown.naturalHeight / sprites.crown.naturalWidth;
    const bob = moving ? Math.sin(t * 2.4) * h * .02 : 0, show = moving ? back((t - .3) / .5) : 1;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .7 * clamp(show);
    ctx.drawImage(glowSprite('255,214,120', .25), c.x - cw, c.y + bob - cw, cw * 2, cw * 2);
    ctx.restore();
    ctx.save(); ctx.globalAlpha = clamp(show * 1.4);
    ctx.translate(c.x, c.y + bob); ctx.scale(Math.max(.01, show), Math.max(.01, show));
    ctx.drawImage(sprites.crown, -cw / 2, -chh / 2, cw, chh);
    ctx.restore();
  }
  // Confeti dorado.
  ctx.save();
  for (const [i, p] of CONFETTI.entries()) {
    if (!moving && i % 3) continue;
    const fall = moving ? (p.y + t * p.speed) % 1.15 - .08 : p.y;
    const x = p.x * w + (moving ? Math.sin(t * 1.8 + p.sway) * w * .03 : 0), y = fall * h;
    const s = h * .028 * p.size, turn = moving ? t * p.spin + p.sway : p.sway;
    ctx.globalAlpha = clamp((moving ? ease(t / .4) : 1) * (1 - clamp((fall - .85) / .2)));
    ctx.fillStyle = p.color;
    ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(1, Math.abs(Math.cos(turn * .7)) * .8 + .2);
    ctx.fillRect(-s / 2, -s / 4, s, s / 2);
    ctx.restore();
  }
  ctx.restore();
}
