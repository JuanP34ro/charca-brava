/** A deterministic two-button finale. GameModel owns the campaign, scoring and life count. */
export const STORY_CUES = Object.freeze([
  [0, 'fall'], [2.0, 'crown'], [3.25, 'reveal'], [4.85, 'wave'], [6.25, 'quiet'], [7.95, 'stars'], [9.25, 'rebirth']
]);
export const STORY_DURATION=11.15;
export const WAVE_CLASH=.16;
export const WAVE_FLIGHT=.54;
const TUNING={
  easy:{hits:4,hearts:4,window:1.75,pair:1.02,charge:1.42},
  normal:{hits:5,hearts:4,window:1.45,pair:.88,charge:1.35},
  hard:{hits:6,hearts:3,window:1.18,pair:.74,charge:1.25}
};
export class Eclipse {
  constructor(difficulty, story=true, diveMoves=false) {
    this.settings=TUNING[difficulty]||TUNING.normal;
    this.diveMoves=diveMoves;
    this.visualTime=0;
    this.swings={left:null,right:null};
    this.armedHit=false;
    this.armedMiss=false;
    this.crossSent=false;
    this.entry=0;
    this.maxHp=this.settings.hits;
    this.hp=this.maxHp;
    this.phase=story?'story':'charge';
    this.t=0;
    this.cueIndex=0;
    this.cycle=1;
    this.first='';
    this.firstAt=0;
    this.shown='fall';
  }
  get move(){return this.diveMoves&&this.cycle%3===1?'dive':'wave';}
  get contactAt(){return this.move==='dive'? .20 : WAVE_CLASH;}
  get damageAt(){return this.move==='dive'?this.contactAt:WAVE_CLASH+WAVE_FLIGHT;}
  get enraged() {return this.hp<=Math.floor(this.maxHp/2);}
  get duration(){
    if(this.phase==='story')return STORY_DURATION;
    if(this.phase==='charge')return this.settings.charge + (this.cycle===1?.58:0) - (this.enraged?.17:0);
    if(this.phase==='window')return this.settings.window - (this.enraged?.12:0);
    if(this.phase==='counter')return 1.15;
    if(this.phase==='miss')return .79;
    return Infinity;
  }
  get remaining(){return Math.max(0,this.duration-this.t);}
  open(emit){
    if(this.phase!=='story')return false;
    this.phase='charge';this.t=0;
    emit('eclipseReady');
    return true;
  }
  input(side,emit){
    if(this.diveMoves)return this.animateInput(side,emit);
    if(this.phase!=='window'|| !['left','right'].includes(side))return false;
    if(this.first && this.t-this.firstAt<=this.settings.pair){
      if(this.first===side)return false;
      this.first='';
      this.hp--;
      this.phase='counter';this.t=0;
      emit('eclipseCounter',{side,hp:this.hp});
      return true;
    }
    this.first=side;this.firstAt=this.t;
    emit('eclipseBlade',{side});
    return true;
  }
  swing(side,emit){
    const t=this.visualTime;
    this.swings[side]=t;
    emit('eclipseBlade',{side});
  }
  animateInput(side,emit){
    if(this.phase!=='window'||!['left','right'].includes(side))return false;
    if(this.move==='dive'){
      if(side!=='left'){
        if(this.swings.right===null||this.visualTime-this.swings.right>.55)this.swing(side,emit);
        return false;
      }
      this.swing(side,emit);
      this.beginReturn(emit);
      return true;
    }
    if(this.first&&this.t-this.firstAt<=this.settings.pair){
      if(this.first===side)return false;
      this.swing(side,emit);
      // Start both strokes together for the cross-block after the first one signalled intent.
      this.swings[this.first]=this.visualTime;
      this.beginReturn(emit);
      return true;
    }
    this.first=side;this.firstAt=this.t;
    this.swing(side,emit);return true;
  }
  beginReturn(emit){
    const u=Math.max(0,Math.min(1,this.t/this.duration));
    this.entry=.14+.67*u*u*(3-2*u);
    this.first='';this.phase='counter';this.t=0;this.armedHit=true;this.crossSent=false;
    emit('eclipseGuard',{move:this.move});
  }
  update(dt,emit){
    let budget=dt;
    while(budget>1e-8 && this.phase!=='done'){
      const contactLeft=this.armedHit&&this.phase==='counter'?Math.max(0,this.damageAt-this.t):Infinity;
      const crossLeft=this.diveMoves&&this.phase==='counter'&&this.move==='wave'&&!this.crossSent?
        Math.max(0,this.contactAt-this.t):Infinity;
      const landingLeft=this.armedMiss&&this.phase==='miss'?Math.max(0,.17-this.t):Infinity;
      const step=Math.min(budget,this.remaining,contactLeft,crossLeft,landingLeft);
      this.t+=step;this.visualTime+=step;budget-=step;
      if(this.diveMoves&&this.phase==='counter'&&this.move==='wave'&&!this.crossSent&&this.t>=this.contactAt-1e-8){
        this.crossSent=true;
        emit('eclipseCross');
      }
      if(this.armedHit&&this.phase==='counter'&&this.t>=this.damageAt-1e-8){
        this.armedHit=false;this.hp--;
        emit('eclipseCounter',{hp:this.hp,move:this.move});
        if(budget>1e-8)continue;
      }
      if(this.armedMiss&&this.phase==='miss'&&this.t>=.17-1e-8){
        this.armedMiss=false;
        if(emit('eclipseMiss',{move:'dive'})===false)return;
        if(budget>1e-8)continue;
      }
      if(this.phase==='story'){
        while(this.cueIndex+1<STORY_CUES.length && this.t>=STORY_CUES[this.cueIndex+1][0]-1e-8){
          this.shown=STORY_CUES[++this.cueIndex][1];
          emit('eclipseStory',{cue:this.shown});
        }
      }
      if(this.first&&this.t-this.firstAt>this.settings.pair)this.first='';
      if(this.remaining>1e-8)break;
      if(this.phase==='story'){this.open(emit);continue;}
      this.t=0;
      if(this.phase==='charge'){
        this.phase='window';this.first='';
        emit('eclipseWindow',{cycle:this.cycle});
      } else if(this.phase==='window'){
        this.phase='miss';this.first='';
        if(this.move==='dive')this.armedMiss=true;
        else if(emit('eclipseMiss')===false)return;
      } else if(this.phase==='counter'&&this.hp<=0){
        this.phase='done';
        emit('eclipseWon');
      } else {
        this.phase='charge';this.cycle++;
        emit('eclipseCharge',{cycle:this.cycle});
      }
    }
  }
  snapshot(){
    return {phase:this.phase,t:this.t,duration:this.duration,cue:this.shown,cycle:this.cycle,move:this.move,visualTime:this.visualTime,swings:{...this.swings},contactAt:this.contactAt,damageAt:this.damageAt,crossSent:this.crossSent,armedHit:this.armedHit,entry:this.entry,
      first:this.first,hp:this.hp,maxHp:this.maxHp,enraged:this.enraged};
  }
}
