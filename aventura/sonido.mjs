// Charca Brava · Aventura — sonido. Efectos sintetizados con Web Audio (sin archivos) y música en bucle
// con un elemento <audio> (en iPhone suena aunque el interruptor esté en silencio solo si Safari lo permite).

const pent = [0, 2, 4, 7, 9];

// Voces del texto: tono, cuánto varía, cómo cae cada sílaba, forma de onda y volumen.
const VOCES = {
  solar: { f: 185, azar: .06, cae: .92, dur: .05, tipo: 'triangle', vol: .05 },
  lunar: { f: 320, azar: .1, cae: 1.04, dur: .035, tipo: 'square', vol: .022 },
  carpa: { f: 120, azar: .04, cae: .85, dur: .08, tipo: 'sine', vol: .07 },
  pecas: { f: 520, azar: .12, cae: 1.06, dur: .03, tipo: 'square', vol: .018 },
  bruma: { f: 460, azar: .05, cae: .96, dur: .045, tipo: 'sine', vol: .04 },
  avispa: { f: 640, azar: .14, cae: 1.1, dur: .04, tipo: 'sawtooth', vol: .016 },
  cartel: { f: 260, azar: .03, cae: 1, dur: .03, tipo: 'square', vol: .016 },
  otro: { f: 300, azar: .05, cae: 1, dur: .04, tipo: 'square', vol: .02 }
};

export function prefiereSesionReproduccion(nav = globalThis.navigator) {
  try { if (nav?.audioSession) nav.audioSession.type = 'playback'; } catch { /* Safari antiguo */ }
}

export class Sonido {
  constructor({ base = './audio/' } = {}) {
    this.base = base;
    this.ctx = null;
    this.activo = true;
    this.pista = null;
    this.audio = null;
    this.ultimo = {};
    this.volMusica = .55;
    this.atenuado = 1;      // la música baja mientras se habla (en Safari de iPhone el volumen no cambia: ver callar)
    this.callada = false;   // un silencio de verdad en los momentos que lo piden
    this.rampa = 0;
  }

