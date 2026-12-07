import { clamp,ease,mix,point,quad } from './eclipse-shots.mjs';
import { DIVE_RIG, POSE_RIG } from './duel-rig.mjs?v=duelo-10';

const LEFT='left';
const usable=a=>a?.naturalWidth>0;
const color=(s,a)=>'rgba('+s+','+clamp(a)+')';
export const GOLD='255,202,117',BLUE='104,226,255';
const activePhase=['charge','window','counter','miss'];
/** Giro extra (radianes) hacia Don Zumbón, que vuela por encima de las ranas. Los dibujos ya miran y
 *  apuntan hacia arriba (unos 60°); esto solo remata la estocada. Positivo = hacia el cielo.
 *  miss: lo poco que se echan atrás al recibir el golpe (el dibujo «golpeada» ya va inclinado). */
export const AIM={wave:{left:.10,right:.12},dive:.05,miss:.05,recover:{left:.06,right:.07}};
/** Fallo: la onda las alcanza al empezar; en el picado, cuando el cuerno cae en el nenúfar (0,17 s).
 *  Siguen golpeadas hasta HURT_END y vuelven a la guardia con la recuperación. */
export const MISS_HIT={wave:0,dive:.17}, HURT_END=.62;
/** Fotogramas de las tiras de Solar y Lunar (duel-rig.mjs / tools/montar_poses.py). */
export const FRAME={guard:0,windup:1,strike:2,recover:3,hurt:4,victory:5};
export function playerPose(e,g,side,clock,story,inAir,align=true) {
  const idx=side===LEFT?0:1, anchor=idx?g.right:g.left, mirror=idx?-1:1;
  const elapsed=e.visualTime-(e.swings?.[side]??-99);
  const reach=side===LEFT ? .66 : .60;
  const hold=e.phase==='counter'?(e.move==='dive'?.20:.155):.080;
  let frame=0,lunge=0,y=0,sx=1,sy=1,angle=0;
  if(elapsed>=0&&elapsed<.62&&activePhase.includes(e.phase)){
    const contact=e.move==='dive'? .20:.16;
    if(elapsed<contact-.036){
      frame=1;
      const wind=ease(elapsed/(contact-.036));
      lunge=-.032*wind;sy=1-.065*wind;
    } else if(elapsed<contact+hold){
      frame=2;
      lunge=mix(.004,side===LEFT?.064:.112,ease((elapsed-(contact-.036))/.036));
      if(side!==LEFT)y=-.011;
      sx=1.006;
    } else{
      frame=3;
      const back=1-ease((elapsed-contact-hold)/.25);
      lunge=(side===LEFT?.027:.06)*back;
      // La recuperación baja la espada desde arriba: sigue mirando al jefe.
      angle=-mirror*AIM.recover[side]*back;
    }
  } else if(e.move==='dive'&&side===LEFT&&['charge','window','miss'].includes(e.phase)){
    frame=1;sy=.951;lunge=-.016;
  } else if(!story&&e.phase!=='miss')sy=1+Math.sin(clock*4.4+idx)*.01;
  const hit=e.phase==='miss'?e.t-(MISS_HIT[e.move]??0):-1;
  if(hit>=0){
    // Les ha dado: pose de golpeadas, empujadas hacia fuera; al final, recuperación y a la guardia.
    const q=clamp(hit/.48);
    frame=e.t<HURT_END?FRAME.hurt:FRAME.recover;
    sx=sy=1;y=0;
    lunge=-.065*Math.sin(q*Math.PI);angle=-mirror*AIM.miss*Math.sin(q*Math.PI);
  }
  if(e.move==='dive'&&side===LEFT && activePhase.includes(e.phase)){
    const take=e.phase==='charge'?ease(e.t/.48):
      e.phase==='counter'?1-ease((e.t-.65)/.49):e.phase==='miss'?1-ease((e.t-.43)/.34):1;
    lunge-=.20*take;
    // Solar recibe el picado con la espada hacia arriba, contra el cuerno que baja.
    if(frame===2)angle=-mirror*AIM.dive;
  }
  // En la onda, las dos estocadas suben hacia la esfera y el jefe: se cruzan por encima de las cabezas.
  if(e.move!=='dive'&&frame===2)angle=-mirror*AIM.wave[side];
  const pose={ idx,side,mirror,frame,anchor,x:anchor.x+mirror*g.size*lunge,
    y:anchor.y+(y*g.size)-(inAir||0),w:g.size*reach*sx,sy,angle,
    color:idx?BLUE:GOLD,elapsed,active:frame>0 };
  if(align&&e.move==='wave'&&e.phase==='counter'){
    const c=e.contactAt??.16;
    const enter=ease((elapsed-(c-.064))/.064);
    const release=1-ease((elapsed-(c+.155))/.25);
    if(enter>0&&release>0)pose.x+=crossPlan(g,c).dx[side]*enter*release;
  }
  return pose;
}
/** Victoria: con el estallido de Don Zumbón (t = segundos desde el golpe final) alzan las armas y dan
 *  un saltito; la corona vuela hacia ellas y cae entre las dos. */
