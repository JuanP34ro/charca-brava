/**
 * Explicit, independent frog animation. This module owns no clock or state.
 * All activity timers are REMAINING seconds; callers freeze them and `clock`
 * while paused and clear them on restart. A fresh stroke may reset its timer:
 * full sword extension occurs at .14 s, before the .19 s minimum game cooldown.
 *
 * Atlas: four columns, two rows, single left-facing frog. Source-cell anchors
 * follow each torso and the actual feet, including the raised jump drawing.
 * Override priority: super > hurt on this side > stroke > evolution > idle.
 */
import { drawTinted } from './fx.mjs';

export const ATTACK_DURATION = 0.52;
export const HURT_DURATION = 0.60;
export const SUPER_DURATION = 0.85;
export const POWER_DURATION = 1.10;

export const FROG_FRAMES = Object.freeze({
  guard: 0, windup: 1, strike: 2, followthrough: 3,
  crouch: 4, jump: 5, hurt: 6, croak: 7
});

// Anchoring the torso, rather than the changing sword bounds, avoids jitter.
const ANCHORS = Object.freeze([
  [0.565, 0.912], [0.530, 0.901], [0.640, 0.901], [0.665, 0.908],
  [0.565, 0.914], [0.545, 0.800], [0.485, 0.907], [0.625, 0.901]
]);
const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const smooth = value => {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
};
const elapsed = (remaining, duration) => duration - clamp(finite(remaining), 0, duration);
const modulo = (value, period) => ((value % period) + period) % period;

/** Pure stroke calculation. `lunge` is normalized, with full extension at .14s. */
export function attackPose(remaining = 0) {
  if (!(finite(remaining) > 0)) {
    return { active: false, frame: FROG_FRAMES.guard, phase: 'idle', elapsed: ATTACK_DURATION,
      lunge: 0, lift: 0, scaleX: 1, scaleY: 1, lean: 0 };
  }
  const t = elapsed(remaining, ATTACK_DURATION);
  let frame, phase, lunge, lift, scaleX, scaleY, lean;
  if (t < 0.065) {
    const p = smooth(t / 0.065);
    frame = FROG_FRAMES.windup; phase = 'windup';
    lunge = -0.16 * p; lift = 0;
    scaleX = 1 + 0.045 * p; scaleY = 1 - 0.065 * p; lean = -0.045 * p;
  } else if (t < 0.205) {
    const p = smooth((t - 0.065) / 0.075);
    frame = FROG_FRAMES.strike; phase = 'strike';
    lunge = -0.16 + 1.16 * p; lift = 0.12 * Math.sin(p * Math.PI);
    scaleX = 1 + 0.065 * p; scaleY = 1 - 0.035 * p; lean = 0.035 * p;
  } else if (t < 0.325) {
    const p = smooth((t - 0.205) / 0.12);
    frame = FROG_FRAMES.followthrough; phase = 'followthrough';
    lunge = 1 - 0.38 * p; lift = 0;
    scaleX = 1.065 - 0.045 * p; scaleY = 0.965 + 0.035 * p; lean = 0.035 * (1 - p);
  } else {
    const p = smooth((t - 0.325) / (ATTACK_DURATION - 0.325));
    frame = FROG_FRAMES.guard; phase = 'recover';
    lunge = 0.62 * (1 - p); lift = 0;
    scaleX = 1.02 - 0.02 * p; scaleY = 1; lean = 0;
  }
  return { active: true, frame, phase, elapsed: t, lunge, lift, scaleX, scaleY, lean };
}

/**
 * Compute one pose without Canvas or mutable state. `side` is left/right.
 * Layout uses the existing team's { x, y, size }; y is the team centre.
 * Timers: attackLeft/Right, hurtLeft/Right, super, power, wink. All in seconds.
 */
