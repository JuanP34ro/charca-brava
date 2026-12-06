/**
 * Combat art for Charca Brava. All functions are stateless: the caller owns
 * the clock, pauses, model and image loading. Atlas cells face LEFT and occupy
 * a 2 × 2 grid: mosquito, beetle, wasp, Don Zumbón.
 */
const TAU = Math.PI * 2;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const number = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = n => { const t = clamp(n, 0, 1); return t * t * (3 - 2 * t); };

const TYPE_INDEX = Object.freeze({ mosquito: 0, beetle: 1, wasp: 2, boss: 3 });
// Normalized cell crops. A small clear border keeps antialiased limbs intact.
const CELL_CROPS = Object.freeze([
  [0.057, 0.090, 0.856, 0.817], [0.069, 0.230, 0.854, 0.660],
  [0.077, 0.101, 0.848, 0.795], [0.125, 0.157, 0.758, 0.651]
]);

function dimensions(layout = {}) {
  const width = Math.max(1, number(layout.width, number(layout.x, 195) * 2));
  const height = Math.max(1, number(layout.height, number(layout.bottom, 650) + 150));
  const size = Math.max(1, number(layout.size, 250));
  return {
    width, height, size, x: number(layout.x, width / 2),
    y: number(layout.y, height * 0.5), top: number(layout.top, 98),
    bottom: number(layout.bottom, height - 150),
    arena: Math.max(1, number(layout.arena, height - 248))
  };
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}

function atlasCell(ctx, atlas, type, drawSize) {
  const width = atlas?.naturalWidth || atlas?.width;
  const height = atlas?.naturalHeight || atlas?.height;
  if (!width || !height || atlas.complete === false) return false;
  const index = TYPE_INDEX[type] ?? 0;
  const cellW = width / 2, cellH = height / 2;
  const [u, v, w, h] = CELL_CROPS[index];
  const sw = cellW * w, sh = cellH * h;
  const scale = drawSize / Math.max(sw, sh);
  ctx.drawImage(atlas, (index % 2 + u) * cellW, (Math.floor(index / 2) + v) * cellH,
    sw, sh, -sw * scale / 2, -sh * scale / 2, sw * scale, sh * scale);
  return true;
}

/** Mapping shared by live enemies, hit particles and point popups. */
export function enemyScreenPosition(enemy = {}, layout = {}, clock = 0) {
  const world = dimensions(layout);
  const side = enemy.side === 'right' ? 1 : -1;
  const type = enemy.type || 'mosquito';
  const drawSize = clamp(world.width * 0.15, 50, 78) * (type === 'beetle' ? 1.05 : type === 'wasp' ? 0.96 : 1);
  const edge = side < 0 ? -drawSize * 0.62 : world.width + drawSize * 0.62;
  const target = world.x + side * world.size * 0.25;
  const t = clamp(number(enemy.progress), 0, 1);
  const phase = number(enemy.phase);
  const bob = Math.sin(number(clock) * (type === 'wasp' ? 10 : 6) + phase);
  return {
    x: lerp(edge, target, t),
    y: world.y + number(enemy.lane) * Math.min(24, world.arena * 0.05)
      + bob * (type === 'beetle' ? 2.4 : type === 'wasp' ? 8 : 6),
    size: drawSize * 0.42, drawSize,
    rotation: bob * (type === 'beetle' ? 0.025 : 0.055),
    mirror: side < 0 ? -1 : 1,
    groundY: world.y + drawSize * 0.35
  };
}

