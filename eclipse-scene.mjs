import { GOLD, playerPose, duelPosePoints, bladeIntersection, crossPlan, divePose, paintFrogSprite, paintDiveSprite, bladeStreak } from './duel-actors.mjs';
import { drawGlow as glowUnsafe } from './fx.mjs?v=blade-1';
import { eclipseGeometry, eclipseShot, clamp, ease, mix, quad, point } from './eclipse-shots.mjs';
export { eclipseGeometry, eclipseShot };

function drawGlow(ctx,...args){ctx.save();glowUnsafe(ctx,...args);ctx.restore();}

const TAU=Math.PI*2;
const gold='255,219,131', lilac='213,157,255', pearl='172,244,255';
const hues=['255,191,91','105,224,255'];
const STAR_ROWS=[[[.21,.19],[.32,.23],[.25,.33],[.38,.35]],[[.78,.17],[.68,.22],[.74,.29],[.57,.35]]];
const sparks=Array.from({length:18},(_,i)=>[Math.cos(i*6.79),Math.sin(i*6.79),.24+(i*17%19)/26]);
const has=i=>i?.naturalWidth>0;
const rgba=(rgb,a)=>'rgba('+rgb+','+clamp(a)+')';
function ellipse(ctx,x,y,rx,ry,fill,stroke,width=1){
  if(rx<=0||ry<=0)return;
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
}
function path(ctx,points) {
  ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
  for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);
  ctx.closePath();
}
function star(ctx,p,r,rgb,alpha){
  ctx.strokeStyle=rgba(rgb,alpha);ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(p.x-r,p.y);ctx.lineTo(p.x+r,p.y);
  ctx.moveTo(p.x,p.y-r*1.24);ctx.lineTo(p.x,p.y+r*1.24);ctx.stroke();
  ellipse(ctx,p.x,p.y,r*.22,r*.22,rgba('255,252,239',alpha));
}
function art(ctx,img,x,floor,w,yscale=1,angle=0,alpha=1,flip=false) {
  if(!has(img)||alpha<=.005)return false;
  const h=w*img.naturalHeight/img.naturalWidth*yscale;
  ctx.save();ctx.translate(x,floor);ctx.rotate(angle);if(flip)ctx.scale(-1,1);
  ctx.globalAlpha*=alpha;ctx.drawImage(img,-w/2,-h,w,h);ctx.restore();return true;
}
function contactShadow(ctx,x,y,rx,ry,a) {
  ctx.save();ctx.translate(x,y);ctx.scale(1,ry/rx);
  const g=ctx.createRadialGradient(0,0,rx*.26,0,0,rx);
  g.addColorStop(0,rgba('2,5,15',a));g.addColorStop(.64,rgba('4,7,18',a*.57));g.addColorStop(1,'rgba(4,7,18,0)');
  ellipse(ctx,0,0,rx,rx,g);ctx.restore();
}
function ribbon(ctx,a,c,b,rgb,width,opacity) {
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo(c.x,c.y,b.x,b.y);
  ctx.lineWidth=width;ctx.lineCap='round';ctx.strokeStyle=rgba(rgb,opacity);ctx.stroke();
}
function wave(ctx,p,size,rgb,alpha,height=.25){
  const n=Math.max(2,size);
  ellipse(ctx,p.x,p.y,n,n*height,null,rgba(rgb,alpha*.29),8);
  ellipse(ctx,p.x,p.y,n,n*height,null,rgba(rgb,alpha),2.7);
  ellipse(ctx,p.x,p.y+5,n*.75,n*height*.61,null,rgba(rgb,alpha*.31),1.25);
}
function padRings(ctx,p,r,alpha,clock){
  for(let k=0;k<3;k++){
    const f=r*(.44+k*.21)+Math.sin(clock*1.8+k)*2;
    if(f<2)continue;
    ctx.beginPath();ctx.ellipse(p.x,p.y,f,f*.22,0,-.17+k*.14,Math.PI+.20-k*.14);
    ctx.strokeStyle=rgba(k===0?'196,248,214':'96,218,216',alpha*(1-k*.22));ctx.lineWidth=k===0?2:1.2;ctx.stroke();
  }
}
/** Land and actors are composed separately from the pond and move on one projection. */
function weightedPad(ctx,l,g,shot,cache){
  const {pad,flank}=g, k=shot.padKick;
  if (cache && Math.abs(k)>.012) {
    ctx.save();ctx.beginPath();
    ctx.ellipse(pad.x,pad.y,Math.min(pad.rx*1.09,l.width*.54),pad.ry*1.07,0,0,TAU);
    ctx.clip();ctx.translate(pad.x,pad.y);
    ctx.rotate(flank*k*.016);ctx.translate(-pad.x,-pad.y+k*2.0);
    ctx.drawImage(cache,0,0,l.width,l.height);ctx.restore();
  }
  if(shot.story && shot.t>.52 && shot.t<1.6){
    const p=ease((shot.t-.52)/1.08);
    padRings(ctx,g.fall,g.size*(.14+p*.63),.75*(1-p),shot.t);
    const k=clamp((shot.t-.57)/.64);
    sparks.slice(0,10).forEach(([dx,dy,v])=>{
      const x=g.fall.x+dx*k*g.size*.26*v, y=g.fall.y-Math.sin(k*Math.PI)*g.size*(.15+.09*dy);
      ellipse(ctx,x,y,1.3,1.8,rgba('193,247,233',.67*(1-k)));
    });
  }
}
function drawSword(ctx,anchor,size,angle,i,alpha) {
  if(alpha<.005)return;
  const color=i?'#9ae6ff':'#f4c38b';
  ctx.save();ctx.globalAlpha*=alpha;ctx.translate(anchor.x,anchor.y);ctx.rotate(angle);
  const grad=ctx.createLinearGradient(-size*.10,0,size*.1,0);
  grad.addColorStop(0,'#506c80');grad.addColorStop(.51,'#f1ffff');grad.addColorStop(1,'#7899ae');
  ctx.fillStyle=grad;
  path(ctx,[[0,0],[-size*.087,-size*.58],[0,-size*.77],[size*.087,-size*.58]]);ctx.fill();
  ctx.fillStyle=color;ctx.fillRect(-size*.15,-size*.77,size*.30,size*.049);
  ctx.fillStyle='#59474d';ctx.fillRect(-size*.031,-size*.89,size*.062,size*.13);
  ellipse(ctx,0,-size*.88,size*.052,size*.047,color);
  ctx.restore();
}
function crownInWater(ctx,sprites,g,s,clock,moving){
  if(!s.story||s.t<2||s.t>3.42)return;
  if(s.crown.alpha>.001){
    ctx.save();ctx.translate(0,g.crown.y*2);ctx.scale(1,-1);
    art(ctx,sprites.crown,s.crown.x,mix(g.crown.y,s.crown.y,.21),g.size*.167,.43,s.crown.turn,.26*s.crown.alpha);
    ctx.restore();
    art(ctx,sprites.crown,s.crown.x,s.crown.y,g.size*.17,1,s.crown.turn,s.crown.alpha);
  }
  const p=ease((s.t-2.67)/.75);
  if(p>0)padRings(ctx,g.crown,g.size*(.16+p*.41),.80*(1-p),clock);
  if(moving&&p>0&&p<1)star(ctx,{x:g.crown.x,y:g.crown.y-4},6*(1-p),gold,.48*(1-p));
}
/** The approved sprite is projected as three layers using the natural shell seams. */
const BODY=[[77,364],[76,310],[113,280],[128,258],[147,235],[163,219],[182,205],[175,184],[164,164],[167,103],[166,-1],[398,-1],[393,97],[378,127],[395,147],[410,167],[425,190],[445,216],[469,245],[484,275],[511,318],[519,364]];
const WING_L=[[-3,44],[176,43],[172,136],[173,172],[184,204],[163,222],[146,239],[115,285],[-3,289]];
const WING_R=[[366,135],[391,118],[418,89],[443,46],[597,45],[595,291],[482,279],[464,242],[443,215],[426,190],[409,165],[393,148]];
const geom={width:590,height:364,hinges:[[177,173],[413,165]]};
function wing(ctx,img,extent,clock,i,motion) {
  const [x,y]=geom.hinges[i], dir=i?1:-1;
  const flutter=motion?Math.sin(clock*22+(i*.7))*.047:0;
  ctx.save();ctx.translate(x,y);
  ctx.rotate(dir*((1-extent)*.31+flutter*.40));
  ctx.scale(.11+extent*(.89+flutter),.77+.23*extent+flutter*.85);
  ctx.translate(-x,-y);
  path(ctx,i?WING_R:WING_L);ctx.clip();ctx.drawImage(img,0,0,geom.width,geom.height);ctx.restore();
}
function beetle(ctx,img,b,e,g,clock,moving){
  if(!has(img)||b.alpha<.009)return false;
  const sc=b.size/geom.width;
  ctx.save();
  ctx.translate(b.x,b.y);ctx.scale(sc,sc*.91);
  ctx.translate(-geom.width/2,-geom.height);
  ctx.globalAlpha*=b.alpha;
  wing(ctx,img,b.wings,clock,0,moving);wing(ctx,img,b.wings,clock,1,moving);
  ctx.save();path(ctx,BODY);ctx.clip();ctx.drawImage(img,0,0,geom.width,geom.height);ctx.restore();
  ctx.restore();
  return true;
}
function reflection(ctx,img,b,g,clock,moving){
  if(!has(img)||b.alpha<.01)return;
  const sh=b.shadowY+g.pad.ry*.13;
  const sz=b.size*(.44+b.wings*.23);
  ctx.save();
  ctx.globalAlpha=.22*b.alpha;
  ctx.translate(b.x,sh+4);ctx.scale(1,-.16);
  ctx.drawImage(img,-sz/2,-sz*.617,sz,sz*.617);
  ctx.restore();
  contactShadow(ctx,b.x,sh,b.size*(.31+b.wings*.18),g.size*(.037+b.wings*.016),.48*b.alpha);
  if(b.wings>.45&&moving&&clock){
    for(let i=0;i<2;i++) {
      const dx=(i?1:-1)*(b.size*.21+Math.sin(clock*7+i)*b.size*.011);
      contactShadow(ctx,b.x+dx,sh+2,b.size*.22,g.size*.022,.27*b.alpha);
    }
  }
}
function shellShadow(ctx,s,g) {
  if(s.shell.alpha<.01)return;
  contactShadow(ctx,s.shell.x,mix(s.shell.y+g.size*.19,g.fall.y,.55),g.size*.25,g.size*.045,.70*s.shell.alpha);
}
function starLanes(ctx,g,l,s,moving) {
  if(!s.story||s.t<7.95||s.t>10.42)return;
  const t=s.t;
  const form=ease((t-7.94)/.43), dive=ease((t-8.42)/.92);
  const vanish=1-ease((t-9.78)/.54);
  [g.left,g.right].forEach((a,i)=>{
    const color=hues[i], blade={x:a.x,y:a.y-g.size*.22};
    const nodes=STAR_ROWS[i].map(([nx,ny],k)=>{
      const p={x:g.x+(nx-.5)*Math.min(g.size*1.78,l.width*.86),y:g.pad.y-(.62-ny)*g.size*1.34};
      return quad(p,{x:mix(p.x,blade.x,.55)+(i?21:-21),y:blade.y-30},blade,
        ease(dive-((k%3)-1)*.025));
    });
    ctx.lineWidth=1.65;ctx.strokeStyle=rgba(color,.61*form*vanish);
    ctx.beginPath();nodes.forEach((v,k)=>k?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.stroke();
    for(let k=0;k<nodes.length;k++){
      const v=nodes[k],r=k===2?6:4.6;
      star(ctx,v,r,color,form*vanish);
    }
    if(t>8.59){
      const f=clamp((t-8.59)/.80);
      drawGlow(ctx,color,blade.x,blade.y,g.size*.26,form*vanish*.47,.03);
      if(moving)ribbon(ctx,nodes[0],{x:blade.x+(i?18:-18),y:blade.y-42},blade,color,3.8,Math.sin(f*Math.PI)*.72);
    }
  });
}
function heroes(ctx,s,e,g,sprites,clock,moving,drawOriginal){
  if(s.heroic<=.002)return {};
  const anchors={};
  ['left','right'].forEach((side,i)=>{
    const a=i?g.right:g.left, rgb=hues[i];
    const pose=playerPose(e,g,side,clock,s.story,s.landing);
    const points=duelPosePoints(pose);
    anchors[side]={...points,pose};
    contactShadow(ctx,pose.x,pose.y+s.landing+2,g.size*.161,g.size*.036,.57*s.heroic);
    if(s.story&&s.t>=9.92&&s.t<10.45) {
      const landing=ease((s.t-9.92)/.53);
      padRings(ctx,a,g.size*(.15+.38*landing),.8*(1-landing),clock);
    }
    const primed=pose.frame===1||e.first===side;
    if(primed||s.story)drawGlow(ctx,rgb,pose.x,pose.y-g.size*.10,g.size*.28,.29*s.heroic,.02);
    if(!paintFrogSprite(ctx,sprites,pose,s.heroic)){
      const img=i?sprites.lunar:sprites.solar;
      if(!art(ctx,img,pose.x,pose.y,g.size*.49,pose.sy,pose.angle,s.heroic,!i))drawOriginal(s.heroic,side,0);
    }
    if(pose.frame===2 && !s.story && moving)bladeStreak(ctx,points,pose,1);
  });
  return anchors;
}

function diveEffects(ctx,d,e,g,moving,front) {
  if(!d)return;
  const ready=e.phase==='window', counter=e.phase==='counter', miss=e.phase==='miss';
  if(!front) {
    contactShadow(ctx,d.shadow.x,d.shadow.y,g.size*mix(.31,.22,d.f),g.size*mix(.08,.043,d.f),
      mix(.30,.73,d.f)*(1-d.b*.72));
    if(ready) {
      const y=d.shadow.y;
      ellipse(ctx,d.shadow.x,y,g.size*.18,g.size*.05,null,rgba(GOLD,.60),2.3);
      if(e.t/e.duration>.70) padRings(ctx,d.shadow,g.size*.45,.45,e.t);
    }
    if((counter&&e.t>=e.contactAt)||(miss&&e.t>=.17)){
      const t=counter?e.t-e.contactAt:e.t-.17;
      const p=ease(t/.45);
      padRings(ctx,d.shadow,g.size*(.23+p*.43),.78*(1-p),t);
    }
    return;
  }
  if(ready){
    star(ctx,d.horn,9,GOLD,.93);
    ellipse(ctx,d.horn.x,d.horn.y,16,16,null,rgba(GOLD,.57),1.6);
  }
  if(counter&&e.t>=e.contactAt) {
    const p=ease((e.t-e.contactAt)/.39);
    if(p<1){
      star(ctx,d.target,7+14*(1-p),GOLD,1-p);
      if(moving)for(const [x,y,v] of sparks.slice(0,12)){
        const k=4+(10+g.size*.19)*p*v;
        const to={x:d.target.x+x*k,y:d.target.y+y*k+5*p};
        ribbon(ctx,d.target,point(d.target,to,.61),to,GOLD,1.8,.66*(1-p));
      }
    }
  }
}

function spell(ctx,s,e,g,l,moving,anchors){
  const ready=e.phase==='window', counter=e.phase==='counter', miss=e.phase==='miss';
  if(!s.story&&e.move==='dive')return;
  const stagedClash=e.diveMoves&&!s.story?crossPlan(g,e.contactAt).point:g.meeting;
  const real=counter&&anchors.left&&anchors.right?bladeIntersection(anchors.left,anchors.right):null;
  const actualMeet=counter?stagedClash:g.meeting;
  if(s.incoming>0&&!counter&&!miss){
    const t=s.incoming, at=quad(s.origin,s.mid,stagedClash,t);
    const rgb=ready?gold:lilac;
    const base=ready? .86 : s.story ? .88 : .40;
    const behind=quad(s.origin,s.mid,stagedClash,Math.max(0,t-.11));
    ribbon(ctx,behind,point(behind,at,.5),at,rgb,ready?5:3,base*.57);
    wave(ctx,at,g.size*(.09+.36*t),rgb,base,.26);
    if(ready){
      const ring=6+(1-s.p)*7;
      star(ctx,at,ring,gold,1);
      const toward=clamp((s.p-.48)/.52);
      const a=point(at,{x:g.left.x+g.size*.048,y:g.meeting.y+9},toward);
      const b=point(at,{x:g.right.x-g.size*.043,y:g.meeting.y+11},toward);
      if(toward>.04){
        ribbon(ctx,a,at,b,gold,2.4,.58*toward);
      }
    }
  }
  if(s.story&&s.t>5.47&&s.t<6.28) {
    const p=ease((s.t-5.47)/.81);
    const hit={x:g.x,y:g.y+g.pad.ry*.21};
    wave(ctx,hit,g.size*(.24+p*1.05),lilac,.80*(1-p),.22);
    if(moving&&p>.02) {
      for(let i=0;i<sparks.length;i++){
        const [dx,dy,v]=sparks[i], x=hit.x+dx*v*g.size*p, y=hit.y+dy*v*g.size*p*.48;
        star(ctx,{x,y},3,lilac,.72*(1-p));
      }
    }
  }
  if(counter||e.first){
    const p=counter?s.p:0, opacity=counter?1-ease((p-.27)/.50):.88;
    [g.left,g.right].forEach((a,i)=>{
      if(!counter && e.first!==(i?'right':'left'))return;
      const contact=i?anchors.right:anchors.left;
      if(contact && (!counter || e.t>=e.contactAt)) {
        const to=counter?actualMeet:g.meeting, c=point(contact.tip,to,.54);
        ribbon(ctx,contact.tip,{x:c.x,y:c.y-9},to,hues[i],4.7,.67*opacity);
      }
    });
  }
  if(counter&&(!e.diveMoves||e.t>=e.contactAt)){
    const p=e.diveMoves?ease((e.t-e.contactAt)/.54):s.returnProgress, recoil=ease((s.p-.60)/.41);
    const q=quad(actualMeet,s.returnMid,s.impact,p);
    const behind=quad(actualMeet,s.returnMid,s.impact,Math.max(0,p-.29));
    ribbon(ctx,behind,point(behind,q,.6),q,pearl,6.8,.57*(1-recoil));
    wave(ctx,q,g.size*(.11+.15*p),pearl,.97*(1-recoil),.29);
    star(ctx,q,8+(1-p)*6,'246,254,255',1-recoil);
    if(real&&e.t<(e.contactAt+.12))star(ctx,real,7+(1-p)*4,'245,251,255',1-p);
    if(e.t>=(e.damageAt??.70)){
      const f=ease((e.t-(e.damageAt??.70))/.43);
      contactShadow(ctx,s.impact.x,s.impact.y,g.size*.16,g.size*.09,.37*(1-f));
      drawGlow(ctx,'255,226,194',s.impact.x,s.impact.y,g.size*(.14+f*.23),.63*(1-f),.04);
      for(const [dx,dy,v] of sparks.slice(0,moving?16:6)){
        const k=10+f*g.size*.27*v;
        star(ctx,{x:s.impact.x+dx*k,y:s.impact.y+dy*k},3.7,gold,1-f);
      }
    }
  }
  if(miss){
    const p=s.p;
    wave(ctx,{x:g.x,y:g.y},g.size*(.23+p*.59),'248,128,203',.64*(1-p),.23);
  }
}

export function drawEclipse(ctx,e,l,sprites,{clock,moving,cache,source,drawOriginal,drawShell,drawTrueFallback}){
  const g=eclipseGeometry(l,source), s=eclipseShot(e,g,{clock,moving,source});
  ctx.save();
  weightedPad(ctx,l,g,s,cache);
  if(s.story&&s.t>5.75&&s.t<9.70){
    const dim=ease((s.t-5.75)/.63)*(1-ease((s.t-8.58)/1.12));
    ctx.fillStyle=rgba('5,10,28',dim*.69);ctx.fillRect(-2,-2,l.width+4,l.height+4);
  }
  // Draw water plane first, then the airborne boss, then the actors on the leaf.
  shellShadow(ctx,s,g);
  const finalFall=e.phase==='counter'&&e.hp===0;
  const b=s.boss, d=finalFall&&e.move==='wave'?null:divePose(e,g,s,clock,moving);
  if(d&&d.alpha>0.01){
    reflection(ctx,sprites.eclipseBoss,{...b,alpha:d.defeated?0:b.alpha*(1-d.alpha)},g,clock,moving);
    diveEffects(ctx,d,e,g,moving,false);
  }else reflection(ctx,sprites.eclipseBoss,b,g,clock,moving);
  drawShell(s.shell.alpha,s.shell);
  crownInWater(ctx,sprites,g,s,clock,moving);
  if(b.alpha>.006){
    const show=d?(d.defeated?0:b.alpha*(1-d.alpha)):b.alpha;
    const rgb=e.phase==='window'?gold:e.enraged?'185,92,252':'145,99,235';
    drawGlow(ctx,rgb,b.x,b.y-b.size*.26,b.size*.63,(e.phase==='window' ? .22 : .39)*show,.03);
    if(show>.009 && !beetle(ctx,sprites.eclipseBoss,{...b,alpha:show},e,g,clock,moving))drawTrueFallback(show,b);
    if(s.story&&s.t>=3.29&&s.t<4.64){
      const pin={x:b.x-b.size*.071,y:b.y-b.size*.50};
      const f=ease((s.t-3.29)/.48)*(1-ease((s.t-4.1)/.54));
      drawGlow(ctx,gold,pin.x,pin.y,b.size*.35,.41*f,.035);
      star(ctx,pin,12,gold,.82*f);
    }
  }
  if(d)paintDiveSprite(ctx,sprites.divingBoss,d);
  const splashAt=d?.defeated ? .86:(e.damageAt??.70)+.25;
  if(finalFall&&e.t>splashAt){
    const f=ease((e.t-splashAt)/.29);
    padRings(ctx,d?.shadow??{x:b.x,y:b.shadowY},g.size*(.30+f*.42),.78*(1-f),clock);
  }
  if(s.original>.005){
    const padDy=s.padKick*g.size*.007;
    drawOriginal(s.original,'left',padDy);
    drawOriginal(s.original,'right',padDy*.54);
  }
  const time=s.t;
  if(s.story&&time>5.62&&time<9.98){
    const a=ease((time-5.62)/.51)*(1-ease((time-9.31)/.67));
    [g.left,g.right].forEach((anchor,i)=>{
      const p={x:anchor.x+(i?7:-7),y:anchor.y-3};
      contactShadow(ctx,p.x,p.y,16,5,a*.47);
      drawSword(ctx,p,g.size*.27,i?.22:-.25,i,a);
      if(time>8.44)drawGlow(ctx,hues[i],p.x,p.y-g.size*.12,g.size*.24,.44*a,.03);
    });
  }
  if(s.story&&time>5.51&&time<6.24&&moving){
    const f=ease((time-5.51)/.73);
    [g.left,g.right].forEach((a,i)=>sparks.slice(0,12).forEach(([dx,dy,v])=>{
      const r=f*g.size*.47*v;
      star(ctx,{x:a.x+dx*r,y:a.y-(.20+.40*f)*g.size+dy*r*.62},2.4,lilac,Math.sin(f*Math.PI)*.65);
    }));
  }
  starLanes(ctx,g,l,s,moving);
  const anchors=heroes(ctx,s,e,g,sprites,clock,moving,drawOriginal);
  spell(ctx,s,e,g,l,moving,anchors);
  if(d)diveEffects(ctx,d,e,g,moving,true);
  ctx.restore();
}