export function computeFrogPose(side, layout, activity = {}) {
  const right = side === 'right';
  const direction = right ? 1 : -1;
  const size = Math.max(1, finite(layout?.size, 240));
  const centreX = finite(layout?.x);
  const centreY = finite(layout?.y);
  const viewportWidth = Math.max(1, finite(layout?.width, centreX * 2));
  const clock = finite(activity.clock);
  const menu = activity.state === 'menu';
  const level = clamp(finite(activity.powerLevel, 1), 1, 3);
  const strength = 1 + (level - 1) * 0.025;
  const baseX = centreX + direction * size * 0.155;
  const baseY = centreY + size * 0.28;
  // Keep the wide-screen menu's heads below its tagline; mobile keeps its size.
  const menuScale = 0.78 - 0.12 * smooth((viewportWidth - 600) / 360);
  const intendedSize = size * (menu ? menuScale : 0.78) * strength;
  const edgeRoom = Math.min(baseX, viewportWidth - baseX) - 8;
  // .705 covers the strike's blade extent, including its lean and stretch.
  // A small responsive reduction preserves a visible 20px step on narrow screens.
  const drawSize = menu ? intendedSize : Math.min(intendedSize, Math.max(1, (edgeRoom - 20) / 0.705));
  const lungeDistance = Math.min(clamp(size * 0.115, 20, 40),
    Math.max(0, edgeRoom - drawSize * 0.705));
  const hopHeight = clamp(size * (menu ? 0.064 : 0.040), 8, menu ? 23 : 15);
  const breathing = Math.sin(clock * 3.2 + (right ? 1.2 : 0));
  let frame = FROG_FRAMES.guard;
  let action = 'idle';
  let x = baseX, y = baseY, lift = 0, rotation = 0;
  let scaleX = 1 + breathing * 0.012;
  let scaleY = 1 - breathing * 0.016;
  let shadowScale = 1;
  const attackRemaining = right ? activity.attackRight : activity.attackLeft;
  const hurtRemaining = right ? activity.hurtRight : activity.hurtLeft;

  if (finite(activity.super) > 0) {
    action = 'super';
    const t = elapsed(activity.super, SUPER_DURATION);
    if (t < 0.12) {
      const p = smooth(t / 0.12);
      frame = FROG_FRAMES.crouch;
      scaleX = 1 + 0.13 * p; scaleY = 1 - 0.17 * p;
    } else if (t < 0.69) {
      const p = (t - 0.12) / 0.57;
      lift = Math.sin(p * Math.PI) * clamp(size * 0.20, 35, 70);
      frame = p < 0.23 ? FROG_FRAMES.jump : FROG_FRAMES.croak;
      scaleX = 1.04 + Math.sin(p * Math.PI) * 0.055;
      scaleY = 1.03;
      x += direction * Math.sin(p * Math.PI) * 7;
    } else {
      const p = smooth((t - 0.69) / 0.16);
      frame = FROG_FRAMES.crouch;
      scaleX = 1.13 - 0.13 * p; scaleY = 0.83 + 0.17 * p;
    }
  } else if (finite(hurtRemaining) > 0) {
    action = 'hurt'; frame = FROG_FRAMES.hurt;
    const p = elapsed(hurtRemaining, HURT_DURATION) / HURT_DURATION;
    const recoil = Math.sin(Math.PI * smooth(Math.min(1, p / 0.82)));
    x -= direction * recoil * clamp(size * 0.050, 7, 17);
    lift = Math.sin(Math.PI * p) * 7;
    rotation = -direction * recoil * 0.12;
    scaleX = 1 - recoil * 0.035; scaleY = 1 + recoil * 0.03;
  } else if (finite(attackRemaining) > 0) {
    action = 'attack';
    const stroke = attackPose(attackRemaining);
    frame = stroke.frame;
    x += direction * stroke.lunge * lungeDistance;
    lift = stroke.lift * lungeDistance;
    scaleX = stroke.scaleX; scaleY = stroke.scaleY;
    rotation = direction * stroke.lean;
  } else if (finite(activity.alarm) > 0) {
    // Susto ante la llegada del jefe: cara de sorpresa y un temblor.
    action = 'alarm'; frame = FROG_FRAMES.hurt;
    x += Math.sin(clock * 38 + (right ? 1 : 0)) * 1.6;
    scaleX = 0.98; scaleY = 1.03;
  } else if (finite(activity.power) > 0) {
    action = 'power';
    const p = elapsed(activity.power, POWER_DURATION) / POWER_DURATION;
    const bounce = Math.abs(Math.sin(p * Math.PI * 2));
    frame = p < 0.12 || p > 0.88 ? FROG_FRAMES.crouch : FROG_FRAMES.croak;
    lift = bounce * clamp(size * 0.055, 9, 20);
    scaleX = 1 + Math.sin(p * Math.PI) * 0.075;
    scaleY = 1 + Math.sin(p * Math.PI) * 0.045;
    rotation = direction * Math.sin(p * TAU) * 0.045;
  } else {
    // Alternate hops: a leap and a soft landing, then a clearly readable rest.
    // Paused uses this same branch: the caller's frozen clock freezes the pose.
    const period = menu ? 4.8 : 6.4;
    const hopTime = modulo(clock + (right ? period / 2 : 0), period);
    const start = menu ? 0.45 : 1.0;
    const duration = menu ? 0.82 : 0.70;
    if (hopTime >= start && hopTime < start + duration) {
      action = 'hop';
      const p = (hopTime - start) / duration;
      if (p < 0.15) {
        const q = smooth(p / 0.15);
        frame = FROG_FRAMES.crouch;
        scaleX = 1 + q * 0.075; scaleY = 1 - q * 0.09;
      } else if (p < 0.82) {
        const q = (p - 0.15) / 0.67;
        frame = FROG_FRAMES.jump;
        lift = Math.sin(q * Math.PI) * hopHeight;
        rotation = direction * Math.sin(q * Math.PI) * 0.045;
        scaleX = 0.98; scaleY = 1.02;
      } else {
        const q = smooth((p - 0.82) / 0.18);
        frame = FROG_FRAMES.crouch;
        scaleX = 1.075 - q * 0.075; scaleY = 0.91 + q * 0.09;
      }
    } else if (finite(activity.wink) > 0) {
      // A tiny proud chest puff accompanies combos without hiding a swing.
      const puff = Math.sin(clamp(finite(activity.wink) / 0.85, 0, 1) * Math.PI);
      scaleX += puff * 0.025; scaleY += puff * 0.025;
    }
  }

  y -= lift;
  shadowScale = clamp(1 - lift / Math.max(1, drawSize) * 1.8, 0.52, 1);
  const anchor = ANCHORS[frame];
  return {
    side: right ? 'right' : 'left', action, frame, x, y, baseX, baseY,
    drawSize, scaleX, scaleY, rotation, lift, shadowScale,
    mirror: right ? -1 : 1, anchorX: anchor[0], anchorY: anchor[1]
  };
}

