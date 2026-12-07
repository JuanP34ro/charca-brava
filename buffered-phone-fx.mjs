import { clips } from './phone-clips.mjs';

export class BufferedPhoneFX {
  constructor(makeContext = () => {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    return Context ? new Context({latencyHint:'interactive'}) : null;
  }, load = async () => {
    const response = await fetch(new URL('./assets/audio/combat-buffer.wav', import.meta.url));
    if (!response.ok) throw Error('Sound data unavailable');
    return response.arrayBuffer();
  }) {
    this.makeContext = makeContext;
    this.load = load;
    this.voices = new Set();
    this.status = 'idle';
    this.context = null;
    this.buffer = null;
    this.resumePending = false;
  }
  prepare() {
    if (this.status !== 'idle') return;
    this.status = 'loading';
    try { this.context = this.makeContext(); } catch {}
    if (!this.context) { this.status = 'fallback'; return; }
    this.context.addEventListener?.('statechange', () => {
      if (this.context.state === 'closed') this.status = 'fallback';
    });
    Promise.resolve().then(this.load).then(bytes => this.context.decodeAudioData(bytes)).then(buffer => {
      this.buffer = buffer;
      if (this.context.state !== 'closed') this.status = 'loaded';
    }, () => { this.status = 'fallback'; });
  }
  activate() {
    this.prepare();
    const context = this.context;
    if (!context || this.status === 'fallback' || context.state === 'running' || this.resumePending) return;
    this.resumePending = true;
    const finish = () => { this.resumePending = false; };
    try { Promise.resolve(context.resume()).then(finish, finish); }
    catch { finish(); }
  }
  play(kind) {
    const context = this.context;
    if (this.status !== 'loaded' || context.state !== 'running' || !Object.hasOwn(clips, kind)) return false;
    const [offset,length] = clips[kind];
    const source = context.createBufferSource();
    if (this.voices.size >= 4) {
      const oldest = this.voices.values().next().value;
      this.voices.delete(oldest);
      try { oldest.stop(); } catch {}
      oldest.disconnect();
    }
    source.buffer = this.buffer;
    source.connect(context.destination);
    source.onended = () => { this.voices.delete(source); source.disconnect(); };
    this.voices.add(source);
    source.start(0,offset,length);
    return true;
  }
  stop() {
    for (const source of this.voices) {
      try { source.stop(); } catch {}
      source.disconnect();
    }
    this.voices.clear();
  }
}
