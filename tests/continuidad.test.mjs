import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { GameModel } from '../core.mjs';
import { bossScreenPosition } from '../combat-visuals.mjs';
import { STRIKE_CONTACT } from '../sword-timing.mjs';
import { waveSword } from '../frog-animation.mjs';
import { makePondStage,padRadius } from '../pond-depth.mjs';
import { eclipseGeometry,eclipseShot } from '../eclipse-shots.mjs';
import { crossPlan,divePose,playerPose,duelPosePoints,bladeIntersection } from '../duel-actors.mjs';
const go=(g,duration)=>{ for(let t=0;t<duration-1e-8;t+=.026)g.update(Math.min(.026,duration-t)); };
function layout(width,height){
 const arena=height-298,l={width,height,x:width/2,y:130+arena*.54,size:Math.min(width*.64,arena*.72,420),top:130,bossTop:height<650?196:264};
 l.eclipsePad={x:l.x,y:height*.537,rx:height/1024*1536*.189,ry:height*.084};
 l.frogAnchors=makePondStage(l,l.eclipsePad).frogAnchors;
 l.royalBlade=Object.fromEntries(['left','right'].map(s=>[s,waveSword(s,l,STRIKE_CONTACT,{powerLevel:3})]));
 return l;
}
function begin(){
 const g=new GameModel({timedWaves:true,finale:true,diveMoves:true,weightedDuel:true,random:()=>.54});
 g.start();g.beginBoss();g.boss.phase='vulnerable';g.boss.phaseTime=.19;g.boss.phaseDuration=1.5;g.boss.hp=1;g.drainEvents();
 return g;
}
const code=readFileSync(new URL('../game.mjs',import.meta.url),'utf8');
const handler=code.slice(code.indexOf('function handleEvents()'),code.indexOf('function countUp('));
function handle(g,l,log){
 const no=()=>{};
 const vars={game:g,scene:()=>l,clock:0,bossScreenPosition,eclipseGeometry,triggerTimer:no,ATTACK_DURATION:.52,HURT_DURATION:.60,SUPER_DURATION:.85,
   shake:0,kick:no,freeze:no,width:l.width,height:l.height,lastCombo:0,toastTime:0,chapterTime:0,toastQueue:[],currentFinaleLine:'',
   clearHolds:no,fallen:[],timers:{},moving:()=>false,arenaNote:no,fx:new Proxy({popups:[]},{get(obj,k){return obj[k]??no;}}),
   $(x){return {classList:{remove:no}};},sound:k=>log.push(k),impactAudio:k=>log.push(k)};
 runInNewContext(handler+'\nhandleEvents();',vars);
}
for(const finalStrike of ['sword','croak'])test('render integration: '+finalStrike+' can end the first duel and start Eclipse',()=>{
 const g=begin();
 const l=layout(390,844), log=[];
 if(finalStrike==='sword'){
   g.attack(g.boss.side);go(g,STRIKE_CONTACT-.020);assert.equal(g.boss.hp,1);
   go(g,.03);
 }else{
   assert.ok(g.croak());go(g,.18);assert.equal(g.boss.hp,1);go(g,.02);
 }
 const hit=g.events.find(x=>x.type==='bossHit');
 assert.equal(hit.boss.hp,0);assert.equal(hit.boss.phase,'vulnerable');
 assert.equal(g.boss,null);assert.equal(g.stage,'eclipse');
 assert.doesNotThrow(()=>handle(g,l,log));
 assert.ok(log.includes(finalStrike==='sword'?'plate':'cut'));
 const p=bossScreenPosition(hit.boss,l,0),q=bossScreenPosition(g.eclipseShell,l,0);
 assert.equal(p.x,q.x);assert.equal(p.y,q.y);
 if(finalStrike==='sword')assert.ok(g.eclipseStrike[hit.side]>=STRIKE_CONTACT-1e-8);
 go(g,11.24);
 assert.equal(g.eclipse.phase,'charge');
});
for(const [w,h] of [[320,568],[375,667],[390,844],[430,926]])test('portrait '+w+': grounded cross, continuous miss and a traveling shadow',()=>{
 const l=layout(w,h),g=eclipseGeometry(l),e={phase:'counter',move:'wave',visualTime:.16,t:.16,contactAt:.16,swings:{left:0,right:0}};
 const a=playerPose(e,g,'left',0,false,0),b=playerPose(e,g,'right',0,false,0);
 const point=bladeIntersection(duelPosePoints(a),duelPosePoints(b));
 assert.ok(point);assert.ok(Math.hypot(point.x-crossPlan(g).point.x,point.y-crossPlan(g).point.y)<.01);
 assert.ok(padRadius(l.eclipsePad,a.x,a.y)<1&&padRadius(l.eclipsePad,b.x,b.y)<1);
 const dive=(phase,t)=>{
   const e={phase,t,duration:phase==='window'?1.45:1.15,hp:3,move:'dive',contactAt:.20,entry:.43};
   return divePose(e,g,eclipseShot(e,g,{moving:false}),0,false);
 };
 const pre=dive('window',1.45-1e-5),miss=dive('miss',0);
 assert.ok(Math.hypot(pre.horn.x-miss.horn.x,pre.horn.y-miss.horn.y)<.02);
 const stationary=dive('counter',.20), rebound=dive('counter',.64);
 assert.ok(rebound.shadow.x>stationary.shadow.x+6);
 assert.ok(rebound.shadow.y<stationary.shadow.y-4);
});
test('full campaign on all difficulties: both last-hit routes reach a real victory',()=>{
 for(const difficulty of ['easy','normal','hard'])for(const croak of [false,true]){
  const g=new GameModel({timedWaves:true,finale:true,diveMoves:true,weightedDuel:true,difficulty,random:()=>.53});
  g.start();let method='', rounds=0; const phases=[];
  while(['playing','upgrade'].includes(g.state)&&rounds++<9900){
   if(!phases.includes(g.stage))phases.push(g.stage);
   if(g.state==='upgrade'){g.chooseUpgrade(g.upgradeTier===1?'heal':'damage');continue;}
   if(g.stage==='waves'&&g.energy===100&&g.enemies.some(e=>e.progress>.77))g.croak();
   if(g.stage==='boss'&&croak&&g.boss.hp<=5&&g.energy===100)g.croak();
   if(g.eclipse?.phase==='window'){g.attack('left');if(g.eclipse.move==='wave')g.attack('right');}
   else if(!g.eclipse&&!g.pendingBossCroak){for(const s of ['left','right'])if(g.readyOn(s))g.attack(s);}
   g.update(.016);
   for(const e of g.drainEvents())if(e.type==='bossHit'&&e.hp===0)method=e.superAttack?'croak':'sword';
  }
  assert.deepEqual(phases,['waves','boss','eclipse']);
  assert.equal(method,croak?'croak':'sword');
  assert.equal(g.state,'won',difficulty);
 }
});
