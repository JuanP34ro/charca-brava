import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../core.mjs';
import { eclipseGeometry,eclipseShot } from '../eclipse-shots.mjs';
import { playerPose,duelPosePoints,divePose } from '../duel-actors.mjs';
const go=(g,duration)=>{ for(let t=0;t<duration-1e-8;t+=.05)g.update(Math.min(.05,duration-t)); };
const make=()=>{
  const g=new GameModel({timedWaves:true,finale:true,diveMoves:true,random:()=>.468});
  g.playEclipsePreview();g.skipEclipseStory();return g;
};
test('gold Solar intercept is distinct from a two-sword wave and scores at actual contact',()=>{
 const g=make();g.drainEvents();
 go(g,2);
 assert.equal(g.eclipse.phase,'window');assert.equal(g.eclipse.move,'dive');
 assert.equal(g.readyOn('right'),false);assert.equal(g.attack('right').accepted,false);
 assert.equal(g.attack('left').accepted,true);
 assert.equal(g.eclipse.phase,'counter');
 assert.equal(g.eclipse.hp,5);
 go(g,.19);assert.equal(g.eclipse.hp,5);
 go(g,.011);assert.equal(g.eclipse.hp,4);
 assert.equal(g.drainEvents().filter(e=>e.type==='eclipseCounter'&&e.move==='dive').length,1);
 go(g,2.4);assert.equal(g.eclipse.phase,'window');
 assert.equal(g.eclipse.move,'wave');
 g.attack('right');
 assert.equal(g.eclipse.hp,4);assert.equal(g.eclipse.first,'right');
 assert.equal(g.attack('right').accepted,false);
 g.attack('left');go(g,.16);
 assert.equal(g.eclipse.hp,4);
 assert.ok(g.drainEvents().some(e=>e.type==='eclipseCross'));go(g,.54);
 assert.equal(g.eclipse.hp,3);
});
test('wrong sword causes no hit; a late dive costs a life and the fight continues',()=>{
 const g=make(); const lives=g.lives;go(g,2);
 g.attack('right');go(g,1.49);assert.equal(g.lives,lives);go(g,.14);
 assert.equal(g.eclipse.hp,5);assert.equal(g.lives,lives-1);
 assert.ok(g.eclipse.phase==='miss'||g.eclipse.cycle===2);
});
test('attack frames change from wind-up through contact and recovery; both frogs face inwards',()=>{
 const g=eclipseGeometry({width:390,height:780,x:195,y:424,size:244});
 const times=[.04,.20,.47,.69];
 for(const side of ['left','right']){
  const poses=times.map(t=>playerPose({move:'dive',phase:'counter',visualTime:t,t,swings:{left:0,right:0}},g,side,t,false,0));
  assert.deepEqual(poses.map(p=>p.frame),[1,2,3,0]);
  const {tip,hilt}=duelPosePoints(poses[1]);
  assert.ok(side==='left' ? tip.x>hilt.x : tip.x<hilt.x);
 }
});
for(const [w,h] of [[320,568],[375,667],[390,844],[430,926]])test('picado at '+w+'px: horn and Solar blade meet in the same frame',()=>{
 const g=eclipseGeometry({width:w,height:h,x:w/2,y:h*.52,size:w*.64});
 const e={phase:'counter',t:.20,duration:1.15,move:'dive',contactAt:.20,entry:.43,hp:3,
  visualTime:.20,swings:{left:0,right:null}};
 const a=duelPosePoints(playerPose(e,g,'left',0,false,0)).tip;
 const d=divePose(e,g,eclipseShot(e,g,{moving:false}),0,false);
 assert.ok(Math.hypot(a.x-d.horn.x,a.y-d.horn.y)<1e-8);
 assert.ok(d.shadow.y>d.horn.y);
 assert.ok(d.horn.x>0&&d.horn.x+d.w<=w+2);
});
test('all difficulties can win the cycle with the intended input in every pattern',()=>{
 for(const difficulty of ['easy','normal','hard']){
  const g=new GameModel({timedWaves:true,finale:true,diveMoves:true,difficulty});
  g.playEclipsePreview();g.skipEclipseStory();
  let i=0;
  while(g.state==='playing'&&i++<1500){
   if(g.eclipse.phase==='window'){
    g.attack('left');if(g.eclipse.move==='wave')g.attack('right');
   }
   g.update(.032);
  }
  assert.equal(g.state,'won',difficulty);
 }
});
