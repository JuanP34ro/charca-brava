/**
 * Combat art for Charca Brava. All functions are stateless: the caller owns
 * the clock, pauses, model and image loading. Atlas cells face LEFT and occupy
 * a 2 × 2 grid: mosquito, beetle, wasp, Don Zumbón.
 */
import { drawTinted, drawGlow } from './fx.mjs?v=blade-1';
import { projectCreature } from './pond-depth.mjs';

const TAU = Math.PI * 2;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const number = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = n => { const t = clamp(n, 0, 1); return t * t * (3 - 2 * t); };
const fract = n => n - Math.floor(n);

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

/** `tint` = { rgb, amount } tiñe el dibujo (destello blanco al recibir un golpe). */
function atlasCell(ctx, atlas, type, drawSize, tint) {
  const width = atlas?.naturalWidth || atlas?.width;
  const height = atlas?.naturalHeight || atlas?.height;
  if (!width || !height || atlas.complete === false) return false;
  const index = TYPE_INDEX[type] ?? 0;
  const cellW = width / 2, cellH = height / 2;
  const [u, v, w, h] = CELL_CROPS[index];
  const sw = cellW * w, sh = cellH * h;
  const scale = drawSize / Math.max(sw, sh);
  const sx = (index % 2 + u) * cellW, sy = (Math.floor(index / 2) + v) * cellH;
  if (tint && tint.amount > 0.01) {
    drawTinted(ctx, atlas, sx, sy, sw, sh, -sw * scale / 2, -sh * scale / 2, sw * scale, sh * scale, tint.rgb, tint.amount);
  } else {
    ctx.drawImage(atlas, sx, sy, sw, sh, -sw * scale / 2, -sh * scale / 2, sw * scale, sh * scale);
  }
  return true;
}

/** Reflejo invertido y tembloroso sobre el agua, bajo la sombra del bicho. */
function reflection(ctx, atlas, type, p, drawSize, waterY, clock, alpha) {
  if (!(alpha > 0.01) || !atlas) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const mirrorY = waterY + (waterY - p.y) * 0.85;
  ctx.translate(p.x + Math.sin(clock * 5 + p.x * 0.05) * 1.5, mirrorY);
  ctx.scale(p.mirror * (1 + Math.sin(clock * 6 + p.y) * 0.03), -0.62);
  atlasCell(ctx, atlas, type, drawSize);
  ctx.restore();
}

/** Diana de «a tiro» y «perfecto»: segmentos que giran y se cierran. */
function targetRing(ctx, x, y, size, perfect, clock) {
  ctx.save();
  const rx = size * 0.5, ry = size * 0.36;
  if (perfect) {
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, '110,255,225', x, y, size * 0.62, 0.32 + Math.sin(clock * 19) * 0.1);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = perfect ? 0.95 : 0.7;
  ctx.strokeStyle = perfect ? '#b8fff0' : '#ffd677';
  ctx.lineWidth = perfect ? 2.6 : 1.6; ctx.lineCap = 'round';
  const segments = 4, gap = perfect ? 0.32 : 0.55, spin = clock * (perfect ? 2.6 : 1.1);
  for (let i = 0; i < segments; i++) {
    const a = spin + i * TAU / segments;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, a, a + TAU / segments - gap); ctx.stroke();
  }
  ctx.restore();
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
  const sword = layout.waveBlade?.[side < 0 ? 'left' : 'right'];
  let x = lerp(edge, target, t);
  let strokeY = world.y;
  if (sword) {
    // Match the visual distance at the model's normalized range on wide or narrow screens.
    const gate = clamp(number(layout.bladeReach,.58),.25,.78);
    const margin=layout.pondStage ? drawSize*.46+3 : 0;
    const rawEntry=sword.tip.x+side*drawSize*.28;
    const entry=layout.pondStage ? clamp(rawEntry,margin,world.width-margin) : rawEntry;
    const near = lerp(sword.tip.x,sword.hilt.x,.72);
    x = t <= gate ? lerp(edge,entry,t/gate)
      : t <= .95 ? lerp(entry,near,(t-gate)/(.95-gate))
      : lerp(near,target,(t-.95)/.05);
    const facingHeight = lerp(sword.tip.y,sword.hilt.y,.52);
    strokeY = lerp(world.y,facingHeight,smooth((t-.18)/.47));
  }
  const bob = Math.sin(number(clock) * (type === 'wasp' ? 10 : 6) + phase);
  return projectCreature({
    x,
    y: strokeY + number(enemy.lane) * Math.min(sword ? 15 : 24, world.arena * 0.05)
      + bob * (type === 'beetle' ? 2.4 : type === 'wasp' ? 8 : 6),
    size: drawSize * 0.42, drawSize,
    rotation: bob * (type === 'beetle' ? 0.025 : 0.055),
    mirror: side < 0 ? -1 : 1,
    groundY: world.y + drawSize * 0.35
  }, enemy, layout.pondStage, clock);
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

