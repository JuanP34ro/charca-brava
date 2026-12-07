import { NEXT, TRACKS, trackUrl } from './soundtrack.mjs';

/**
 * Charca Brava · música en ordenador.
 * `TrackMusic` reproduce la banda sonora grabada (assets/audio, la misma que en iPhone) con Web Audio:
 * bucles sin costura, fundidos al cambiar de pista y, tras una pausa, sigue donde iba.
 * Si el navegador no sabe leer los .m4a, el juego usa `Music`: la música antigua, generada en directo.
 *
 * Charca Brava · música generada en tiempo real con Web Audio.
 * Un secuenciador con anticipación (lookahead) programa cada semicorchea con
 * precisión de reloj de audio, sin depender de los fotogramas. La canción crece
 * con la partida: oleada 1 solo bombo y arpegio; luego entran melodía, platillos,
 * caja y bajo más movido. El jefe tiene tema propio, más rápido en su furia.
 */
const midi = n => 440 * 2 ** ((n - 69) / 12);
/** Ganancia que empieza en silencio: evita chasquidos antes de la primera rampa. */
const quietGain = ctx => { const g = ctx.createGain(); g.gain.value = 0; return g; };

// Re menor: i – VI – III – VII. Jefe: i – VI – iv – V (con la tensión de La mayor).
const SONGS = {
  waves: {
    roots: [38, 34, 41, 36],
    chords: [[62, 65, 69], [62, 65, 70], [60, 65, 69], [60, 64, 67]],
    // [paso, nota, duración en pasos] por compás
    melody: [
      [[0, 69, 3], [4, 72, 2], [6, 74, 3], [10, 72, 2], [12, 69, 4]],
      [[0, 65, 2], [2, 67, 2], [4, 69, 4], [10, 67, 2], [12, 65, 4]],
      [[0, 72, 2], [2, 69, 2], [4, 72, 2], [6, 74, 4], [12, 77, 2], [14, 76, 2]],
      [[0, 74, 4], [4, 72, 2], [6, 69, 2], [8, 67, 5]]
    ]
  },
  boss: {
    roots: [38, 34, 31, 33],
    chords: [[62, 65, 69], [62, 65, 70], [62, 67, 70], [61, 64, 69]],
    melody: [
      [[0, 74, 2], [2, 74, 1], [3, 77, 2], [6, 74, 2], [8, 72, 2], [10, 69, 2], [12, 72, 2], [14, 74, 2]],
      [[0, 77, 3], [4, 74, 2], [6, 70, 2], [8, 74, 4], [12, 77, 3]],
      [[0, 79, 4], [4, 77, 2], [6, 74, 2], [8, 70, 2], [10, 74, 2], [12, 79, 4]],
      [[0, 76, 4], [4, 73, 2], [6, 76, 2], [8, 81, 6]]
    ]
  }
};
const ARP = [0, 2, 1, 3, 2, 1, 0, 2];

export class Music {
  constructor() {
    this.ctx = null; this.bus = null; this.noise = null;
    this.step = 0; this.next = 0; this.playing = false;
  }

  attach(ctx, noise) {
    if (this.ctx === ctx) return;
    this.ctx = ctx; this.noise = noise; this.playing = false; this.next = 0;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18; compressor.ratio.value = 3;
    this.bus = ctx.createGain(); /*bus*/ this.bus.gain.value = 0;
    this.bus.connect(compressor); compressor.connect(ctx.destination);
  }

