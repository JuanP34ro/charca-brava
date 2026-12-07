import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../core.mjs';
import { Eclipse, STORY_CUES, STORY_DURATION } from '../eclipse.mjs';
import { PhoneAudio } from '../phone-audio.mjs';
const go=(g,duration)=>{ for(let t=0;t<duration-1e-8;t+=.05)g.update(Math.min(.05,duration-t)); };
const make=(difficulty='normal')=>{
  const g=new GameModel({timedWaves:true,finale:true,difficulty,random:()=>.468});
  g.start(); g.beginBoss(); g.boss.hp=1; g.hitBoss(1,false);g.defeatBoss();return g;
};
function solve(g){
  let count=0;
  while(g.state==='playing'&&count++<2000){
    if(g.eclipse?.phase==='window'){g.attack('left');g.attack('right');}
    g.update(.055);
  }
  assert.ok(count<2000);
}
test('first boss falls without ending the campaign; seven story beats, no playable attacks',()=>{
  const g=make();
  let events=g.drainEvents();
  assert.equal(g.state,'playing');assert.equal(g.stage,'eclipse');assert.equal(g.bossDefeated,false);
  assert.equal(g.attack('left').accepted,false);
  go(g,STORY_DURATION+.05);
  events=events.concat(g.drainEvents());
  assert.deepEqual(events.filter(x=>x.type==='eclipseStory').map(x=>x.cue),STORY_CUES.map(x=>x[1]));
  assert.equal(events.filter(x=>x.type==='finish').length,0);
  assert.equal(g.eclipse.phase,'charge');
});
test('two different taps during gold; same side, early press, and late chord do not hit',()=>{
 const g=make();
 assert.ok(g.skipEclipseStory());assert.equal(g.skipEclipseStory(),false);
 assert.equal(g.attack('left').accepted,false);
 go(g,2);
 const hp=g.eclipse.hp;
 assert.equal(g.attack('right').accepted,true);
 assert.equal(g.attack('right').accepted,false);
 assert.equal(g.eclipse.hp,hp);
 go(g,.91);
 assert.equal(g.attack('left').accepted,true);
 assert.equal(g.eclipse.hp,hp);
 assert.equal(g.attack('right').accepted,true);
 assert.equal(g.eclipse.hp,hp-1);
 assert.equal(g.eclipse.phase,'counter');
});
test('lose and retry directly in battle, without replay or duplicate score',()=>{
 const g=make();g.lives=1;
 const startScore=g.score;
 g.skipEclipseStory(); const initialLives=g.lives;
 g.update(.05);
 go(g,45);
 assert.equal(g.state,'lost');assert.equal(g.finishReason,'eclipse');
 assert.equal(g.lives,0);
 assert.ok(g.retryEclipse());assert.equal(g.eclipse.phase,'charge');assert.equal(g.lives,initialLives);
 assert.equal(g.score,startScore);
 solve(g);assert.equal(g.state,'won');assert.equal(g.bossDefeated,true);
 assert.equal(g.drainEvents().filter(e=>e.type==='eclipseWon').length,1);
});
test('pause preserves scene and combo windows; practice never becomes a ranked run',()=>{
 const g=make('hard');g.playEclipsePreview();go(g,1.3);
 const snap=g.eclipse.snapshot();g.pause();go(g,15);assert.deepEqual(g.eclipse.snapshot(),snap);
 g.resume();g.skipEclipseStory();go(g,2);g.attack('right');
 const window=g.eclipse.snapshot();g.pause();go(g,8);assert.deepEqual(g.eclipse.snapshot(),window);
 g.resume();g.attack('left');solve(g);
 const win=g.drainEvents().find(e=>e.type==='finish');
 assert.equal(win.practice,true);assert.equal(win.outcome,'won');assert.equal(g.eclipse.hp,0);
});
test('real campaign chain plays from first wave to the winged boss in every difficulty',()=>{
 for(const difficulty of ['easy','normal','hard']){
   const g=new GameModel({timedWaves:true,finale:true,difficulty,random:()=>.53});g.start();
   let i=0;
   while(['playing','upgrade'].includes(g.state)&&!g.eclipse&&i++<8500){
     if(g.state==='upgrade'){g.chooseUpgrade(g.upgradeTier===1?'heal':'damage');continue;}
     if(g.energy===100 && (g.stage==='boss'||g.enemies.some(e=>e.progress>.77)))g.croak();
     for(const side of ['left','right'])if(g.readyOn(side))g.attack(side);
     g.update(.016);
     g.drainEvents();
   }
   assert.equal(g.stage,'eclipse', difficulty+': '+g.state);g.skipEclipseStory();solve(g);
   assert.equal(g.state,'won',difficulty);
 }
});
test('silent practice prime keeps the same prepared Safari music player',async()=>{
 const players=[];
 const m=new PhoneAudio(()=>{const a={paused:true,play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true;}};players.push(a);return a;});
 m.setup();const original=m.music;m.primeMusic();await new Promise(r=>setImmediate(r));
 assert.equal(players.length,2);
 assert.equal(original.paused,true);m.sync('boss',{enraged:true},true);
 await new Promise(r=>setImmediate(r));
 assert.equal(m.music,original);assert.equal(m.music.loop,true);assert.match(m.music.src,/jefe-furia\.m4a$/);
});
