import { GOLD, playerPose, victoryPose, duelPosePoints, bladeIntersection, crossPlan, divePose, paintFrogSprite, paintDiveSprite, bladeStreak } from './duel-actors.mjs?v=duelo-11';
import { DIVE_RIG, STORY_RIG } from './duel-rig.mjs?v=duelo-11';
import { drawGlow as glowUnsafe, drawTinted } from './fx.mjs?v=blade-1';
import { computeFrogPose } from './frog-animation.mjs?v=vivo-1';
import { eclipseGeometry, eclipseShot, clamp, ease, mix, quad, point } from './eclipse-shots.mjs';
import { silhouette, starLines, COLORS } from './boss-fx.mjs?v=duelo-11';
export { eclipseGeometry, eclipseShot };

function drawGlow(ctx,...args){ctx.save();glowUnsafe(ctx,...args);ctx.restore();}

const TAU=Math.PI*2;
const gold='255,219,131', lilac='213,157,255', pearl='172,244,255';
const hues=['255,191,91','105,224,255'];
const STAR_ROWS=[[[.21,.19],[.32,.23],[.25,.33],[.38,.35]],[[.78,.17],[.68,.22],[.74,.29],[.57,.35]]];
const sparks=Array.from({length:18},(_,i)=>[Math.cos(i*6.79),Math.sin(i*6.79),.24+(i*17%19)/26]);
const has=i=>i?.naturalWidth>0;
const POSE_SPRITES={hurt:'eclipseHurt',rebirth:'eclipseRebirth'};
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
const EYES=[[239,211],[306,212]];
const HORN=[[258,170],[247,128],[250,82],[266,36],[295,6]];
const RIM=[[-4,-6],[4,-6]];
const RIG={width:geom.width,height:geom.height,unit:1,hinges:geom.hinges,body:BODY,wingL:WING_L,wingR:WING_R,eyes:EYES,horn:HORN};
/**
 * Poses dibujadas de la Forma Eclipse (tools/montar_zumbon.py): misma escala que eclipse-beetle.webp con
 * `unit` px por px del original, pies abajo y cuerpo centrado. Las alas son lo que queda fuera de `body`
 * a cada lado, y giran en `hinges` igual que las del dibujo de siempre.
 */