  /** Llamar en cada fotograma. `mode`: null (silencio), 'waves', 'intro' o 'boss'. */
  tick(mode, { wave = 1, enraged = false } = {}) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (!mode) {
      if (this.playing) { this.bus.gain.setTargetAtTime(0, now, 0.08); this.playing = false; }
      return;
    }
    if (!this.playing) {
      this.playing = true; this.next = now + 0.06;
      this.bus.gain.cancelScheduledValues(now);
      this.bus.gain.setTargetAtTime(0.9, now, 0.15);
    }
    const bpm = mode === 'boss' ? (enraged ? 146 : 134) : mode === 'intro' ? 70 : 104 + wave * 3;
    const dur = 60 / bpm / 4;
    if (this.next < now - 0.2) this.next = now + 0.02; // tras un parón, sin ráfagas
    while (this.next < now + 0.14) {
      this.play(mode, this.step, this.next, dur, wave, enraged);
      this.next += dur; this.step++;
    }
  }

  reset() { this.step = 0; }

  play(mode, step, t, dur, wave, enraged) {
    const s = step % 16, bar = Math.floor(step / 16) % 4;
    if (mode === 'intro') {
      // Tambores lentos y un bajo grave que anuncia al jefe.
      if (s % 4 === 0) this.kick(t, 0.11, 90);
      if (s === 0) this.voice(midi(26), t, dur * 14, 0.05, 'sawtooth', { filter: 260 });
      if (s === 12) this.voice(midi(27), t, dur * 4, 0.035, 'sawtooth', { filter: 300 });
      return;
    }
    const song = mode === 'boss' ? SONGS.boss : SONGS.waves;
    const level = mode === 'boss' ? 6 : wave;
    const root = song.roots[bar], chord = song.chords[bar];

    // Batería
    const four = mode === 'boss' || level >= 5;
    if (s % (four ? 4 : 8) === 0 || (level >= 3 && s === 10 && !four)) this.kick(t, mode === 'boss' ? 0.09 : 0.075);
    if (level >= 4 && (s === 4 || s === 12)) this.snare(t, mode === 'boss' ? 0.032 : 0.024);
    if (enraged && s === 14) this.snare(t, 0.018);
    if (level >= 2 && s % 4 === 2) this.hat(t, 0.014, s === 14 && level >= 4);
    if (level >= 5 && s % 2 === 1) this.hat(t, 0.006, false);

    // Bajo
    const bassType = mode === 'boss' ? 'sawtooth' : 'triangle';
    const bassVol = mode === 'boss' ? 0.04 : 0.05;
    if (level >= 4) {
      if (s % 2 === 0) this.voice(midi(root + (s % 8 === 6 ? 12 : 0)), t, dur * 1.7, bassVol, bassType, { filter: 700 });
    } else if (s === 0 || s === 8 || (level >= 2 && s === 14)) {
      this.voice(midi(root), t, dur * (s === 14 ? 2 : 5), bassVol, bassType, { filter: 600 });
    }

    // Arpegio
    const tones = [...chord, chord[0] + 12];
    if (level >= 3 || s % 2 === 0) {
      const n = tones[ARP[s % 8]] + (mode === 'boss' ? 12 : 0);
      this.voice(midi(n), t, dur * 0.9, mode === 'boss' ? 0.011 : 0.013, 'triangle', { attack: 0.004 });
    }

    // Melodía (desde la oleada 2) con un eco suave
    if (level >= 2) {
      for (const [at, note, len] of song.melody[bar]) {
        if (at !== s) continue;
        const vol = mode === 'boss' ? 0.02 : 0.017;
        this.voice(midi(note), t, dur * len * 0.95, vol, 'square', { filter: 2400, vibrato: true });
        this.voice(midi(note), t + dur * 3, dur * len * 0.8, vol * 0.3, 'square', { filter: 1600 });
      }
    }
  }

  voice(freq, t, length, volume, type, { filter = 0, attack = 0.012, vibrato = false } = {}) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator(), gain = quietGain(ctx);
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    let node = osc;
    if (filter) {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; f.Q.value = 0.7;
      osc.connect(f); node = f;
    }
    if (vibrato && length > 0.25) {
      const lfo = ctx.createOscillator(), depth = quietGain(ctx);
      lfo.frequency.value = 5.5; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(freq * 0.008, t + length);
      lfo.connect(depth); depth.connect(osc.frequency); lfo.start(t); lfo.stop(t + length + 0.05);
    }
    // Solo rampas simples: Safari no siempre encadena bien setTargetAtTime.
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + attack);
    gain.gain.exponentialRampToValueAtTime(volume * 0.55, t + Math.max(attack + 0.01, length * 0.7));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length + 0.05);
    node.connect(gain); gain.connect(this.bus);
    osc.start(t); osc.stop(t + length + 0.08);
  }

  kick(t, volume, top = 150) {
    const ctx = this.ctx, osc = ctx.createOscillator(), gain = quietGain(ctx);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(top, t); osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(volume, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(gain); gain.connect(this.bus); osc.start(t); osc.stop(t + 0.25);
  }

  noiseHit(t, volume, type, frequency, length, q = 0.8) {
    if (!this.noise) return;
    const ctx = this.ctx, src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = quietGain(ctx);
    src.buffer = this.noise; filter.type = type; filter.frequency.value = frequency; filter.Q.value = q;
    gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(volume, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(filter); filter.connect(gain); gain.connect(this.bus);
    src.start(t); src.stop(t + Math.min(length + 0.02, this.noise.duration));
  }

  snare(t, volume) {
    this.noiseHit(t, volume, 'bandpass', 1900, 0.13);
    const ctx = this.ctx, osc = ctx.createOscillator(), gain = quietGain(ctx);
    osc.type = 'triangle'; osc.frequency.setValueAtTime(200, t); osc.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(volume * 0.8, t + 0.003); gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(gain); gain.connect(this.bus); osc.start(t); osc.stop(t + 0.1);
  }

  hat(t, volume, open) {
    this.noiseHit(t, volume, 'highpass', 7200, open ? 0.13 : 0.035, 0.5);
  }
}

const FADE_SWITCH = 0.35, FADE_SILENCE = 0.12, FADE_IN = 0.04;

export class TrackMusic {
  constructor(fetchBytes = url => fetch(url).then(response => {
    if (!response.ok) throw Error('Sin música: ' + response.status);
    return response.arrayBuffer();
  })) {
    this.fetchBytes = fetchBytes;
    this.ctx = null; this.bus = null;
    this.buffers = new Map(); this.loading = new Map();
    this.failed = false;
    this.playing = null;  // { key, source, gain, t0, duration, loop }
    this.held = null;     // { key, offset }: la pista que calló por una pausa
  }

  attach(ctx) {
    if (this.ctx === ctx) return;
    this.stopNow();
    this.ctx = ctx; this.failed = false; this.held = null;
    this.buffers.clear(); this.loading.clear();
    this.bus = ctx.createGain(); this.bus.gain.value = 1;
    this.bus.connect(ctx.destination);
  }

  /** Descarga y descodifica una pista (una sola vez). */
  load(key) {
    const ctx = this.ctx;
    if (!ctx || this.failed || !Object.hasOwn(TRACKS, key) || this.buffers.has(key) || this.loading.has(key)) return;
    const job = Promise.resolve().then(() => this.fetchBytes(trackUrl(key)))
      // Forma con callbacks: la entienden también los Safari antiguos.
      .then(bytes => new Promise((resolve, reject) => { ctx.decodeAudioData(bytes, resolve, reject)?.catch?.(() => {}); }))
      .then(buffer => { if (this.ctx === ctx) this.buffers.set(key, buffer); },
        () => { if (this.ctx === ctx) this.failed = true; })
      .finally(() => { if (this.loading.get(key) === job) this.loading.delete(key); });
    this.loading.set(key, job);
  }

  position(p = this.playing) {
    if (!p) return 0;
    const t = Math.max(0, this.ctx.currentTime - p.t0);
    return p.loop ? t % p.duration : Math.min(t, p.duration);
  }

  /** Llamar en cada fotograma con la pista que toca (o null: silencio). */
  tick(key) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (key) { this.load(key); for (const next of NEXT[key] || []) this.load(next); }
    if (this.playing?.key === key) return;
    const now = ctx.currentTime;
    if (this.playing) {
      if (!key) this.held = { key: this.playing.key, offset: this.position() };
      this.fade(this.playing, now, key ? FADE_SWITCH : FADE_SILENCE);
      this.playing = null;
    }
    if (!key) return;
    const buffer = this.buffers.get(key);
    if (!buffer) return;  // aún se está descodificando: entra en cuanto esté
    const loop = TRACKS[key].loop, duration = buffer.duration;
    let offset = this.held?.key === key ? this.held.offset : 0;
    this.held = null;
    if (!loop && offset >= duration - 0.05) { this.playing = { key, source: null, gain: null, t0: now - duration, duration, loop }; return; }
    if (loop) offset %= duration;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer; source.loop = loop;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(1, now + FADE_IN);
    source.connect(gain); gain.connect(this.bus);
    source.start(now, offset);
    this.playing = { key, source, gain, t0: now - offset, duration, loop };
    this.evict(key);
  }

  fade(p, now, length) {
    if (!p.source) return;
    try {
      p.gain.gain.cancelScheduledValues(now);
      p.gain.gain.setValueAtTime(p.gain.gain.value, now);
      p.gain.gain.linearRampToValueAtTime(0.0001, now + length);
      p.source.stop(now + length + 0.02);
    } catch {}
  }

  /** Solo se guardan descodificadas la pista que suena, las que pueden venir después y la pausada. */
  evict(key) {
    const keep = new Set([key, ...(NEXT[key] || []), this.held?.key]);
    for (const k of [...this.buffers.keys()]) if (!keep.has(k)) this.buffers.delete(k);
  }

  stopNow() {
    if (this.playing?.source) { try { this.playing.source.stop(); } catch {} }
    this.playing = null;
  }

  /** Partida nueva: la próxima pista empieza desde el principio, aunque sea la misma. */
  reset() {
    if (this.playing && this.ctx) this.fade(this.playing, this.ctx.currentTime, FADE_SILENCE);
    this.playing = null; this.held = null;
  }
}