/** Readable ground contacts and reflections go UNDER all sprites. */
export function drawCreatureSurface(ctx,enemy,p,options={}) {
  const appear=smooth(number(enemy.progress)/.07), altitude=number(p.altitude), d=p.drawSize;
  const x=p.x,y=p.groundY, floating=number(p.floatLeaf);
  if (appear<=0) return;
  ctx.save();
  const clock=number(options.clock), rise=clamp(altitude/(d*.75),0,1);
  ctx.globalAlpha=appear;
  if (!p.onPad && options.reflect!==false) {
    reflection(ctx,options.atlas,enemy.type,p,d,y+2,clock,.15*appear*(1-rise*.55));
  }
  ctx.globalAlpha=appear;
  if (floating>.01) {
    const sign=enemy.side==='left'?1:-1, leafR=d*.47*floating;
    const wake=leafR*(1.17+.08*Math.sin(clock*5));
    ctx.strokeStyle=`rgba(129,215,205,${.28*floating})`;ctx.lineWidth=1.05;
    ctx.beginPath();ctx.ellipse(x-sign*leafR*.43,y+3,wake,Math.max(.5,wake*.3),0,0,TAU);ctx.stroke();
    ellipse(ctx,x,y+2,leafR,Math.max(.5,leafR*.30),'rgba(1,12,16,.55)');
    const l=ctx.createLinearGradient(x-leafR,y-8,x+leafR,y+7);
    l.addColorStop(0,'#487553');l.addColorStop(.58,'#37664f');l.addColorStop(1,'#224f46');
    ellipse(ctx,x,y,leafR,Math.max(.5,leafR*.26),l);
    ctx.strokeStyle='rgba(155,205,133,.38)';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(x-leafR*.6,y+2);ctx.quadraticCurveTo(x,y-1,x+leafR*.82,y-2);ctx.stroke();
  }
  const alpha=(p.onPad ? .3 : .23)*(1-rise*.62);
  ctx.globalAlpha=appear;
  ellipse(ctx,x,y,d*(.25+rise*.12),d*(.049+rise*.04),`rgba(1,16,19,${alpha})`);
  if(altitude===0)ellipse(ctx,x,y,d*.20,d*.030,'rgba(0,12,11,.25)');
  ctx.restore();
}