function fallbackBug(ctx, type, size, clock, hp = 1) {
  const unit = size / (type === 'boss' ? 88 : 62);
  ctx.save(); ctx.scale(unit, unit);
  if (type !== 'beetle' && type !== 'boss') {
    const flap = Math.sin(clock * 42);
    ctx.save(); ctx.rotate(flap * 0.15);
    ellipse(ctx, 7, -13, 19, 7, 'rgba(207,252,242,.70)'); ctx.restore();
    ellipse(ctx, 9, 8, 17, 5, 'rgba(207,252,242,.38)');
  }
  const armored = type === 'beetle' || type === 'boss';
  const gradient = ctx.createLinearGradient(-24, -25, 23, 19);
  gradient.addColorStop(0, type === 'wasp' ? '#ffd16e' : armored ? '#b299ff' : '#f498af');
  gradient.addColorStop(1, type === 'wasp' ? '#a85628' : armored ? '#423776' : '#764966');
  ellipse(ctx, 5, 0, type === 'boss' ? 34 : 24, type === 'boss' ? 28 : 18, gradient);
  if (type === 'wasp') {
    ctx.strokeStyle = '#43312f'; ctx.lineWidth = 6;
    for (const x of [3, 14]) { ctx.beginPath(); ctx.moveTo(x, -14); ctx.lineTo(x + 2, 14); ctx.stroke(); }
  }
  if (armored) {
    ctx.strokeStyle = '#afa4e3'; ctx.lineWidth = 2.3; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(-6 + i * 12, 12); ctx.lineTo(-12 + i * 12, 25 + Math.sin(clock * 13 + i) * 3); ctx.stroke();
    }
  }
  ellipse(ctx, -20, 2, 13, 13, armored ? '#6d5994' : '#bf788a');
  ellipse(ctx, -25, -2, 6, 6.7, '#fff0bd');
  ellipse(ctx, -27, -2, 2.7, 4, '#192630');
  if (type === 'mosquito') { ctx.strokeStyle = '#f2d5a5'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-31, 5); ctx.lineTo(-45, 6); ctx.stroke(); }
  if (type === 'boss') {
    ctx.fillStyle = '#f4c767'; ctx.beginPath(); ctx.moveTo(-21, -22); ctx.quadraticCurveTo(-40, -48, -22, -52); ctx.lineTo(-10, -20); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(-3, -40); ctx.lineTo(7, -35); ctx.lineTo(16, -43); ctx.lineTo(22, -26); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function warningBadge(ctx, x, y, clock) {
  ctx.save();
  const pulse = 1 + Math.sin(clock * 18) * 0.07;
  ctx.translate(x, y); ctx.scale(pulse, pulse);
  ellipse(ctx, 0, 0, 15, 15, '#9d4c35');
  ctx.strokeStyle = '#ffcd80'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff3cb'; ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', 0, 1);
  ctx.restore();
}

/** Draw a glossy creature, keeping hit effects and health pips readable. */
export function drawCombatEnemy(ctx, enemy = {}, layout = {}, options = {}) {
  const clock = number(options.clock), reach = number(options.reach, 0.58);
  const world = dimensions(layout), p = enemyScreenPosition(enemy, world, clock);
  const progress = number(enemy.progress);
  const ready = progress >= reach;
  const perfect = progress >= 0.82 && progress <= 0.96;
  const flash = clamp(number(enemy.hitFlash) / 0.15, 0, 1);

  if (number(enemy.warning) > 0) {
    warningBadge(ctx, enemy.side === 'left' ? 22 : world.width - 22, p.y, clock);
  }
  ctx.save();
  ellipse(ctx, p.x, p.groundY, p.drawSize * 0.27, p.drawSize * 0.07, 'rgba(0,18,26,.17)');
  if (ready) {
    ctx.strokeStyle = perfect ? 'rgba(196,255,170,.95)' : 'rgba(255,214,119,.75)';
    ctx.lineWidth = perfect ? 2.7 : 1.4;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + p.drawSize * 0.12, p.drawSize * 0.48,
      p.drawSize * 0.34, 0, 0, TAU); ctx.stroke();
    if (perfect) {
      ctx.globalAlpha = 0.55 + Math.sin(clock * 19) * 0.2;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.drawSize * 0.55, -0.75, 0.65); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  ctx.translate(p.x, p.y); ctx.rotate(p.rotation);
  ctx.scale(p.mirror * (1 + flash * 0.10), 1 - flash * 0.10);
  if (enemy.type === 'wasp') {
    const trail = ctx.createLinearGradient(0, 0, p.drawSize, 0);
    trail.addColorStop(0, 'rgba(255,199,92,.22)'); trail.addColorStop(1, 'rgba(255,199,92,0)');
    ctx.fillStyle = trail; ctx.fillRect(0, -p.drawSize * 0.11, p.drawSize, p.drawSize * 0.22);
  }
  if (flash > 0) { ctx.shadowColor = '#fff0ba'; ctx.shadowBlur = flash * 13; }
  if (!atlasCell(ctx, options.atlas, enemy.type, p.drawSize)) fallbackBug(ctx, enemy.type, p.drawSize, clock, enemy.hp);
  ctx.restore();

  if (number(enemy.maxHp, 1) > 1) {
    const max = Math.min(4, Math.max(1, enemy.maxHp));
    ctx.save();
    for (let i = 0; i < max; i++) {
      ellipse(ctx, p.x + (i - (max - 1) / 2) * 9, p.y - p.drawSize * 0.42,
        3, 3, i < enemy.hp ? '#f5d276' : 'rgba(244,235,194,.22)');
    }
    ctx.restore();
  }
  return p;
}

