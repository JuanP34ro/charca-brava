/** Visual projection. This module never changes attacks, timing or scoring. */
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const finite=(v,f=0)=>Number.isFinite(v)?v:f;

export function makePondStage(layout,pad) {
  if (layout.width>=layout.height || !(pad?.rx>1 && pad?.ry>1)) return null;
  const frogAnchors={};
  for (const [side,sign,lane] of [['left',-1,.27],['right',1,.54]]) {
    const x=clamp(layout.x+sign*layout.size*.155,pad.x-pad.rx*.74,pad.x+pad.rx*.74);
    const cross=Math.sqrt(Math.max(0,1-((x-pad.x)/pad.rx)**2));
    frogAnchors[side]={x,y:pad.y+pad.ry*cross*lane,scale:side==='left'?.972:1.027};
  }
  return {pad,frogAnchors};
}

export function padRadius(pad,x,y) {
  return Math.hypot((x-pad.x)/pad.rx,(y-pad.y)/pad.ry);
}

export function projectCreature(sprite,enemy,stage,clock=0) {
  if(!stage)return sprite;
  const type=enemy.type||'mosquito';
  const t=clamp(finite(enemy.progress),0,1);
  const originallyGrounded=type==='beetle';
  const p={...sprite};
  const flyHeight=originallyGrounded?null:
    Math.max(type==='wasp'?24:16,p.drawSize*(type==='wasp'?.71:.43));
  // Art meets the blade as it enters attack range. Before then, the types
  // separate vertically, with the wasp visibly higher than the mosquito.
  const approach = 1-smooth(t/.61);
  if (!originallyGrounded) {
    p.y-=flyHeight*.42*approach;
    p.groundY=p.y+flyHeight+Math.sin(clock*2.7+finite(enemy.phase))*2;
    p.altitude=p.groundY-p.y;
  } else {
    p.groundY=p.y+p.drawSize*.365;
    p.altitude=0;
    p.rotation*=.45; // Heavy feet stay visually level.
  }
  const radius=padRadius(stage.pad,p.x,p.groundY);
  p.onPad=radius<1;
  p.floatLeaf=originallyGrounded ? smooth((radius-.91)/.18):0;
  p.depthY=p.groundY;
  return p;
}

export function depthOrder(entries) {
  return [...entries].sort((a,b)=>a.depthY-b.depthY || a.tie-b.tie);
}

/** Nearest point on the visible blade, not the insect's arbitrary sprite centre. */
export function bladeContact(blade,point) {
  if (!blade?.hilt || !blade?.tip) return point;
  const dx=blade.tip.x-blade.hilt.x, dy=blade.tip.y-blade.hilt.y;
  const u=clamp(((point.x-blade.hilt.x)*dx+(point.y-blade.hilt.y)*dy)/(dx*dx+dy*dy||1),.18,1);
  return {x:lerp(blade.hilt.x,blade.tip.x,u),y:lerp(blade.hilt.y,blade.tip.y,u)};
}