function imageSize(image) {
  if (!image || image.complete === false) return null;
  const width = finite(image.naturalWidth, finite(image.width));
  const height = finite(image.naturalHeight, finite(image.height));
  return width > 0 && height > 0 ? { width, height } : null;
}

/** Draw the atlas team; returns true when an atlas or fallback was drawn. */
export function drawFrogTeam(ctx, layout, activity = {}, spriteSheet, fallbackSprite) {
  const dimensions = imageSize(spriteSheet);
  if (!dimensions) {
    if (!imageSize(fallbackSprite)) return false;
    const size = Math.max(1, finite(layout.size, 240));
    const bob = Math.sin(finite(activity.clock) * 2.8) * 2;
    ctx.drawImage(fallbackSprite, layout.x - size / 2, layout.y - size / 2 + bob, size, size);
    return true;
  }

  const poses = ['left', 'right'].map(side => computeFrogPose(side, layout, activity));
  // Both shadows stay on the platform while their frog jumps above them.
  ctx.save();
  ctx.fillStyle = 'rgba(0,22,20,.25)';
  for (const pose of poses) {
    ctx.beginPath();
    ctx.ellipse(pose.x, pose.baseY + 2, pose.drawSize * 0.215 * pose.shadowScale,
      pose.drawSize * 0.043 * pose.shadowScale, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  const cellWidth = dimensions.width / 4;
  const cellHeight = dimensions.height / 2;
  // The moving character draws last at the small central overlap.
  poses.sort((a, b) => Number(a.action !== 'idle') - Number(b.action !== 'idle'));
  const drawPose = (pose, tint) => {
    ctx.save();
    ctx.translate(pose.x, pose.y);
    ctx.rotate(pose.rotation);
    ctx.scale(pose.mirror * pose.scaleX, pose.scaleY);
    const sx = (pose.frame % 4) * cellWidth, sy = Math.floor(pose.frame / 4) * cellHeight;
    const dx = -pose.anchorX * pose.drawSize, dy = -pose.anchorY * pose.drawSize;
    if (tint) drawTinted(ctx, spriteSheet, sx, sy, cellWidth, cellHeight, dx, dy, pose.drawSize, pose.drawSize, tint.rgb, tint.amount);
    else ctx.drawImage(spriteSheet, sx, sy, cellWidth, cellHeight, dx, dy, pose.drawSize, pose.drawSize);
    ctx.restore();
  };
  for (const pose of poses) {
    const remaining = pose.side === 'right' ? activity.attackRight : activity.attackLeft;
    // Estela del espadazo: dos fantasmas verdes del instante anterior.
    if (pose.action === 'attack' && ['strike', 'followthrough'].includes(attackPose(remaining).phase)) {
      for (const [lag, alpha] of [[0.07, 0.16], [0.035, 0.26]]) {
        const ghost = computeFrogPose(pose.side, layout, {
          ...activity, [pose.side === 'right' ? 'attackRight' : 'attackLeft']: Math.min(ATTACK_DURATION, remaining + lag)
        });
        ctx.save(); ctx.globalAlpha *= alpha; ctx.globalCompositeOperation = 'lighter';
        drawPose(ghost, null);
        ctx.restore();
      }
    }
    let tint = null;
    if (pose.action === 'hurt') {
      const remainingHurt = pose.side === 'right' ? activity.hurtRight : activity.hurtLeft;
      tint = { rgb: '255,80,70', amount: 0.55 * clamp(finite(remainingHurt) / HURT_DURATION, 0, 1) * (0.6 + 0.4 * Math.sin(finite(activity.clock) * 40)) };
    } else if (pose.action === 'super') {
      tint = { rgb: '170,255,235', amount: 0.35 * Math.sin(Math.PI * clamp(elapsed(activity.super, SUPER_DURATION) / SUPER_DURATION, 0, 1)) };
    } else if (finite(activity.flash) > 0) {
      tint = { rgb: '230,255,170', amount: clamp(finite(activity.flash), 0, 1) * 0.5 };
    }
    drawPose(pose, tint);
  }
  return true;
}