/** Boss remains on its own flank, above the frog team and inside the viewport. */
export function bossScreenPosition(boss = {}, layout = {}, clock = 0) {
  const world = dimensions(layout), side = boss.side === 'right' ? 1 : -1;
  const drawSize = clamp(Math.min(world.width * 0.315, world.size * 0.59), 84, 166);
  const stageX = side < 0 ? drawSize * 0.5 + 13 : world.width - drawSize * 0.5 - 13;
  const strikeX = clamp(world.x + side * world.size * 0.425, drawSize * 0.5 + 9, world.width - drawSize * 0.5 - 9);
  const clearTop = number(layout.bossTop, world.top + 50);
  const highY = Math.max(clearTop + drawSize * 0.46, world.y - world.size * 0.53);
  const lowY = Math.max(highY, world.y - drawSize * 0.29);
  const phase = boss.phase || 'telegraph';
  const phaseProgress = clamp(number(boss.phaseTime) / Math.max(0.001, number(boss.phaseDuration, 1)), 0, 1);
  let approach = 0;
  if (phase === 'charge') approach = smooth(phaseProgress);
  else if (phase === 'vulnerable') approach = 1;
  else if (phase === 'recover') approach = 1 - smooth(phaseProgress);
  const tremble = phase === 'telegraph' ? Math.sin(number(clock) * 42) * phaseProgress * 2 : 0;
  const bob = phase === 'vulnerable' ? Math.sin(number(clock) * 7) * 2 : Math.sin(number(clock) * 3.5) * 4;
  return {
    x: lerp(stageX, strikeX, approach) + tremble,
    y: lerp(highY, lowY, approach) + bob,
    size: drawSize * 0.5, drawSize, stageX, highY, strikeX, lowY,
    mirror: side < 0 ? -1 : 1, side, phase, phaseProgress, approach,
    rotation: side * (phase === 'charge' ? -0.12 : phase === 'recover' ? 0.08 : 0.015 * Math.sin(number(clock) * 4))
  };
}

function bossPath(ctx, p, color, clock) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.setLineDash([6, 7]); ctx.lineDashOffset = -clock * 24;
  ctx.beginPath(); ctx.moveTo(p.stageX, p.highY);
  ctx.quadraticCurveTo(p.strikeX + p.side * 10, p.highY + (p.lowY - p.highY) * 0.45, p.strikeX, p.lowY);
  ctx.stroke(); ctx.setLineDash([]);
  ctx.globalAlpha = 0.42 + Math.sin(clock * 12) * 0.15;
  ctx.beginPath(); ctx.ellipse(p.strikeX, p.lowY + p.drawSize * 0.31,
    p.drawSize * 0.42, p.drawSize * 0.12, 0, 0, TAU); ctx.stroke();
  ctx.restore();
}