/** Draw a glossy creature, keeping hit effects and health pips readable. */
export function drawCombatEnemy(ctx, enemy = {}, layout = {}, options = {}) {
  const clock = number(options.clock), reach = number(options.reach, 0.58);
  const world = dimensions(layout), p = options.position || enemyScreenPosition(enemy, layout.pondStage ? layout : world, clock);
  const progress = number(enemy.progress);
  const ready = progress >= reach;
  const perfect = progress >= 0.82 && progress <= 0.96;
  const flash = clamp(number(enemy.hitFlash) / 0.15, 0, 1);

  if (number(enemy.warning) > 0) {
    warningBadge(ctx, enemy.side === 'left' ? 22 : world.width - 22, p.y, clock);
  }
  // Aparecen suavemente desde el borde en lugar de surgir de golpe.
  const appear = smooth(progress / 0.07);
  ctx.save();
  ctx.globalAlpha = appear;
  if (options.floor !== false) {
    if (layout.pondStage) drawCreatureSurface(ctx,enemy,p,options);
    else {
      ellipse(ctx,p.x,p.groundY,p.drawSize*.27,p.drawSize*.07,'rgba(0,18,26,.2)');
      if (options.reflect!==false)reflection(ctx,options.atlas,enemy.type,p,p.drawSize,p.groundY+p.drawSize*.08,clock,
        .2*appear*(1-smooth((progress-.3)/.3)));
    }
  }
  if (ready) targetRing(ctx, p.x, p.y + p.drawSize * 0.08, p.drawSize, perfect, clock);
  ctx.globalAlpha = appear;
  ctx.translate(p.x, p.y); ctx.rotate(p.rotation);
  // Zumbido: un temblor mínimo de las alas en los voladores.
  const buzz = enemy.type === 'beetle' ? 0 : Math.sin(clock * 46 + number(enemy.phase)) * 0.018;
  ctx.scale(p.mirror * (1 + flash * 0.12), (1 - flash * 0.12) * (1 + buzz));
  if (enemy.type === 'wasp') {
    // Líneas de velocidad detrás de la avispa.
    ctx.strokeStyle = 'rgba(255,214,120,.38)'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const y = (i - 1) * p.drawSize * 0.13, off = fract(clock * 3 + i * 0.37) * p.drawSize * 0.3;
      ctx.lineWidth = 2 - i * 0.4;
      ctx.beginPath(); ctx.moveTo(p.drawSize * 0.38 + off, y); ctx.lineTo(p.drawSize * (0.75 + i * 0.08) + off, y); ctx.stroke();
    }
  }
  if (!atlasCell(ctx, options.atlas, enemy.type, p.drawSize, flash > 0 ? { rgb: '255,250,225', amount: flash * 0.85 } : null)) {
    fallbackBug(ctx, enemy.type, p.drawSize, clock, enemy.hp);
  }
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
  boss=boss||{};
  const world = dimensions(layout), side = boss.side === 'right' ? 1 : -1;
  const drawSize = clamp(Math.min(world.width * 0.315, world.size * 0.59), 84, 166);
  // El dibujo real ocupa 1,12 × drawSize de ancho y sobresale 0,6 × drawSize por encima del centro:
  // el jefe queda siempre entero en pantalla y por debajo de su panel.
  const half = drawSize * 0.56 + 6;
  const stageX = side < 0 ? half : world.width - half;
  let strikeX = clamp(world.x + side * world.size * 0.425, half, world.width - half);
  const clearTop = number(layout.bossTop, world.top + 50);
  const highY = Math.max(clearTop + drawSize * 0.6, world.y - world.size * 0.53);
  let lowY = Math.max(highY, world.y - drawSize * 0.29);
  const phase = boss.phase || 'telegraph';
  const blade=layout.royalBlade?.[side<0?'left':'right'];
  const contact=blade?{x:lerp(blade.hilt.x,blade.tip.x,.29),y:lerp(blade.hilt.y,blade.tip.y,.29)}:null;
  if(contact){
    // Cae sobre la espada desde arriba: la hoja barre su pecho y sus patas, sin salirse de la pantalla.
    strikeX=clamp(contact.x+side*drawSize*.1,half,world.width-half);
    lowY=Math.max(highY+drawSize*.22,contact.y-drawSize*.3);
  }
  const phaseProgress = clamp(number(boss.phaseTime) / Math.max(0.001, number(boss.phaseDuration, 1)), 0, 1);
  let approach = 0;
  if (phase === 'charge') approach = smooth(phaseProgress);
  else if (phase === 'vulnerable') approach = 1;
  else if (phase === 'recover') approach = 1 - smooth(phaseProgress);
  const tremble = phase === 'telegraph' ? Math.sin(number(clock) * 42) * phaseProgress * 2 : 0;
  const bob = phase === 'vulnerable' ? Math.sin(number(clock) * 7) * 2 : Math.sin(number(clock) * 3.5) * 4;
  // Presentación: cae desde fuera de la pantalla y rebota al posarse.
  let introY = 0;
  if (phase === 'intro') {
    const q = clamp(phaseProgress / 0.62, 0, 1);
    const fall = q < 1 ? q * q * q : 1;
    const settle = phaseProgress > 0.62 ? Math.sin(clamp((phaseProgress - 0.62) / 0.2, 0, 1) * Math.PI) * drawSize * 0.08 : 0;
    introY = (1 - fall) * -(highY + drawSize * 1.2) + settle;
  }
  return {
    x: lerp(stageX, strikeX, approach) + tremble,
    // Embestida en arco: salta antes de caer sobre la espada.
    y: lerp(highY, lowY, approach) - (phase === 'charge' ? Math.sin(approach * Math.PI) * drawSize * 0.3 : 0) + (phase === 'intro' ? introY : bob),
    size: drawSize * 0.5, drawSize, stageX, highY, strikeX, lowY, contact,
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
  const baseAlpha=ctx.globalAlpha;
  const clock = number(options.clock), p = bossScreenPosition(boss, layout, clock);
  const vulnerable = p.phase === 'vulnerable';
  const blocked = Boolean(boss.blocked);
  const color = blocked ? '#8df8dc' : vulnerable ? '#ffe18c' : '#ff987d';
  if (p.phase === 'telegraph' || p.phase === 'charge') {
    bossPath(ctx, p, blocked ? 'rgba(141,248,220,.6)' : 'rgba(255,141,111,.65)', clock);
  }

  const enraged = Boolean(boss.enraged);
  const waterY = p.lowY + p.drawSize * 0.42;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const auraRgb = blocked ? '104,255,209' : vulnerable ? '255,205,94' : enraged ? '255,70,50' : '150,90,235';
  const auraPulse = enraged ? 0.55 + 0.25 * Math.sin(clock * 9) : 0.42 + 0.1 * Math.sin(clock * 3);
  if(!options.quiet)drawGlow(ctx, auraRgb, p.x, p.y, p.drawSize * (enraged ? 0.9 : 0.75), auraPulse, 0.05);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = baseAlpha;
  ellipse(ctx, p.x, waterY, p.drawSize * 0.40, p.drawSize * 0.09, 'rgba(1,11,30,.28)');
  if (options.atlas && !options.royal?.naturalWidth) reflection(ctx, options.atlas, 'boss', p, p.drawSize, waterY, clock, 0.16);
  // Estela de imágenes fantasma mientras embiste.
  if (p.phase === 'charge' && options.atlas && !options.royal?.naturalWidth) {
    for (let i = 3; i >= 1; i--) {
      const ghost = bossScreenPosition({ ...boss, phaseTime: Math.max(0, number(boss.phaseTime) - i * 0.05) }, layout, clock);
      ctx.save();
      ctx.globalAlpha = 0.16 * (4 - i) / 3;
      ctx.translate(ghost.x, ghost.y); ctx.rotate(ghost.rotation); ctx.scale(ghost.mirror, 1);
      atlasCell(ctx, options.atlas, 'boss', p.drawSize, { rgb: enraged ? '255,110,80' : '190,140,255', amount: 0.7 });
      ctx.restore();
    }
  }
  if (!options.quiet && (vulnerable || blocked)) {
    ctx.strokeStyle = color; ctx.lineWidth = blocked ? 2.2 : 3;
    ctx.globalAlpha = 0.8*baseAlpha;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.drawSize * 0.50,
      -Math.PI / 2, -Math.PI / 2 + TAU * (1 - p.phaseProgress)); ctx.stroke();
    ctx.globalAlpha = baseAlpha;
  }

  const flash = clamp(number(boss.hitFlash) / 0.18, 0, 1);
  // `look`: pose extra de la dirección del duelo (retroceso, agacharse, estirarse).
  const look = options.look;
  ctx.translate(p.x + (look ? number(look.dx) : 0), p.y + (look ? number(look.dy) : 0));
  ctx.rotate(p.rotation + (look ? number(look.rot) : 0));
  if (look) { const foot = p.drawSize * 0.4; ctx.translate(0, foot); ctx.scale(number(look.sx, 1), number(look.sy, 1)); ctx.translate(0, -foot); }
  const breathe = 1 + Math.sin(clock * 4.5) * 0.015;
  ctx.scale(p.mirror * breathe * (1 + flash * 0.07), breathe * (1 - flash * 0.08));
  const tint = flash > 0 ? { rgb: '255,246,205', amount: flash * 0.8 }
    : enraged ? { rgb: '255,60,40', amount: 0.14 + 0.08 * Math.sin(clock * 9) } : null;
  if (options.royal?.naturalWidth) {
    const img=options.royal,w=p.drawSize*1.12,h=w*img.naturalHeight/img.naturalWidth;
    // `paint`: la dirección del duelo pinta el dibujo con luz de contorno, destellos y ojos.
    if (options.paint) options.paint(ctx,img,-w/2,-h*.54,w,h,p);
    else ctx.drawImage(img,-w/2,-h*.54,w,h);
  } else if (!atlasCell(ctx, options.atlas, 'boss', p.drawSize, tint)) fallbackBug(ctx, 'boss', p.drawSize, clock);
  ctx.restore();

  if (!options.quiet && vulnerable) {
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
