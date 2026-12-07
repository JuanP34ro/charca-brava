/** Shared coordinates for blocking, motion, contact shadows and camera. */
export const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
export const mix=(a,b,t)=>a+(b-a)*t;
export const ease=n=>{const p=clamp(n);return p*p*(3-2*p);};
const beat=(t,a,b)=>ease((t-a)/(b-a));
export const point=(a,b,p)=>({x:mix(a.x,b.x,p),y:mix(a.y,b.y,p)});
export function quad(a,c,b,t){
  const u=1-t;return {x:u*u*a.x+2*u*t*c.x+t*t*b.x,y:u*u*a.y+2*u*t*c.y+t*t*b.y};
}

export function eclipseGeometry(l, source=null) {
  const size=l.size,x=l.x;
  const left=l.frogAnchors?.left||{x:x-size*.155,y:l.y+size*.28};
  const right=l.frogAnchors?.right||{x:x+size*.155,y:l.y+size*.28};
  const y=(left.y+right.y)/2;
  const pad=l.eclipsePad||{x,y:y-size*.12,rx:Math.min(size*.82,l.width*.48),ry:size*.25};
  const flank=source?.x>x?1:-1;
  const hitX=clamp(pad.x+flank*Math.min(pad.rx*.62,l.width*.32),size*.21,l.width-size*.21);
  const fall={x:hitX,y:pad.y+pad.ry*.25};
  const crown={x:clamp(pad.x+flank*Math.min(pad.rx*.99,l.width*.445),17,l.width-17),y:pad.y+pad.ry*.53};
  const rear={x,y:pad.y-pad.ry*.58};
  const w=Math.min(l.width*.88,size*1.52,560);
  const headroom=l.height>l.width?clamp(l.height*.20,106,162):61;
  const bossFloor=rear.y;
  const clashY=y-size*.19;
  const meeting={x,y:clashY};
  return {x,y,left,right,size,w,viewportWidth:l.width,headroom,pad,flank,fall,crown,rear,bossFloor,clashY,meeting};
}

export function eclipseShot(e,g,{moving=true,source=null,clock=0}={}) {
  const story=e.phase==='story',t=e.t,p=clamp(t/Math.max(.001,e.duration)),s=g.size;
  const baseShell={x:source?.x??g.fall.x,y:source?.y??g.fall.y-s*.14};
  const bodyGround={x:g.fall.x,y:g.fall.y-s*.16};
  const drop=story?beat(t,.02,.57):1;
  const shell=point(baseShell,bodyGround,drop);
  const recoil=story&&t>.54?Math.sin((t-.54)*20)*Math.exp(-(t-.54)*6)*s*.035:0;
  shell.y+=moving?recoil:0;
  shell.turn=(moving ? .28 : .12)*g.flank*drop;
  shell.flatten=1-.23*drop;
  shell.alpha=story?1-beat(t,3.2,3.93):0;
  const k=story?t-.55:e.move==='dive'&&e.phase==='counter'?t-e.contactAt:e.move==='dive'&&e.phase==='miss'?t-.17:-1;
  const padKick=k>0&&k<.83&&moving?Math.sin(k*21)*Math.exp(-k*6.8):0;
  const startCrown={x:g.fall.x,y:g.fall.y-s*.22};
  const crownQ=beat(t,2.0,2.71);
  const crown=quad(startCrown,{x:g.crown.x-g.flank*s*.15,y:g.fall.y-s*.43},g.crown,crownQ);
  crown.y+=s*.13*beat(t,2.8,3.18);
  crown.alpha=story?beat(t,1.98,2.14)*(1-beat(t,2.76,3.22)):0;
  crown.turn=g.flank*(.35+crownQ*4);
  const takeoff=story?beat(t,3.48,4.67):1;
  const bossPoint=story?point(g.fall,g.rear,beat(t,3.47,4.82)):g.rear;
  const fullLift=clamp(bossPoint.y-g.headroom-g.w*.51,23,s*.39);
  const height=mix(s*.09,fullLift,takeoff);
  let hover=moving?Math.sin(clock*4.9)*s*.022:0;
  if(e.phase==='counter'&&moving)hover+=Math.sin((p-.54)*15)*Math.exp(-Math.max(0,p-.54)*9)*s*.04*beat(p,.54,.66);
  const boss={x:bossPoint.x,y:bossPoint.y-height+hover,shadowY:bossPoint.y,altitude:height,
    alpha:story ? beat(t,3.22,3.66)*(1-beat(t,6.13,6.72))+.96*beat(t,9.82,10.81) : (e.phase==='done'?0:1),
    wings:story ? beat(t,3.68,4.59):1,
    size:g.w*(story?mix(.60,1,takeoff):1)};
  if(e.phase==='counter'&&e.hp===0&&e.move!=='dive'){
    const fall=beat(t,e.damageAt??.70,(e.damageAt??.70)+.30);
    boss.y=mix(boss.y,boss.shadowY,fall);
    boss.wings*=1-fall*.70;
    boss.alpha=1-beat(fall,.75,1.08);
  }
  const original=story?1-beat(t,5.48,6.19):0;
  const heroic=story?beat(t,9.24,9.89):1;
  const speed=moving?1:0;
  const landing=story?s*(1-beat(t,9.31,10.06))*.20*speed:0;
  const crownShot= story ? beat(t,1.55,2.45)*(1-beat(t,2.88,3.55)) : 0;
  const revealShot=story?beat(t,3.35,4.34)*(1-beat(t,4.8,5.35)):0;
  const returnShot=story?beat(t,8.52,9.73)*(1-beat(t,10.43,11.12)):0;
  const camera={zoom:1+speed*(crownShot*.13+revealShot*.075+returnShot*.09),
    x:g.x+(g.crown.x-g.x)*crownShot*.66,y:g.pad.y-g.size*.15*revealShot};
  const hue=e.phase==='window'?'gold':e.phase==='counter'?'returning':'violet';
  const incoming=story?beat(t,4.85,5.54):e.phase==='charge'?p*.33:e.phase==='window'?mix(.33,.995,p):0;
  const impact={x:boss.x+g.size*.035,y:boss.y-boss.size*.20};
  const origin={x:boss.x-boss.size*.068,y:boss.y-boss.size*.44};
  const mid={x:g.x+g.flank*s*.22,y:mix(origin.y,g.meeting.y,.38)};
  const returnMid={x:g.x-g.flank*s*.15,y:mix(impact.y,g.meeting.y,.45)};
  return {story,t,p,shell,padKick,crown,boss,original,heroic,landing,camera,hue,incoming,impact,origin,mid,returnMid,
    returnProgress:e.phase==='counter'?beat(p,.09,.65):0};
}