  /** Llamar dentro de un toque: crea y despierta el audio. */
  despertar() {
    prefiereSesionReproduccion();
    if (!this.ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = this.activo ? .8 : 0;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      this.master.connect(comp).connect(this.ctx.destination);
      this.ruidoBuf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.ruidoBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state !== 'running') this.ctx.resume?.();
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.loop = true; this.audio.preload = 'auto';
      this.audio.playsInline = true; this.audio.setAttribute('playsinline', '');
      this.audio.volume = this.volMusica;
    }
    if (this.pista && this.activo && !this.callada && this.audio.paused) this.audio.play().catch(() => {});
  }

  alternar(si = !this.activo) {
    this.activo = si;
    if (this.master) this.master.gain.value = si ? .8 : 0;
    if (this.audio) { if (si && this.pista && !this.callada) this.audio.play().catch(() => {}); else this.audio.pause(); }
    return si;
  }

  musica(nombre) {
    if (nombre === this.pista) return;
    this.pista = nombre;
    if (!this.audio) return;
    if (!nombre) { this.audio.pause(); return; }
    this.audio.src = this.base + nombre + '.m4a';
    this.audio.currentTime = 0;
    if (this.activo && !this.callada) this.audio.play().catch(() => {});
  }

  pausarMusica(si) { if (!this.audio) return; if (si) this.audio.pause(); else if (this.activo && this.pista && !this.callada) this.audio.play().catch(() => {}); }

  /** Baja (k < 1) o devuelve (k = 1) la música poco a poco, para que se oiga lo que se dice. */
  atenuar(k) {
    this.atenuado = k;
    if (!this.audio) return;
    clearInterval(this.rampa);
    const a = this.audio, meta = this.volMusica * k;
    this.rampa = setInterval(() => {
      const v = a.volume + (meta - a.volume) * .25;
      a.volume = Math.abs(meta - v) < .01 ? meta : v;
      if (a.volume === meta) clearInterval(this.rampa);
    }, 30);
  }

  /** Silencio: la música se para del todo en un momento que lo pide, y vuelve donde estaba. */
  callar(si) {
    if (this.callada === si) return;
    this.callada = si;
    if (!this.audio) return;
    if (si) this.audio.pause();
    else if (this.activo && this.pista) this.audio.play().catch(() => {});
  }

  // ───────────── síntesis ─────────────
  tono({ f = 440, f2 = f, dur = .15, tipo = 'sine', vol = .3, ataque = .005, t = 0, pan = 0 }) {
    const c = this.ctx; if (!c) return;
    const t0 = c.currentTime + t;
    const o = c.createOscillator(), g = c.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t0); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + ataque); g.gain.exponentialRampToValueAtTime(.0005, t0 + dur);
    let salida = g;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); salida = p; }
    o.connect(g); salida.connect(this.master);
    o.start(t0); o.stop(t0 + dur + .02);
  }

  ruido({ dur = .2, vol = .3, filtro = 'bandpass', f = 1200, f2 = f, q = 1, t = 0, ataque = .004 }) {
    const c = this.ctx; if (!c) return;
    const t0 = c.currentTime + t;
    const s = c.createBufferSource(); s.buffer = this.ruidoBuf; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = filtro; fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t0); if (f2 !== f) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + ataque); g.gain.exponentialRampToValueAtTime(.0005, t0 + dur);
    s.connect(fl).connect(g).connect(this.master);
    s.start(t0, Math.random() * .5); s.stop(t0 + dur + .02);
  }

  nota(semitono, t = 0, dur = .25, vol = .18, tipo = 'triangle') { this.tono({ f: 523.25 * Math.pow(2, semitono / 12), dur, vol, tipo, t }); }

  /**
   * Una nota de la rueda del molino, una octava por debajo de la canción: el golpe de la madera y una voz que
   * entra resbalando (`desliz`) y se queda un poco desafinada (`desafino`, en semitonos). Una copia a 9 céntimos
   * hace que bata, como madera vieja. Más fuerte cuanto más cerca está la rana (`cerca`, de .3 a 1).
   */
  canta({ s, dur = 1.2, desafino = 0, desliz, cerca = 1 }) {
    const c = this.ctx; if (!c) return;
    const t0 = c.currentTime, C4 = 261.63;
    const fin = C4 * Math.pow(2, (s + desafino) / 12), ini = C4 * Math.pow(2, (s + (desliz ?? desafino)) / 12);
    const g = c.createGain(), vol = .16 * cerca;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .05); g.gain.exponentialRampToValueAtTime(.0005, t0 + dur);
    g.connect(this.master);
    for (const [k, a, cents] of [[1, 1, 0], [1, .5, 9], [2, .28, 0], [3, .09, -5]]) {
      const o = c.createOscillator(), og = c.createGain(), d = Math.pow(2, cents / 1200);
      o.type = 'sine';
      o.frequency.setValueAtTime(ini * k * d, t0);
      o.frequency.exponentialRampToValueAtTime(fin * k * d, t0 + .4);
      og.gain.value = a;
      o.connect(og).connect(g);
      o.start(t0); o.stop(t0 + dur + .05);
    }
    this.tono({ f: 150, f2: 70, dur: .12, vol: .22 * cerca });
    this.ruido({ dur: .07, vol: .1 * cerca, filtro: 'lowpass', f: 600 });
  }

  /** Un efecto por evento del núcleo (con un límite para no saturar). */
  evento(e) {
    if (!this.ctx || !this.activo) return;
    const ahora = this.ctx.currentTime;
    if (this.ultimo[e.tipo] && ahora - this.ultimo[e.tipo] < .045) return;
    this.ultimo[e.tipo] = ahora;
    const R = Math.random;
    switch (e.tipo) {
      case 'espada': this.ruido({ dur: .16, vol: .22, f: e.rana === 'solar' ? 900 : 1600, f2: e.rana === 'solar' ? 2600 : 4200, q: 2.5 }); break;
      case 'golpe':
        this.tono({ f: e.fuerte ? 180 : 240, f2: 60, dur: .14, tipo: 'sine', vol: .5 });
        this.ruido({ dur: .08, vol: .3, f: 2400, q: .8 });
        break;
      case 'clanc': this.tono({ f: 1320, dur: .25, tipo: 'square', vol: .08 }); this.tono({ f: 1980, dur: .2, tipo: 'sine', vol: .12 }); break;
      case 'muere': this.tono({ f: 500, f2: 120, dur: .18, vol: .25 }); [12, 16, 19].forEach((s, i) => this.nota(s, .06 + i * .05, .15, .08)); break;
      case 'corte': this.ruido({ dur: .18, vol: .18, filtro: 'highpass', f: 3000, q: .5 }); break;
      case 'carga-lista': this.nota(e.rana === 'solar' ? 19 : 24, 0, .25, .09, 'sine'); this.nota(e.rana === 'solar' ? 26 : 31, .06, .35, .07, 'sine'); break;
      case 'remolino':
        this.ruido({ dur: .4, vol: .26, f: e.rana === 'solar' ? 500 : 900, f2: e.rana === 'solar' ? 2600 : 4200, q: 1.8 });
        this.tono({ f: e.rana === 'solar' ? 220 : 330, f2: e.rana === 'solar' ? 440 : 660, dur: .32, tipo: 'triangle', vol: .12 });
        break;
      case 'voltereta': this.ruido({ dur: .22, vol: .16, filtro: 'lowpass', f: 900, f2: 300 }); this.tono({ f: 180, f2: 120, dur: .12, vol: .1 }); break;
      case 'vasija': this.ruido({ dur: .25, vol: .3, f: 1800, f2: 600, q: 1.5 }); this.tono({ f: 300, f2: 90, dur: .12, vol: .2 }); break;
      case 'salto': this.tono({ f: 260, f2: 620, dur: .18, tipo: 'sine', vol: .22 }); break;
      case 'aterriza':
        if (e.nenufar) { this.tono({ f: 520, f2: 180, dur: .16, vol: .2 }); this.ruido({ dur: .12, vol: .1, filtro: 'lowpass', f: 900 }); }
        else this.ruido({ dur: .1, vol: .15, filtro: 'lowpass', f: 400 });
        break;
      case 'chapuzon': case 'tronco-agua': this.ruido({ dur: .5, vol: .35, filtro: 'lowpass', f: 1600, f2: 300 }); this.tono({ f: 300, f2: 80, dur: .3, vol: .2 }); break;
      case 'empuje': this.ruido({ dur: .28, vol: .16, filtro: 'lowpass', f: 500, f2: 250 }); break;
      case 'atasco': this.ruido({ dur: .4, vol: .14, filtro: 'lowpass', f: 700, f2: 200 }); this.tono({ f: 240, f2: 480, dur: .25, tipo: 'sine', vol: .12 }); break;
      case 'herida': this.tono({ f: 420, f2: 160, dur: .22, tipo: 'square', vol: .1 }); this.tono({ f: 130, f2: 70, dur: .2, vol: .3 }); break;
      case 'luz': this.nota(12 + pent[Math.floor(R() * 5)] + (R() < .5 ? 12 : 0), 0, .3, .1, 'sine'); break;
      case 'corazon': this.nota(7, 0, .2, .12); this.nota(12, .08, .3, .12); break;
      // Un consejo nuevo en el cuaderno: tres notas suaves que suben, como pasar una página.
      case 'consejo': [0, 7, 16].forEach((s, i) => this.nota(s, i * .11, .55, .07, 'sine')); break;
      // El título del capítulo: un arpegio que sube despacio, como el primer verso de la canción.
      case 'capitulo': [-10, -3, 2, 6, 9, 14].forEach((s, i) => this.nota(s, i * .16, 1.6, .06, i % 2 ? 'sine' : 'triangle')); break;
      // La Corona: un zumbido grave que se desafina y dos notas altas que rozan (sin susto).
      case 'corona':
        this.tono({ f: 98, f2: 92, dur: 3.2, tipo: 'triangle', vol: .09, ataque: .9 });
        this.tono({ f: 196, f2: 186, dur: 3, tipo: 'sine', vol: .05, ataque: 1.1, t: .2 });
        [26, 27].forEach((s, i) => this.nota(s, .9 + i * .35, 2.2, .03, 'sine'));
        break;
      case 'losa': this.tono({ f: 140, f2: 90, dur: .14, vol: .3 }); this.ruido({ dur: .05, vol: .15, f: 2000 }); break;
      case 'mecanismo': [0, 4, 7, 12, 16].forEach((s, i) => this.nota(s, i * .07, .35, .12, 'triangle')); break;
      case 'cofre': [0, 4, 7, 11, 12, 16, 19, 24].forEach((s, i) => this.nota(s - 5, i * .06, .5, .1, i % 2 ? 'sine' : 'triangle')); break;
      case 'abre-cerradura': this.tono({ f: 200, f2: 120, dur: .15, tipo: 'square', vol: .1 }); [7, 12].forEach((s, i) => this.nota(s, .12 + i * .08, .25, .1)); break;
      case 'zumbido': this.tono({ f: 640, f2: 700, dur: .35, tipo: 'sawtooth', vol: .04 }); break;
      case 'rasca': this.ruido({ dur: .35, vol: .12, f: 700, q: 4 }); break;
      case 'trompazo': this.tono({ f: 110, f2: 45, dur: .25, vol: .45 }); this.ruido({ dur: .15, vol: .2, filtro: 'lowpass', f: 800 }); break;
      case 'apunta': this.tono({ f: e.jefe ? 880 : 1100, dur: .09, tipo: 'square', vol: .06 }); this.tono({ f: e.jefe ? 880 : 1100, dur: .09, tipo: 'square', vol: .06, t: .14 }); break;
      case 'picado': this.tono({ f: 900, f2: 300, dur: .3, tipo: 'sawtooth', vol: .07 }); break;
      case 'clavada': this.tono({ f: e.jefe ? 90 : 150, f2: 40, dur: .3, vol: .45 }); break;
      case 'devuelto': this.tono({ f: 1500, f2: 2400, dur: .15, vol: .15 }); break;
      case 'aguijon': this.tono({ f: 700, f2: 1100, dur: .12, tipo: 'sawtooth', vol: .06 }); break;
      case 'sacude': this.ruido({ dur: .3, vol: .15, f: 500, q: 2 }); break;
      case 'cambio':
        this.ruido({ dur: .15, vol: .1, f: 1200, f2: 3000, q: 2 });
        this.tono({ f: e.activa === 'solar' ? 140 : 260, f2: e.activa === 'solar' ? 110 : 210, dur: .18, tipo: 'square', vol: .06, t: .05 });
        break;
      case 'aviso': this.nota(12, 0, .18, .06, 'sine'); this.nota(19, .07, .22, .06, 'sine'); break;
      case 'sin-camino': this.nota(4, 0, .14, .06, 'sine'); this.nota(1, .1, .2, .06, 'sine'); break;
      case 'rescate': [0, 7, 12].forEach((s, i) => this.nota(s + 2, i * .09, .3, .08, 'sine')); break;
      case 'jefe-aparece': this.tono({ f: 55, dur: 1.6, tipo: 'sawtooth', vol: .12, ataque: .2 }); this.ruido({ dur: 1.4, vol: .1, filtro: 'lowpass', f: 300 }); break;
      case 'jefe-furia': this.tono({ f: 80, f2: 160, dur: .6, tipo: 'sawtooth', vol: .1 }); break;
      case 'jefe-vencida': this.tono({ f: 600, f2: 60, dur: 1.2, tipo: 'sawtooth', vol: .1 }); this.ruido({ dur: 1.0, vol: .25, filtro: 'lowpass', f: 1200, f2: 100 }); break;
      case 'jefe-fin': [0, 4, 7, 12, 7, 12, 16, 24].forEach((s, i) => this.nota(s, i * .1, .5, .1)); break;
      case 'derrota': [7, 4, 0, -5].forEach((s, i) => this.nota(s, i * .18, .4, .1, 'sine')); break;
      // Bichos de la fase 1.
      case 'burbujas': for (let i = 0; i < 4; i++) this.tono({ f: 300 + R() * 250, f2: 700 + R() * 300, dur: .06, vol: .07, t: i * .08 }); break;
      case 'escupe': this.ruido({ dur: .12, vol: .2, filtro: 'lowpass', f: 1200, f2: 300 }); this.tono({ f: 220, f2: 90, dur: .12, vol: .18 }); break;
      case 'chapoteo': this.ruido({ dur: .25, vol: .16, filtro: 'lowpass', f: 1400, f2: 300 }); break;
      case 'salpica': this.ruido({ dur: .2, vol: .22, filtro: 'lowpass', f: 900, f2: 200 }); break;
      case 'cri': for (let i = 0; i < 3; i++) this.tono({ f: 2600, dur: .045, tipo: 'square', vol: .03, t: i * .07 }); break;
      case 'brinco': this.tono({ f: 180, f2: 520, dur: .14, vol: .14 }); break;
      case 'pisotazo': this.tono({ f: 120, f2: 45, dur: .22, vol: .4 }); this.ruido({ dur: .14, vol: .18, filtro: 'lowpass', f: 700 }); break;
      case 'pisoton': this.tono({ f: 170, f2: 60, dur: .18, vol: .35 }); this.nota(12, .05, .15, .08); break;
      case 'volteo': this.tono({ f: 320, f2: 640, dur: .2, tipo: 'triangle', vol: .14 }); this.tono({ f: 900, dur: .12, tipo: 'square', vol: .04, t: .05 }); break;
      case 'se-endereza': this.tono({ f: 200, f2: 300, dur: .15, vol: .08 }); break;
      // La rueda del molino: cruje al arrancar, canta, y el agua baja por el caz hasta la acequia.
      case 'rueda-cruje':
        this.tono({ f: 70, f2: 45, dur: .45, vol: .28 * e.cerca });
        this.ruido({ dur: .55, vol: .2 * e.cerca, f: 180, f2: 420, q: 9 });
        this.ruido({ dur: .4, vol: .14 * e.cerca, f: 620, f2: 260, q: 11, t: .3 });
        break;
      case 'rueda-nota': this.canta(e); break;
      case 'agua-corre':
        this.ruido({ dur: .45, vol: .16, filtro: 'lowpass', f: 1600, f2: 400 });
        this.ruido({ dur: 4.6, vol: .12, filtro: 'lowpass', f: 450, f2: 1500, ataque: .7 });
        break;
      case 'presa':
        // Los juncos ceden y el agua se va de golpe; luego sigue corriendo un rato.
        this.ruido({ dur: .25, vol: .16, filtro: 'highpass', f: 2200, q: .6 });
        this.tono({ f: 140, f2: 70, dur: .35, vol: .16 });
        this.ruido({ dur: .6, vol: .22, filtro: 'lowpass', f: 1800, f2: 500 });
        this.ruido({ dur: 3.2, vol: .13, filtro: 'lowpass', f: 700, f2: 350, ataque: .3 });
        break;
      case 'crecida-baja':
        for (let i = 0; i < 3; i++) this.tono({ f: 260 + R() * 200, f2: 600 + R() * 250, dur: .06, vol: .05, t: i * .11 });
        break;
      case 'agua-llega':
        this.ruido({ dur: .7, vol: .24, filtro: 'lowpass', f: 1500, f2: 250 });
        this.tono({ f: 300, f2: 90, dur: .3, vol: .14 });
        for (let i = 0; i < 4; i++) this.tono({ f: 300 + R() * 250, f2: 700 + R() * 300, dur: .06, vol: .06, t: .25 + i * .09 });
        break;
      case 'guardar': break;
      default: break;
    }
  }

  /**
   * La «voz» del texto: una sílaba breve por cada pocas letras, con el tono de cada personaje y algo de azar para
   * que no suene a máquina. `modo`: 'bajito' (susurro, más flojo), 'temblor' (grito, más alto y áspero), 'enf'.
   */
  letra(quien, modo = '') {
    if (!this.ctx || !this.activo) return;
    const v = VOCES[quien] ?? VOCES.otro;
    const sube = modo === 'temblor' ? 1.12 : modo === 'pregunta' ? 1.26 : modo === 'enf' ? 1.05 : 1;
    const f = v.f * sube * (1 + (Math.random() * 2 - 1) * v.azar);
    const vol = v.vol * (modo === 'bajito' ? .45 : modo === 'temblor' ? 1.5 : 1);
    this.tono({ f, f2: f * v.cae, dur: v.dur, tipo: modo === 'temblor' ? 'sawtooth' : v.tipo, vol, ataque: .004 });
  }
}
