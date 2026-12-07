import { BufferedPhoneFX } from './buffered-phone-fx.mjs';

/** iPhone keeps music in native media playback and preloads combat effects. */
const impactKinds = new Set(['hit','armor','cut','plate','damage','perfect','shield','boss']);
export function prefersPhoneMedia(nav = globalThis.navigator) {
  return /iPhone|iPad|iPod/i.test(nav?.userAgent || '') ||
    (/Mac/i.test(nav?.platform || '') && nav?.maxTouchPoints > 1);
}

export function trackFor(mode, wave = 1, enraged = false) {
  if (mode === 'boss') return enraged ? 'boss-rage' : 'boss';
  if (mode === 'intro') return 'intro';
  return mode === 'waves' ? 'wave-' + Math.max(1, Math.min(6, Math.floor(wave) || 1)) : null;
}

export function setPlaybackSession(nav = globalThis.navigator) {
  // Safari supports this progressively: a rejected setter must not prevent a tap.
  try { if (nav?.audioSession) nav.audioSession.type = 'playback'; } catch {}
}

export class PhoneAudio {
  constructor(makeAudio = () => new Audio(), onState = () => {}, now = () => performance.now(), buffered = new BufferedPhoneFX()) {
    this.makeAudio = makeAudio;
    this.onState = onState;
    this.now = now;
    this.buffered = buffered;
    this.state = 'idle';
    this.music = null;
    this.fx = null;
    this.requested = null;
    this.lastHitAt = -Infinity;
    this.tryId = 0;
    this.cueId = 0;
  }
  setup() {
    if (this.music) return;
    this.music=this.makeAudio();
    this.music.loop=true;
    this.music.preload='auto';
    this.music.playsInline=true;
    this.music.setAttribute?.('playsinline','');
    this.fx=this.makeAudio();
    this.fx.preload='auto';
    this.fx.playsInline=true;
    this.fx.setAttribute?.('playsinline','');
    this.source(this.fx,'fx-ready');
    this.source(this.music,'wave-1');
    this.buffered.prepare();
    // Keep both players stable across taps. On iOS media permission is per element.
    this.music.addEventListener?.('error',()=>{if(this.requested)this.signal('blocked');});
    this.music.addEventListener?.('pause',()=>{
      if(this.requested && this.music.paused && this.state==='ready')this.signal('idle');
    });
  }
  source(el,key) {
    if(el.charcaTrack===key)return;
    el.charcaTrack=key;
    el.src=new URL('./assets/audio/'+key+'.m4a',import.meta.url).href;
  }
  signal(state) {
    if (state===this.state)return;
    this.state=state;
    this.onState(state);
  }
  activate() {
    this.setup();
    this.buffered.activate();
  }
  primeMusic() {
    this.setup();
    const el=this.music,seq=this.tryId;
    if(this.requested)return;
    const loop=el.loop; el.loop=false; this.source(el,'fx-silent');
    const restore=()=>{
      if(seq===this.tryId&&!this.requested){el.pause();el.loop=loop;}
    };
    try{Promise.resolve(el.play()).then(restore,restore);}catch{restore();}
    // A real track may replace this silent clip before the Promise settles.
    el.loop=loop;
  }
  sync(mode,{wave=1,enraged=false}={},retry=false) {
    const key=trackFor(mode,wave,enraged);
    if(!key) {
      if(this.requested) {
        this.requested=null; ++this.tryId;
        this.music?.pause();
      }
      return;
    }
    this.setup();
    if(key===this.requested && !retry)return;
    if(key===this.requested && !this.music.paused && this.state==='ready')return;
    this.requested=key;
    this.source(this.music,key);
    this.music.loop=true;
    const seq=++this.tryId;
    this.signal('starting');
    let promise;
    try{promise=this.music.play();}
    catch{if(seq===this.tryId)this.signal('blocked');return;}
    Promise.resolve(promise).then(
      ()=>{if(seq===this.tryId)this.signal('ready');},
      ()=>{if(seq===this.tryId)this.signal('blocked');}
    );
  }
  cue(kind,{test=false}={}) {
    this.setup();
    if(kind==='swing' && this.now()-this.lastHitAt<95)return;
    if(impactKinds.has(kind)) this.lastHitAt=this.now();
    if (this.buffered.play(kind)) {
      if (test && !this.requested) this.signal('ready');
      return;
    }
    // Never open a new media file on a combat frame while effects are warming.
    // The existing native player is the fallback if Web Audio is unavailable.
    if (!test && this.buffered.status !== 'fallback') return;
    const seq=++this.cueId, session=this.tryId;
    this.source(this.fx,'fx-'+kind);
    try { this.fx.currentTime=0; } catch {}
    let promise;
    try{promise=this.fx.play();}
    catch{if(test)this.signal('blocked');return;}
    Promise.resolve(promise).then(
      ()=>{if(test&&seq===this.cueId&&session===this.tryId&&!this.requested)this.signal('ready');},
      ()=>{if(test&&seq===this.cueId&&session===this.tryId&&!this.requested)this.signal('blocked');}
    );
  }
  stop(reset = false) {
    this.requested=null;++this.tryId;++this.cueId;
    this.music?.pause();this.fx?.pause();this.buffered.stop();
    this.lastHitAt=-Infinity;
    if(reset) {
      try { if(this.music)this.music.currentTime=0; if(this.fx)this.fx.currentTime=0; } catch {}
      this.signal('idle');
    }
  }
}