export const BOSS_RIGS=Object.freeze({
  hurt:{width:960,height:642,unit:1.5,hinges:[[328,292],[612,290]],
    body:[[135,642],[126,600],[128,565],[150,535],[180,510],[215,480],[232,450],[244,420],[250,390],[268,350],[300,318],[330,300],[338,262],[330,232],[284,210],[264,180],[268,150],[272,100],[316,34],[392,-6],[452,-6],[500,74],[560,82],[618,142],[656,192],[642,230],[596,242],[592,296],[612,306],[652,324],[680,360],[705,400],[718,430],[735,470],[760,495],[800,530],[825,565],[830,600],[825,642]],
    eyes:[],horn:[[330,225],[285,170],[282,110],[310,55],[370,18],[432,6]]},
  rebirth:{width:978,height:638,unit:1.5,hinges:[[302,262],[668,262]],
    body:[[250,638],[255,600],[300,566],[322,520],[344,470],[358,452],[320,468],[268,464],[240,451],[216,444],[196,426],[184,394],[184,362],[196,338],[218,320],[242,315],[262,326],[284,338],[296,326],[298,292],[312,262],[326,240],[306,200],[300,157],[314,90],[352,26],[420,-6],[505,-6],[520,76],[584,106],[594,150],[600,205],[614,238],[648,258],[672,280],[684,318],[700,320],[724,312],[752,322],[778,340],[798,368],[792,402],[778,434],[754,452],[700,458],[660,468],[612,476],[614,482],[640,520],[674,568],[712,610],[718,638]],
    eyes:[[422,274],[525,274]],horn:[[350,232],[316,180],[318,110],[350,55],[410,18],[490,6]]}
});
/** Cuánto dura cada pose: golpeado tras cada contraataque que no es el último; rugiendo al renacer en la historia. */
export const BOSS_POSE_TIMES=Object.freeze({hurt:{wave:.42,dive:.85,fade:.14},rebirth:{from:3.2,to:7}});
/** Qué pose dibujada toca ahora (`k`, de 0 a 1, cuánto se ve sobre el dibujo de siempre) o null. */
export function bossPose(e,s){
  const T=BOSS_POSE_TIMES;
  if(s?.story)return s.t>=T.rebirth.from&&s.t<T.rebirth.to?{key:'rebirth',k:1}:null;
  if(e?.phase!=='counter'||!(e.hp>0)||!Number.isFinite(e.damageAt)||e.t<e.damageAt)return null;
  const len=e.move==='dive'?T.hurt.dive:T.hurt.wave, u=e.t-e.damageAt;
  if(u>=len)return null;
  return {key:'hurt',k:1-ease((u-(len-T.hurt.fade))/T.hurt.fade)};
}
function trace(ctx,points){
  ctx.moveTo(points[0][0],points[0][1]);
  for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);
  ctx.closePath();
}
/** Recorte de un ala: el polígono medido o, en las poses nuevas, lo que queda fuera del cuerpo a ese lado. */
function wingClip(ctx,rig,i){
  if(rig.wingL){path(ctx,i?rig.wingR:rig.wingL);ctx.clip();return;}
  const cx=(rig.hinges[0][0]+rig.hinges[1][0])/2, W=rig.width, H=rig.height;
  ctx.beginPath();if(i)ctx.rect(cx,-H,W*2,H*3);else ctx.rect(-W,-H,W+cx,H*3);ctx.clip();
  ctx.beginPath();ctx.rect(-W,-H,W*3,H*3);trace(ctx,rig.body);ctx.clip('evenodd');
}
/** Una parte del dibujo, ya recortada: contorno de luz detrás, dibujo y destello encima. */
function part(ctx,img,look,rig=RIG){
  const a=ctx.globalAlpha;
  if(look?.rimA>.01){
    const sil=silhouette(img,look.rim);
    if(sil){ctx.globalAlpha=a*clamp(look.rimA);for(const [ox,oy] of RIM)ctx.drawImage(sil,ox*rig.unit,oy*rig.unit,rig.width,rig.height);ctx.globalAlpha=a;}
  }
  ctx.drawImage(img,0,0,rig.width,rig.height);
  if(look?.flash>.01){
    const sil=silhouette(img,look.flashRgb);
    if(sil){ctx.globalAlpha=a*clamp(look.flash);ctx.drawImage(sil,0,0,rig.width,rig.height);ctx.globalAlpha=a;}
  }
}
function wing(ctx,img,extent,clock,i,look,phase=0,ghost=false,rig=RIG) {
  const [x,y]=rig.hinges[i], dir=i?1:-1;
  const hz=look?.flap||0;
  const flap=hz?Math.sin(clock*hz*TAU+i*.5+phase):0;
  ctx.save();ctx.translate(x,y);
  ctx.rotate(dir*((1-extent)*.31-flap*.13*extent));
  ctx.scale(.11+extent*(.89+flap*.05),.77+.23*extent+flap*.14*extent);
  ctx.translate(-x,-y);
  wingClip(ctx,rig,i);
  if(ghost)ctx.drawImage(img,0,0,rig.width,rig.height);
  else part(ctx,img,look,rig);
  ctx.restore();
}
function hornGlint(ctx,clock,look,base=1,rig=RIG){
  const horn=rig.horn, u=rig.unit;
  if(!horn?.length)return;
  const cycle=2.8,q=((clock%cycle)/.38);
  ctx.save();ctx.globalCompositeOperation='lighter';
  if(q<1){
    const f=q*(horn.length-1),k=Math.min(horn.length-2,Math.floor(f)),v=f-k;
    const x=mix(horn[k][0],horn[k+1][0],v),y=mix(horn[k][1],horn[k+1][1],v);
    glowUnsafe(ctx,'255,240,190',x,y,26*u,.9*base*Math.sin(q*Math.PI),.3);
  }
  if(look.ting>.02){
    const [x,y]=horn[horn.length-1];
    ctx.globalAlpha=1;
    glowUnsafe(ctx,COLORS.gold,x,y,70*look.ting*u,look.ting*base,.25);
    starLines(ctx,x,y,90*look.ting*u,7*u,'rgba(255,250,225,'+clamp(look.ting*base)+')');
  }
  ctx.restore();
}
function beetle(ctx,img,b,e,g,clock,moving,look,rig=RIG){
  if(!has(img)||b.alpha<.009)return false;
  look=look||{flap:moving?5.5:0,dx:0,dy:0,rot:0,sx:1,sy:1,rimA:0,flash:0,eyeA:.5,eye:COLORS.gold,ting:0};
  const sc=b.size/geom.width/rig.unit, u=rig.unit;
  ctx.save();
  ctx.translate(b.x+look.dx,b.y+look.dy);ctx.rotate(look.rot);ctx.scale(sc*look.sx,sc*.91*look.sy);
  ctx.translate(-rig.width/2,-rig.height);
  ctx.globalAlpha*=b.alpha;
  const base=ctx.globalAlpha;
  if(look.flap&&b.wings>.3){
    // Estela del aleteo: dos alas fantasma desfasadas dan sensación de velocidad.
    ctx.globalAlpha=base*.22;
    for(const ph of [-1.15,1.15]){wing(ctx,img,b.wings,clock,0,look,ph,true,rig);wing(ctx,img,b.wings,clock,1,look,ph,true,rig);}
    ctx.globalAlpha=base;
  }
  wing(ctx,img,b.wings,clock,0,look,0,false,rig);wing(ctx,img,b.wings,clock,1,look,0,false,rig);
  ctx.save();path(ctx,rig.body);ctx.clip();part(ctx,img,look,rig);ctx.restore();
  // Ojos encendidos
  if(look.eyeA>.02&&rig.eyes.length){
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(const [x,y] of rig.eyes){glowUnsafe(ctx,look.eye,x,y,30*u,base*look.eyeA*.8,.25);glowUnsafe(ctx,'255,255,235',x,y,9*u,base*look.eyeA*.9,.5);}
    ctx.restore();
  }
  if(moving)hornGlint(ctx,clock,look,base,rig);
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
function starLanes(ctx,g,l,s,moving,frogs={}) {
  if(!s.story||s.t<7.95||s.t>10.42)return;
  const t=s.t;
  const form=ease((t-7.94)/.43), dive=ease((t-8.42)/.92);
  const vanish=1-ease((t-9.78)/.54);
  [g.left,g.right].forEach((a,i)=>{
    const color=hues[i], frog=frogs[i?'right':'left'];
    const blade=frog?frog.chest:{x:a.x,y:a.y-g.size*.22};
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
/** Historia del Eclipse (segundos): la onda derriba a las ranas y quedan tumbadas a oscuras. Al salir el sol
 *  y la luna se ponen de rodillas y miran la luz; la luz las eleva y las transforma en Solar y Lunar. */
export const STORY_BEATS=Object.freeze({knock:4.85,landed:5.42,call:7.95,kneel:8.05,lift:8.6,transform:9.24});
// Si falta un dibujo de la historia, se usa una pose de frog-actions-v2.png (6: susto, 5: salto).
const STORY_FALLBACK={fallen:6,kneel:6,ascend:5}, ACTION_ANCHOR={5:[.545,.800],6:[.485,.907]};
/** Capa de una rana de la historia: dibujo, opacidad y punto de apoyo (x,y) en pantalla.
 *  La tumbada tiene la cabeza hacia fuera; de rodillas y al elevarse mira a su compañera y a la luz. */
function storyLayer(key,out,S,alpha,x,y,rot=0){
  const R=STORY_RIG[key], mirror=key==='kneel'?out:-out, w=R.size*S, h=w*R.aspect;
  const local=([u,v])=>{const dx=mirror*(u-R.ground[0])*w,dy=(v-R.ground[1])*h;
    return {x:x+dx*Math.cos(rot)-dy*Math.sin(rot),y:y+dx*Math.sin(rot)+dy*Math.cos(rot)};};
  const a=x+mirror*(0-R.ground[0])*w, b=x+mirror*(1-R.ground[0])*w;
  return {key,alpha,x,y,rot,mirror,w,h,chest:local(R.chest),box:{x0:Math.min(a,b),x1:Math.max(a,b)}};
}
export function plainFrogPose(side,l,g,t,moving){
  const B=STORY_BEATS;
  if(t<B.knock||t>B.transform+.45)return null;
  const base=computeFrogPose(side,l,{clock:0});
  const out=side==='left'?-1:1, size=g.size, S=base.drawSize;
  const q=clamp((t-B.knock)/(B.landed-B.knock)), knock=ease(q);
  const kneel=ease((t-B.kneel)/.25), rise=ease((t-B.lift)/(B.transform-B.lift));
  const lying=knock*(1-kneel);
  // Tumbadas a cada lado del centro: la cabeza hacia fuera y los pies sin tocarse.
  const F=STORY_RIG.fallen, rest=g.x+out*((1-F.ground[0])*F.size*S+S*.03);
  // Salen despedidas en arco, casi de pie, y caen de espaldas con un rebote; reducir movimiento lo quita.
  const arc=moving?Math.sin(q*Math.PI)*size*.13:0;
  const bounce=moving&&t>B.landed?Math.abs(Math.sin((t-B.landed)*12))*Math.exp(-(t-B.landed)*7)*size*.035:0;
  const hero=out<0?g.left:g.right;
  const layers=[];
  if(kneel<1)layers.push(storyLayer('fallen',out,S,1-kneel,mix(base.x,rest,knock),base.y-arc-bounce,-out*1.2*(1-knock)));
  if(kneel>0&&rise<1)layers.push(storyLayer('kneel',out,S,kneel*(1-ease(rise/.3)),rest,base.y));
  if(rise>0)layers.push(storyLayer('ascend',out,S,ease(rise/.3),mix(rest,hero.x,.6*rise),base.y-rise*size*.20));
  const main=layers.reduce((a,b)=>b.alpha>a.alpha?b:a), sum=layers.reduce((n,c)=>n+c.alpha,0)||1;
  const chest={x:layers.reduce((n,c)=>n+c.chest.x*c.alpha,0)/sum,y:layers.reduce((n,c)=>n+c.chest.y*c.alpha,0)/sum};
  return {side,out,S,layers,main:main.key,x:main.x,y:main.y,box:main.box,chest,lying,kneel,rise,
    ground:base.y,alpha:1-ease((t-B.transform)/.4)};
}
function plainFrogs(l,g,s,moving){
  if(!s.story)return {};
  return {left:plainFrogPose('left',l,g,s.t,moving),right:plainFrogPose('right',l,g,s.t,moving)};
}
function paintPlainFrog(ctx,sprites,f,t){
  if(!f||f.alpha<.01)return;
  const B=STORY_BEATS, i=f.side==='left'?0:1;
  // Sombra: larga cuando está tumbada, pequeña cuando la luz la eleva.
  contactShadow(ctx,f.lying>.5?f.chest.x:f.x,f.ground+2,f.S*(.24+.2*f.lying)*(1-.45*f.rise),f.S*.045,.55*f.alpha);
  // La luz del sol o de la luna la envuelve: tenue de rodillas, fuerte al elevarse.
  const lit=ease((t-(B.lift-.15))/.25);
  if(lit>.01)drawGlow(ctx,hues[i],f.chest.x,f.chest.y,f.S*(.32+.3*f.rise),(.25+.3*f.rise)*lit*f.alpha,.02);
  for(const c of f.layers){
    if(c.alpha<.01)continue;
    let rgb='12,18,50',amount=0;
    if(c.key==='fallen')amount=.72*clamp((t-B.knock-.25)/.6);
    else if(c.key==='kneel'){rgb=lit>.5?hues[i]:rgb;amount=lit>.5?.35*(lit-.5)*2:.4*(1-lit*2);}
    else{
      const flash=t>B.transform-.25;
      rgb=flash?'255,252,240':hues[i];amount=flash?mix(.75,1,ease((t-B.transform+.25)/.25)):.3+.45*f.rise;
    }
    const img=sprites[c.key];
    ctx.save();ctx.globalAlpha*=f.alpha*c.alpha;ctx.translate(c.x,c.y);ctx.rotate(c.rot);ctx.scale(c.mirror,1);
    if(has(img)){
      const R=STORY_RIG[c.key];
      drawTinted(ctx,img,0,0,img.naturalWidth,img.naturalHeight,-R.ground[0]*c.w,-R.ground[1]*c.h,c.w,c.h,rgb,amount);
    }else if(has(sprites.actions)){
      const img=sprites.actions, frame=STORY_FALLBACK[c.key], cw=img.naturalWidth/4, ch=img.naturalHeight/2, [ax,ay]=ACTION_ANCHOR[frame];
      drawTinted(ctx,img,(frame%4)*cw,Math.floor(frame/4)*ch,cw,ch,-ax*f.S,-ay*f.S,f.S,f.S,rgb,amount);
    }
    ctx.restore();
  }
}
function crescent(ctx,x,y,r,tilt,fill){
  // Luna creciente: el círculo exterior menos otro igual desplazado.
  const d=r*.78, phi=Math.acos(d/(2*r));
  ctx.save();ctx.translate(x,y);ctx.rotate(tilt);ctx.beginPath();
  ctx.arc(0,0,r,phi,2*Math.PI-phi,false);ctx.arc(d,0,r,Math.PI+phi,Math.PI-phi,true);
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.restore();
}
/** El universo responde: el sol (oro) y la luna (azul) del eclipse lanzan su luz a cada rana. */
// Discos de los dibujos del sol y la luna creciente (tools/montar_ambiente.py), en fracción de medio lado.
const SUN_DISC=.564, CRESCENT_R=.98;
function cosmos(ctx,s,g,frogs,sky,clock,moving,sprites){
  const B=STORY_BEATS, t=s.t;
  if(!s.story||!sky||t<B.call||t>B.transform+.35)return;
  const on=ease((t-B.call)/.45)*(1-ease((t-B.transform)/.35));
  const reach=ease((t-8.2)/.5);
  let moon=null, sun=null;
  const sunImg=has(sprites?.cosmosSun)?sprites.cosmosSun:null, moonImg=has(sprites?.cosmosMoon)?sprites.cosmosMoon:null;
  ctx.save();ctx.globalCompositeOperation='lighter';
  [['left',-2.62,gold],['right',-.52,pearl]].forEach(([side,a,rgb],i)=>{
    const f=frogs[side];if(!f)return;
    // El sol sale del eclipse por la izquierda y la luna por la derecha: se separan del disco.
    const out=sky.r*(1.02+.5*ease((t-B.call)/.6));
    const bead={x:sky.x+Math.cos(a)*out,y:sky.y+Math.sin(a)*out};
    const tw=moving?1+.12*Math.sin(clock*9+i*2):1, r=sky.r*.30;
    glowUnsafe(ctx,rgb,bead.x,bead.y,sky.r*(.9+.9*on)*tw,on,.25);
    if(i===0){
      // Sol: disco de oro con rayos largos (el dibujo pintado, si ha cargado, se pone encima).
      glowUnsafe(ctx,'255,250,220',bead.x,bead.y,r*1.6*tw,on,.7);
      if(sunImg)sun={x:bead.x,y:bead.y,r:r*1.3*(moving?1+.04*Math.sin(clock*3):1)};
      else{
        starLines(ctx,bead.x,bead.y,sky.r*1.5*on*tw,8,rgba('255,236,170',.85*on));
        ellipse(ctx,bead.x,bead.y,r*.8,r*.8,rgba('255,236,160',on));
      }
    }else{
      // Luna: halo frío; el creciente se pinta encima, opaco, para que se lea aunque brille todo.
      starLines(ctx,bead.x,bead.y,sky.r*.9*on*tw,4,rgba('200,245,255',.55*on));
      moon={x:bead.x,y:bead.y,r};
    }
    if(reach>.01){
      const to=f.chest, c={x:mix(bead.x,to.x,.25)+f.out*g.size*.32,y:mix(bead.y,to.y,.55)};
      beam(ctx,bead,c,to,Math.max(0,reach-.55),reach,i?hues[1]:hues[0],g.size*.045*(1+.5*f.rise),on);
      if(reach>.98){
        const pulse=moving?.75+.25*Math.sin(clock*11+i):1;
        glowUnsafe(ctx,hues[i],to.x,to.y,g.size*.28*pulse,on*.8,.15);
      }
    }
  });
  ctx.restore();
  if(sun){
    // El sol pintado gira despacio; su disco ocupa SUN_DISC del medio lado del dibujo.
    const d=sun.r*2/SUN_DISC;
    ctx.save();ctx.globalAlpha*=on;ctx.translate(sun.x,sun.y);ctx.rotate(moving?clock*.25:0);
    ctx.drawImage(sunImg,-d/2,-d/2,d,d);ctx.restore();
  }
  if(moon){
    ctx.save();ctx.globalAlpha*=on;
    if(moonImg){
      // La luna pintada, algo mayor que el creciente de código para que se lea como el sol.
      ellipse(ctx,moon.x,moon.y,moon.r*1.4,moon.r*1.4,'rgba(30,48,88,.5)');
      const d=moon.r*1.45*2/CRESCENT_R;
      ctx.translate(moon.x,moon.y);ctx.rotate(-.55);ctx.drawImage(moonImg,-d/2,-d/2,d,d);
    }else{
      ellipse(ctx,moon.x,moon.y,moon.r*1.15,moon.r*1.15,'rgba(30,48,88,.55)');
      crescent(ctx,moon.x,moon.y,moon.r*1.15,-.55,'rgb(236,251,255)');
    }
    ctx.restore();
  }
}
function heroes(ctx,s,e,g,sprites,clock,moving,drawOriginal,won=-1){
  if(s.heroic<=.002)return {};
  const anchors={};
  ['left','right'].forEach((side,i)=>{
    const a=i?g.right:g.left, rgb=hues[i];
    const pose=victoryPose(playerPose(e,g,side,clock,s.story,s.landing),won,g,moving);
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

/** Esfera de energía del eclipse: núcleo oscuro con una corona muy brillante y remolinos de luz. */
function orb(ctx,at,r,rgb,clock,dark=true,alpha=1){
  if(r<=.5||alpha<=.01)return;
  ctx.save();ctx.globalCompositeOperation='lighter';
  glowUnsafe(ctx,rgb,at.x,at.y,r*3.6,.65*alpha,.18);
  glowUnsafe(ctx,rgb,at.x,at.y,r*1.9,alpha,.5);
  ctx.lineCap='round';
  for(let i=0;i<3;i++){
    const a=clock*(6+i*2.3)*(i%2?-1:1)+i*2.1;
    ctx.globalAlpha=.9*alpha;ctx.strokeStyle=rgba(i?rgb:'255,250,235',1);ctx.lineWidth=Math.max(1,r*(i?.15:.09));
    ctx.beginPath();ctx.arc(at.x,at.y,r*(1.05+i*.17),a,a+1.4+i*.3);ctx.stroke();
  }
  if(dark){
    ctx.globalCompositeOperation='source-over';
    const core=ctx.createRadialGradient(at.x,at.y,0,at.x,at.y,r*.62);
    core.addColorStop(0,'rgba(12,3,24,1)');core.addColorStop(.7,'rgba(30,8,52,.92)');core.addColorStop(1,'rgba(60,20,90,0)');
    ctx.globalAlpha=alpha;ctx.fillStyle=core;ctx.beginPath();ctx.arc(at.x,at.y,r*.62,0,TAU);ctx.fill();
    ctx.globalCompositeOperation='lighter';ctx.strokeStyle=rgba('255,248,235',.8*alpha);ctx.lineWidth=Math.max(1,r*.05);
    ctx.beginPath();ctx.arc(at.x,at.y,r*.52,0,TAU);ctx.stroke();
  } else glowUnsafe(ctx,'255,255,250',at.x,at.y,r*.9,alpha,.7);
  ctx.restore();
}
/** Luz y sombra que la energía proyecta sobre el nenúfar. */
function padLight(ctx,at,g,r,rgb,strength){
  if(strength<=.01)return;
  const y=Math.max(at.y+r,g.y-g.size*.02);
  contactShadow(ctx,at.x,y,r*1.4,r*.35,.35*strength);
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(at.x,y);ctx.scale(1,.3);
  glowUnsafe(ctx,rgb,0,0,r*4,.4*strength,.1);ctx.restore();
}
/** Estela gruesa que sigue una curva cuadrática hasta el punto actual. */
function beam(ctx,a,c,b,from,to,rgb,width,alpha){
  if(to-from<.005||alpha<=.01)return;
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';ctx.lineJoin='round';
  const n=10,pts=[];
  for(let i=0;i<=n;i++)pts.push(quad(a,c,b,mix(from,to,i/n)));
  for(const [w,col,al] of [[width*2.2,rgb,.25],[width,rgb,.6],[width*.35,'255,255,245',.95]]){
    ctx.strokeStyle=rgba(col,al*alpha);ctx.lineWidth=w;
    ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
  }
  ctx.restore();
}

function spell(ctx,s,e,g,l,moving,anchors,clock=0){
  const ready=e.phase==='window', counter=e.phase==='counter', miss=e.phase==='miss';
  if(!s.story&&e.move==='dive')return;
  const stagedClash=e.diveMoves&&!s.story?crossPlan(g,e.contactAt).point:g.meeting;
  const real=counter&&anchors.left&&anchors.right?bladeIntersection(anchors.left,anchors.right):null;
  const actualMeet=counter?stagedClash:g.meeting;
  // En la historia, la esfera llega a las ranas justo cuando reciben el golpe (4,85 s) y estalla.
  const storyOrb=s.story?(s.t>=4.35&&s.t<4.9?ease((s.t-4.35)/.5):0):1;
  let orbAt=null;
  if(s.incoming>0&&storyOrb>0&&!counter&&!miss){
    // En la carga, la esfera nace en el cuerno y crece antes de salir.
    let t=s.story?storyOrb:s.incoming,form=1;
    if(!s.story&&e.phase==='charge'){form=ease(s.p/.55);t=s.p<.5?0:(s.p-.5)/.5*.33;}
    const at=quad(s.origin,s.mid,stagedClash,t);orbAt=at;
    const rgb=ready?gold:e.enraged&&!s.story?'255,104,170':lilac;
    const r=g.size*(.05+.1*t)*(.3+.7*form)*(moving?1+.06*Math.sin(clock*17):1);
    padLight(ctx,at,g,r,rgb,t);
    beam(ctx,s.origin,s.mid,stagedClash,Math.max(0,t-.22),t,rgb,r*.9,.55*form);
    orb(ctx,at,r,rgb,clock,true,1);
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
  // Tras la segunda espada, la esfera cae de golpe hasta el cruce: las ranas golpean la energía de Don Zumbón.
  if(counter&&!s.story&&e.move!=='dive'&&e.t<e.contactAt){
    const u=.5-Math.sin(Math.asin(1-2*clamp((e.entry-.14)/.67))/3);
    const k=clamp(e.t/e.contactAt), t=mix(mix(.33,.995,u),1,k*k);
    const at=quad(s.origin,s.mid,stagedClash,t);orbAt=at;
    const r=g.size*(.05+.1*t)*(moving?1+.06*Math.sin(clock*17):1);
    padLight(ctx,at,g,r,gold,t);
    beam(ctx,s.origin,s.mid,stagedClash,Math.max(0,t-.3),t,gold,r*.9,.6);
    orb(ctx,at,r,gold,clock,true,1);
    star(ctx,at,6+7*(1-k),gold,1);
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
        // La primera espada lanza su hilo de luz hacia la esfera del jefe, no hacia la otra rana.
        const to=counter?actualMeet:orbAt||g.meeting, c=point(contact.tip,to,.54);
        ribbon(ctx,contact.tip,{x:c.x,y:c.y-9},to,hues[i],4.7,.67*opacity);
      }
    });
  }
  if(counter&&(!e.diveMoves||e.t>=e.contactAt)){
    const p=e.diveMoves?ease((e.t-e.contactAt)/.54):s.returnProgress, recoil=ease((s.p-.60)/.41);
    const q=quad(actualMeet,s.returnMid,s.impact,p);
    // La onda devuelta: un cometa blanco y dorado con estela gruesa.
    beam(ctx,actualMeet,s.returnMid,s.impact,Math.max(0,p-.5),p,gold,g.size*.07,1-recoil);
    orb(ctx,q,g.size*(.07+.04*p),gold,clock,false,1-recoil);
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

/** Imágenes fantasma y líneas de velocidad del picado. */
function diveBlur(ctx,img,e,g,s,clock,moving,d){
  if(!moving||!has(img)||!d||d.alpha<.05)return;
  const fast=e.phase==='window'||e.phase==='miss'||(e.phase==='counter'&&e.t<e.contactAt+.02);
  if(!fast)return;
  const sil=silhouette(img,e.enraged?'255,110,170':'200,140,255');
  let prev=d;
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let k=1;k<=4;k++){
    const t=e.t-k*.035;
    if(t<0)break;
    const q=divePose({...e,t},g,s,clock,false);
    if(!q)break;
    ctx.globalAlpha=d.alpha*.3*(1-k/5);
    ctx.drawImage(sil,q.horn.x-q.w*DIVE_RIG.horn[0],q.horn.y-q.h*DIVE_RIG.horn[1],q.w,q.h);
    prev=q;
  }
  // Líneas de velocidad en la dirección del movimiento.
  const dx=d.horn.x-prev.horn.x,dy=d.horn.y-prev.horn.y,len=Math.hypot(dx,dy);
  if(len>2){
    const ux=dx/len,uy=dy/len;
    ctx.lineCap='round';
    for(let i=0;i<7;i++){
      const off=(Math.sin(i*12.3+Math.floor(clock*20))*.5)*d.h*.9;
      const along=d.w*(.35+.5*((i*.37)%1));
      const x=d.horn.x-ux*along*.3+(-uy)*off+d.w*.35,y=d.horn.y-uy*along*.3+ux*off-d.h*.4;
      const l=len*(1.5+i%3);
      ctx.globalAlpha=.35*d.alpha;ctx.strokeStyle='rgba(235,225,255,1)';ctx.lineWidth=1.5+i%2;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-ux*l,y-uy*l);ctx.stroke();
    }
  }
  ctx.restore();
}
function paintDive(ctx,img,d,look){
  if(!has(img)||!d||d.alpha<.005)return;
  const x=d.horn.x-d.w*DIVE_RIG.horn[0],y=d.horn.y-d.h*DIVE_RIG.horn[1];
  ctx.save();ctx.globalAlpha*=d.alpha;
  const a=ctx.globalAlpha;
  if(look?.rimA>.01){const sil=silhouette(img,look.rim);if(sil){ctx.globalAlpha=a*clamp(look.rimA);for(const [ox,oy] of RIM)ctx.drawImage(sil,x+ox*.6,y+oy*.6,d.w,d.h);ctx.globalAlpha=a;}}
  ctx.drawImage(img,x,y,d.w,d.h);
  if(look?.flash>.01){const sil=silhouette(img,look.flashRgb);if(sil){ctx.globalAlpha=a*clamp(look.flash);ctx.drawImage(sil,x,y,d.w,d.h);}}
  ctx.restore();
}

export function drawEclipse(ctx,e,l,sprites,{clock,moving,cache,source,drawOriginal,drawShell,drawTrueFallback,director=null}){
  const g=eclipseGeometry(l,source), s=eclipseShot(e,g,{clock,moving,source});
  const view=director?.view||null;
  const ending=Boolean(director?.finisher);
  ctx.save();
  weightedPad(ctx,l,g,s,cache);
  if(view)director.drawSky(ctx,view,clock,sprites?.cosmosSun);
  if(s.story&&s.t>5.75&&s.t<9.70){
    const dim=ease((s.t-5.75)/.63)*(1-ease((s.t-8.58)/1.12));
    ctx.fillStyle=rgba('5,10,28',dim*.69);ctx.fillRect(-2,-2,l.width+4,l.height+4);
  }
  // Draw water plane first, then the airborne boss, then the actors on the leaf.
  shellShadow(ctx,s,g);
  const finalFall=e.phase==='counter'&&e.hp===0;
  const b=ending?{...s.boss,alpha:0}:s.boss, d=ending||(finalFall&&e.move==='wave')?null:divePose(e,g,s,clock,moving);
  const look=view?director.bossLook(e,s,clock):null;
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
    // Golpeado tras cada contraataque y rugiendo al renacer: su dibujo propio encima del de siempre.
    const pose=bossPose(e,s), alt=pose&&has(sprites[POSE_SPRITES[pose.key]])?pose:null;
    if(show>.009){
      let drawn=false;
      if(!alt||alt.k<1)drawn=beetle(ctx,sprites.eclipseBoss,{...b,alpha:show},e,g,clock,moving,look);
      if(alt)drawn=beetle(ctx,sprites[POSE_SPRITES[alt.key]],{...b,alpha:show*alt.k},e,g,clock,moving,look,BOSS_RIGS[alt.key])||drawn;
      if(!drawn)drawTrueFallback(show,b);
    }
    if(s.story&&s.t>=3.29&&s.t<4.64){
      // Destello en la corona (en el dibujo de renacer está casi encima del cuerno).
      const pin=alt?.key==='rebirth'?{x:b.x+b.size*.012,y:b.y-b.size*.52}:{x:b.x-b.size*.071,y:b.y-b.size*.50};
      const f=ease((s.t-3.29)/.48)*(1-ease((s.t-4.1)/.54));
      drawGlow(ctx,gold,pin.x,pin.y,b.size*.35,.41*f,.035);
      star(ctx,pin,12,gold,.82*f);
    }
  }
  if(d){
    diveBlur(ctx,sprites.divingBoss,e,g,s,clock,moving,d);
    if(look)paintDive(ctx,sprites.divingBoss,d,look);
    else paintDiveSprite(ctx,sprites.divingBoss,d);
  }
  if(director&&!ending){
    // Pose del jefe en este fotograma: el golpe final la toma para su caída.
    const img=d&&d.alpha>.5?sprites.divingBoss:sprites.eclipseBoss;
    director.lastBoss=d&&d.alpha>.5?{img,x:d.horn.x+d.w*.5,y:d.horn.y+d.h*.02,w:d.w,h:d.h,dive:d}
      :{img,x:s.boss.x,y:s.boss.y,w:s.boss.size,h:s.boss.size*geom.height/geom.width*.91,dive:null};
  }
  const splashAt=d?.defeated ? .86:(e.damageAt??.70)+.25;
  if(finalFall&&e.t>splashAt&&!ending){
    const f=ease((e.t-splashAt)/.29);
    padRings(ctx,d?.shadow??{x:b.x,y:b.shadowY},g.size*(.30+f*.42),.78*(1-f),clock);
  }
  if(ending)director.drawFinisher(ctx,view,sprites,clock);
  // Las ranas de siempre: de pie hasta la onda; luego derribadas, a oscuras y elevadas por la luz.
  const frogs=plainFrogs(l,g,s,moving);
  if(s.original>.005&&!(s.story&&s.t>=STORY_BEATS.knock)){
    const padDy=s.padKick*g.size*.007;
    drawOriginal(s.original,'left',padDy);
    drawOriginal(s.original,'right',padDy*.54);
  }
  paintPlainFrog(ctx,sprites,frogs.left,s.t);
  paintPlainFrog(ctx,sprites,frogs.right,s.t);
  const time=s.t;
  if(s.story&&time>5.51&&time<6.24&&moving){
    const f=ease((time-5.51)/.73);
    [g.left,g.right].forEach((a,i)=>sparks.slice(0,12).forEach(([dx,dy,v])=>{
      const r=f*g.size*.47*v;
      star(ctx,{x:a.x+dx*r,y:a.y-(.20+.40*f)*g.size+dy*r*.62},2.4,lilac,Math.sin(f*Math.PI)*.65);
    }));
  }
  starLanes(ctx,g,l,s,moving,frogs);
  const sky=view&&director.skyDisc?director.skyDisc(view):{x:g.x,y:s.boss.shadowY-s.boss.altitude-s.boss.size*.34,r:Math.min(g.size*.26,s.boss.size*.19)};
  cosmos(ctx,s,g,frogs,sky,clock,moving,sprites);
  // Los dibujos de Solar y Lunar ya miran hacia arriba, a Don Zumbón.
  const anchors=heroes(ctx,s,e,g,sprites,clock,moving,drawOriginal,ending?director.finisher.t:-1);
  spell(ctx,s,e,g,l,moving,anchors,clock);
  if(d)diveEffects(ctx,d,e,g,moving,true);
  if(view)director.drawFront(ctx,view,clock);
  ctx.restore();
}
