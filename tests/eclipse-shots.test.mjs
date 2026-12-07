import test from 'node:test';
import assert from 'node:assert/strict';
import { eclipseGeometry,eclipseShot,quad } from '../eclipse-shots.mjs';
import { makePondStage,padRadius } from '../pond-depth.mjs';
const eps=.002;
const dims=(width,height)=>{
 const size=Math.min(width*.64,(height-298)*.72,420);
 const l={width,height,size,x:width/2,y:height*.50};
 l.eclipsePad={x:width/2,y:height*.537,rx:height/1024*1536*.189,ry:height*.084};
 l.frogAnchors=makePondStage(l,l.eclipsePad).frogAnchors;
 return l;
};
const story=t=>({phase:'story',t,duration:11.15,hp:5});
for(const [w,h] of [[320,568],[375,667],[390,844],[430,926]])test('portrait '+w+' × '+h+': land, water plane, and first return line up',()=>{
 const l=dims(w,h);
 const source={x:w*.23,y:l.y-49},g=eclipseGeometry(l,source);
 const a=eclipseShot(story(0),g,{source});
 assert.deepEqual({x:a.shell.x,y:a.shell.y},source);
 assert.ok(padRadius(l.eclipsePad,g.fall.x,g.fall.y)<.9);
 const crown=eclipseShot(story(2.78),g,{source}).crown;
 assert.ok(crown.x>=17 && crown.x<=w-17);
 assert.ok(Math.abs(crown.y-g.crown.y)<4);
 const open=eclipseShot(story(4.5),g,{source});
 assert.ok(open.boss.wings>.90 && open.boss.shadowY>open.boss.y+22);
 assert.ok(Math.abs(open.boss.x-g.x)<.17*w);
 const empty=eclipseShot(story(7.15),g,{source});
 assert.ok(empty.original<eps&&empty.heroic<eps);
 const reborn=eclipseShot(story(10.98),g,{source});
 assert.ok(reborn.heroic>.998 && reborn.landing<eps);
 assert.ok(padRadius(l.eclipsePad,g.left.x,g.left.y)<1);
 assert.ok(padRadius(l.eclipsePad,g.right.x,g.right.y)<1);
 const fight=eclipseShot({phase:'window',t:1.425,duration:1.45,hp:5},g,{source});
 assert.equal(fight.hue,'gold');
 assert.ok(Math.abs(reborn.boss.y-fight.boss.y)<eps);
 assert.ok(Math.abs(reborn.camera.zoom-1)<.021);
 const incoming=quad(fight.origin,fight.mid,g.meeting,fight.incoming);
 assert.ok(Math.hypot(incoming.x-g.meeting.x,incoming.y-g.meeting.y)<l.size*.035);
 const counter=eclipseShot({phase:'counter',t:.76,duration:1.15,hp:4},g,{source});
 assert.equal(counter.returnProgress,1);
 assert.deepEqual(quad(g.meeting,counter.returnMid,counter.impact,counter.returnProgress),counter.impact);
});
test('reduced motion retains launch, landing and gold cue without camera travel',()=>{
 const g=eclipseGeometry(dims(390,844));
 for(let t=0;t<11;t+=.2){
  const shot=eclipseShot(story(t),g,{moving:false});
  assert.equal(shot.camera.zoom,1);
  assert.equal(shot.padKick,0);
  assert.equal(shot.landing,0);
 }
 const w=eclipseShot({phase:'window',t:.6,duration:1.45,hp:5},g,{moving:false});
 assert.equal(w.hue,'gold');
});