/** The phase cue is visual; accessible phase instructions live in the DOM HUD. */
export function drawBoss(ctx, boss, layout = {}, options = {}) {
  if (!boss || number(boss.hp) <= 0) return null;
  const clock = number(options.clock), p = bossScreenPosition(boss, layout, clock);
  const vulnerable = p.phase === 'vulnerable';
  const blocked = Boolean(boss.blocked);
  const color = blocked ? '#8df8dc' : vulnerable ? '#ffe18c' : '#ff987d';
  if (p.phase === 'telegraph' || p.phase === 'charge') {
    bossPath(ctx, p, blocked ? 'rgba(141,248,220,.6)' : 'rgba(255,141,111,.65)', clock);
  }

  ctx.save();
  const halo = ctx.createRadialGradient(p.x, p.y, p.drawSize * 0.19, p.x, p.y, p.drawSize * 0.65);
  halo.addColorStop(0, blocked ? 'rgba(104,255,209,.30)' : vulnerable ? 'rgba(255,205,94,.32)' : 'rgba(141,89,221,.23)');
  halo.addColorStop(1, 'rgba(91,40,164,0)');
  ctx.fillStyle = halo; ctx.fillRect(p.x - p.drawSize * 0.7, p.y - p.drawSize * 0.7, p.drawSize * 1.4, p.drawSize * 1.4);
  ellipse(ctx, p.x, p.lowY + p.drawSize * 0.42, p.drawSize * 0.40, p.drawSize * 0.09, 'rgba(1,11,30,.25)');
  if (vulnerable || blocked) {
    ctx.strokeStyle = color; ctx.lineWidth = blocked ? 2.2 : 3;
    ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.drawSize * 0.50,
      -Math.PI / 2, -Math.PI / 2 + TAU * (1 - p.phaseProgress)); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const flash = clamp(number(boss.hitFlash) / 0.18, 0, 1);
  ctx.translate(p.x, p.y); ctx.rotate(p.rotation);
  const breathe = 1 + Math.sin(clock * 4.5) * 0.015;
  ctx.scale(p.mirror * breathe * (1 + flash * 0.07), breathe * (1 - flash * 0.08));
  if (flash) { ctx.shadowColor = '#fff3b7'; ctx.shadowBlur = 18 * flash; }
  if (!atlasCell(ctx, options.atlas, 'boss', p.drawSize)) fallbackBug(ctx, 'boss', p.drawSize, clock);
  ctx.restore();

  if (vulnerable) {
    ctx.save();
    const required = Math.min(4, Math.max(1, number(boss.requiredHits, 2)));
    for (let i = 0; i < required; i++) {
      const x = p.x + (i - (required - 1) / 2) * 18;
      const filled = blocked || i < number(boss.phaseHits);
      ellipse(ctx, x, p.y + p.drawSize * 0.45, 5, 5, filled ? '#a2ffde' : '#18332f');
      ctx.strokeStyle = filled ? '#d5ffee' : '#ffe09c'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.restore();
  } else if (p.phase === 'telegraph' && !blocked) {
    warningBadge(ctx, p.x - p.side * p.drawSize * 0.24, p.y - p.drawSize * 0.47, clock);
  }
  return p;
}

/** Under-character water, range, charge and shield cues. */
export function drawArenaAccents(ctx, layout = {}, options = {}) {
  const world = dimensions(layout), clock = number(options.clock);
  const floor = world.y + world.size * 0.26;
  const active = options.phase !== 'menu';
  ctx.save();
  if (options.phase === 'boss') {
    const side = options.boss?.side === 'right' ? world.width : 0;
    const tint = ctx.createRadialGradient(side, world.y * 0.6, 0, side, world.y * 0.6, world.width * 0.8);
    tint.addColorStop(0, 'rgba(126,65,161,.16)'); tint.addColorStop(1, 'rgba(47,29,97,0)');
    ctx.fillStyle = tint; ctx.fillRect(0, 0, world.width, world.height);
  }
  // Fine, shifting reflections instead of a solid new platform over the pond art.
  ctx.strokeStyle = 'rgba(137,243,210,.16)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(world.x, floor + 10 + i * 3,
      world.size * (0.36 + i * 0.018) + Math.sin(clock * 1.4 + i) * 2,
      world.size * (0.052 + i * 0.008), 0, 0.12, Math.PI - 0.12); ctx.stroke();
  }

  if (active) {
    for (const side of ['left', 'right']) {
      const p = enemyScreenPosition({ side, progress: number(options.reach, 0.58) }, world, 0);
      const radius = clamp(world.size * 0.085, 15, 25);
      ctx.strokeStyle = 'rgba(218,245,170,.22)'; ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.ellipse(p.x, world.y, radius * 0.50, radius, 0, -Math.PI * 0.7, Math.PI * 0.7); ctx.stroke();
      ctx.setLineDash([]);
      ellipse(ctx, p.x, world.y + radius + 8, 2.4, 2.4, 'rgba(222,255,172,.38)');
    }
  }

  const shield = Math.max(0, number(options.shield));
  if (shield > 0) {
    const radiusX = world.size * 0.39, radiusY = world.size * 0.32;
    const y = world.y + world.size * 0.03;
    const bubble = ctx.createRadialGradient(world.x, y, radiusY * 0.7, world.x, y, radiusY);
    bubble.addColorStop(0, 'rgba(112,245,225,0)'); bubble.addColorStop(1, 'rgba(112,245,225,.09)');
    ellipse(ctx, world.x, y, radiusX, radiusY, bubble);
    ctx.strokeStyle = 'rgba(141,248,225,.50)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(218,255,242,.7)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(world.x, y, radiusX - 4, radiusY - 4, 0, -2.6, -2.15); ctx.stroke();
    for (let i = 0; i < Math.min(3, shield); i++) {
      const angle = clock * 0.6 + i * TAU / Math.min(3, shield);
      ellipse(ctx, world.x + Math.cos(angle) * radiusX, y + Math.sin(angle) * radiusY, 3.5, 3.5, '#b7ffe6');
    }
  }

  const charged = number(options.energy) >= 100;
  const frenzy = number(options.combo) >= 10;
  if (charged || frenzy) {
    const alpha = charged ? 0.30 : 0.16;
    ctx.strokeStyle = `rgba(218,255,117,${alpha})`; ctx.lineWidth = charged ? 3 : 1.5;
    const radius = world.size * (0.40 + Math.sin(clock * 3) * 0.012);
    ctx.beginPath(); ctx.ellipse(world.x, floor, radius, radius * 0.23, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + clock * 0.5;
      const x = world.x + Math.cos(a) * radius, y = floor + Math.sin(a) * radius * 0.23;
      ctx.fillStyle = '#eaff9b'; ctx.globalAlpha = charged ? 0.9 : 0.55;
      ctx.fillRect(x - 1.5, y - 3, 3, 6);
    }
  }
  ctx.restore();
}