export const VICTORY_AT=1.35;
export function victoryPose(p,t,g,moving){
  if(!(t>=VICTORY_AT))return p;
  const hop=moving?Math.sin(clamp((t-VICTORY_AT)/.38)*Math.PI)*g.size*.035:0;
  return {...p,frame:FRAME.victory,x:p.anchor.x,y:p.anchor.y-hop,w:g.size*(p.idx?.60:.66),sy:1,angle:0,active:false};
}
function project(p,x,y,ax,ay,w,h){
  const u=(x-ax)*w*p.mirror,v=(y-ay)*h,c=Math.cos(p.angle),s=Math.sin(p.angle);
  return {x:p.x+u*c-v*s,y:p.y+u*s+v*c};
}
export function duelPosePoints(p) {
  const rig=POSE_RIG[p.idx][p.frame];
  const w=p.w*(rig.scale||1),h=w*rig.aspect*p.sy;
  const tip=project(p,...rig.tip,...rig.foot,w,h);
  const hilt=project(p,...rig.hilt,...rig.foot,w,h);
  return {tip,hilt,w,h,foot:rig.foot};
}
/** Both visible blade edges travel through this shared point. Feet move across the leaf, not in y. */
export function crossPlan(g,c=.16){
  const at={move:'wave',phase:'counter',visualTime:c,t:c,contactAt:c,swings:{left:0,right:0}};
  const a=duelPosePoints(playerPose(at,g,'left',0,false,0,false));
  const b=duelPosePoints(playerPose(at,g,'right',0,false,0,false));
  const lo=Math.max(Math.min(a.tip.y,a.hilt.y),Math.min(b.tip.y,b.hilt.y));
  const hi=Math.min(Math.max(a.tip.y,a.hilt.y),Math.max(b.tip.y,b.hilt.y));
  const y=(lo+hi)*.5;
  const xAt=p=>mix(p.hilt.x,p.tip.x,(y-p.hilt.y)/(p.tip.y-p.hilt.y||1));
  return {point:{x:g.x,y},dx:{left:g.x-xAt(a),right:g.x-xAt(b)},overlap:hi-lo};
}
export function bladeIntersection(a,b){
  const sub=(u,v)=>({x:u.x-v.x,y:u.y-v.y}), cross=(u,v)=>u.x*v.y-u.y*v.x;
  const r=sub(a.tip,a.hilt),s=sub(b.tip,b.hilt),diff=sub(b.hilt,a.hilt), det=cross(r,s);
  if(Math.abs(det)<1e-8)return null;
  const t=cross(diff,s)/det,u=cross(diff,r)/det;
  return t>=-1e-8&&t<=1+1e-8&&u>=-1e-8&&u<=1+1e-8?point(a.hilt,a.tip,t):null;
}
export function forecastSolar(e,g){
  const virtual={...e,move:'dive',phase:'counter',visualTime:.20,t:.20,swings:{left:0,right:null}};
  return duelPosePoints(playerPose(virtual,g,LEFT,0,false,0)).tip;
}
export function paintFrogSprite(ctx,sprites,p,alpha){
  const img=(p.idx?sprites.lunarSet:sprites.solarSet)||null;
  if(!usable(img))return false;
  const points=duelPosePoints(p);
  const cellW=img.naturalWidth/POSE_RIG[p.idx].length,cellH=img.naturalHeight;
  const [ax,ay]=points.foot, x0=-ax*points.w, y0=-ay*points.h;
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.scale(p.mirror,1);ctx.globalAlpha*=alpha;
  ctx.drawImage(img,p.frame*cellW,0,cellW,cellH,x0,y0,points.w,points.h);
  ctx.restore();return true;
}
export function divePose(e,g,s,clock,moving){
  if(e.move!=='dive'||!activePhase.includes(e.phase))return null;
  let f=0, b=0;
  if(e.phase==='charge')f=.14*ease(e.t/e.duration);
  else if(e.phase==='window')f=mix(.14,.81,ease(e.t/e.duration));
  else if(e.phase==='counter'){
    const f0=Number.isFinite(e.entry)?e.entry:.50;
    f=mix(f0,1,ease(e.t/e.contactAt));
    b=ease((e.t-e.contactAt-.065)/.49);
  } else {f=mix(.81,1,ease(e.t/.17));b=ease((e.t-.19)/.56);}
  const target=forecastSolar(e,g);
  const start={x:g.rear.x-g.size*.295,y:s.boss.y-g.size*.10};
  const curve={x:Math.min(g.viewportWidth*.56,target.x+g.size*.18),y:g.rear.y-g.size*.48};
  const landing={x:target.x-g.size*.06,y:g.pad.y+g.pad.ry*.25};
  const before=quad(start,curve,target,.81);
  const missFrac=ease(e.t/.17);
  const horn=e.phase==='miss'?quad(before,{x:before.x+g.size*.018,y:mix(before.y,landing.y,.42)},landing,missFrac)
    :quad(start,curve,target,f);
  const recoil=e.phase==='counter'?.24:.10;
  const lateral=g.size*recoil*b;
  horn.x+=lateral+(moving?Math.sin(clock*13)*.9*(1-f):0);horn.y-=g.size*.34*b;
  const wide=Math.min(g.w*.81,g.size*1.13,g.viewportWidth-horn.x-7);
  const w=Math.max(g.size*.46,wide*mix(.92,1,f)),h=w*DIVE_RIG.aspect;
  const shadow=point({x:start.x+g.size*.37,y:g.rear.y},{x:target.x+g.size*.13,y:g.pad.y+g.pad.ry*.18},f);
  shadow.x+=lateral;
  shadow.y-=b*Math.min(g.pad.ry*.56,g.size*.16);
  const defeated=e.phase==='counter'&&e.hp===0;
  let alpha=ease((f-.03)/.22)*(1-ease((b-.50)/.49));
  if(defeated){
    const landing=ease((e.t-e.contactAt-.24)/.42);
    horn.y=mix(horn.y,shadow.y,landing);
    alpha=1-ease((e.t-.92)/.23);
  }
  const height=Math.max(0,shadow.y-horn.y);
  return {horn,target,shadow,height,w,h,f,b,alpha,defeated};
}
export function paintDiveSprite(ctx,img,d){
  if(!usable(img)||!d||d.alpha<.005)return false;
  ctx.save();ctx.globalAlpha*=d.alpha;
  ctx.drawImage(img,d.horn.x-d.w*DIVE_RIG.horn[0],d.horn.y-d.h*DIVE_RIG.horn[1],d.w,d.h);
  ctx.restore();return true;
}
export function bladeStreak(ctx,points,p,opacity){
  if(opacity<=.005)return;
  const {tip,hilt}=points;
  const x=hilt.x+(tip.x-hilt.x)*.59,y=hilt.y+(tip.y-hilt.y)*.59;
  ctx.lineCap='round';
  for(const [w,a] of [[7.5,.20],[2.25,.78]]){
    ctx.beginPath();ctx.moveTo(x-p.mirror*12,y+11);
    ctx.quadraticCurveTo(tip.x-p.mirror*22,tip.y+11,tip.x,tip.y);
    ctx.strokeStyle=color(p.color,a*opacity);ctx.lineWidth=w;ctx.stroke();
  }
}
