import test from 'node:test';
import assert from 'node:assert/strict';
import { makePondStage } from '../pond-depth.mjs';
import { eclipseGeometry } from '../eclipse-shots.mjs';
import { playerPose,duelPosePoints,victoryPose,FRAME,HURT_END,MISS_HIT,VICTORY_AT } from '../duel-actors.mjs';
import { POSE_RIG } from '../duel-rig.mjs';
// Segunda tanda de dibujos: Solar y Lunar golpeadas cuando fallas y celebrando cuando cae Don Zumbón.
function layout(width,height){
 const arena=height-298,l={width,height,x:width/2,y:130+arena*.54,size:Math.min(width*.64,arena*.72,420),top:130};
 l.eclipsePad={x:l.x,y:height*.537,rx:height/1024*1536*.189,ry:height*.084};
 l.frogAnchors=makePondStage(l,l.eclipsePad).frogAnchors;
 return l;
}
const miss=(move,t)=>({phase:'miss',move,t,visualTime:9+t,duration:.79,swings:{left:null,right:null}});
test('las tiras tienen las seis poses de cada heroína',()=>{
 for(const rig of POSE_RIG){
  assert.equal(rig.length,Object.keys(FRAME).length);
  for(const r of rig)assert.ok(r.foot.every(Number.isFinite)&&r.tip.every(Number.isFinite)&&r.hilt.every(Number.isFinite));
 }
});
for(const [w,h] of [[320,568],[390,844],[430,926]])test('Eclipse '+w+'×'+h+': golpeadas al fallar y victoria al final',()=>{
 const g=eclipseGeometry(layout(w,h));
 for(const side of ['left','right']){
  const out=side==='left'?-1:1, anchor=side==='left'?g.left:g.right;
  // La onda las alcanza enseguida: golpeadas, empujadas hacia fuera; al acabar, recuperación.
  const hurt=playerPose(miss('wave',.24),g,side,0,false,0);
  assert.equal(hurt.frame,FRAME.hurt,'la onda las golpea');
  assert.ok((hurt.x-anchor.x)*out>0,'retroceden hacia fuera');
  assert.equal(playerPose(miss('wave',HURT_END+.05),g,side,0,false,0).frame,FRAME.recover,'se recuperan antes de la guardia');
  // Aunque una de ellas hubiera atacado sola, el golpe se ve igual.
  const swung={...miss('wave',.3),swings:{left:8.95,right:null}};
  assert.equal(playerPose(swung,g,side,0,false,0).frame,FRAME.hurt);
  // Picado: hasta que cae el cuerno siguen en guardia; luego, golpeadas.
  assert.notEqual(playerPose(miss('dive',MISS_HIT.dive-.05),g,side,0,false,0).frame,FRAME.hurt);
  assert.equal(playerPose(miss('dive',MISS_HIT.dive+.1),g,side,0,false,0).frame,FRAME.hurt);
  // Victoria: tras el estallido alzan las armas hacia el cielo, de pie en su sitio.
  const base=playerPose({phase:'done',move:'wave',t:.2,visualTime:12,swings:{left:null,right:null}},g,side,0,false,0);
  assert.equal(victoryPose(base,VICTORY_AT-.01,g,true),base,'antes del estallido no cambia nada');
  const win=victoryPose(base,VICTORY_AT+.6,g,true), p=duelPosePoints(win);
  assert.equal(win.frame,FRAME.victory);
  assert.equal(win.x,anchor.x);assert.equal(win.y,anchor.y);
  assert.ok(p.tip.y<p.hilt.y-g.size*.08,'la espada apunta arriba');
  assert.ok(Math.abs(p.tip.x-p.hilt.x)<.35*(p.hilt.y-p.tip.y),'casi vertical');
  assert.ok(p.tip.y>0,'la punta cabe en la pantalla');
 }
});
