import { computeFrogPose, drawFrogTeam, drawWaveBladeTrail } from './frog-animation.mjs?v=vivo-1';
import { drawCombatEnemy, drawCreatureSurface, enemyScreenPosition } from './combat-visuals.mjs?v=duelo-3';
import { depthOrder } from './pond-depth.mjs';

/** Paint on the common ground plane, then let the nearer silhouettes overlap. */
export function drawPondActors(ctx,layout,activity,enemies,sprites,options={}) {
  const visual = { clock:activity.clock, reach:options.reach, atlas:sprites.enemies };
  const baddies = enemies.map((e,i)=>{
    const p=enemyScreenPosition(e,layout,activity.clock);
    return { enemy:e,p,depthY:p.depthY,tie:i+2 };
  });
  const frogs = ['left','right'].map((side,i)=>({
    side,tie:i,depthY:computeFrogPose(side,layout,activity).baseY
  }));
  drawFrogTeam(ctx,layout,activity,sprites.actions,sprites.guard,{shadowsOnly:true});
  for (const actor of depthOrder(baddies)) drawCreatureSurface(ctx,actor.enemy,actor.p,visual);
  const stack=depthOrder([...frogs,...baddies]);
  for (const actor of stack) {
    if(actor.enemy) {
      drawCombatEnemy(ctx,actor.enemy,layout,{...visual,position:actor.p,floor:false});
    } else {
      ctx.save();
      ctx.globalAlpha*=options.frogOpacity??1;
      drawFrogTeam(ctx,layout,activity,sprites.actions,sprites.guard,{side:actor.side,skipShadows:true});
      const right=actor.side==='right';
      drawWaveBladeTrail(ctx,actor.side,layout,right?activity.waveStrikeRight:activity.waveStrikeLeft,activity,
        options.reducedMotion || (right?activity.hurtRight:activity.hurtLeft)>0 || activity.super>0);
      ctx.restore();
    }
  }
  return stack;
}
