import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { TRACKS, NEXT, trackFor } from '../soundtrack.mjs';
import { TrackMusic } from '../music.mjs';
import { PhoneAudio } from '../phone-audio.mjs';
import { FILMS } from '../film.mjs';
import { STORY_DURATION } from '../eclipse.mjs';
import { WAVE_SECONDS } from '../core.mjs';
// Banda sonora: pistas grabadas con tools/componer_musica.py; aquí, que están todas, que los bucles
// cierran justos, que cada momento del juego tiene la suya y que los reproductores se portan bien.

const audioDir = new URL('../assets/audio/', import.meta.url);

/** Lee de un .m4a la escala de tiempo, la duración y la lista de edición (retardo del codificador). */
function m4a(key) {
  const b = readFileSync(new URL(key + '.m4a', audioDir));
  const box = name => b.indexOf(Buffer.from(name)) + 4;
  const mvhd = box('mvhd'), elst = box('elst'), mdhd = box('mdhd');
  assert.equal(b[mvhd], 0, 'mvhd versión 0');
  return {
    movieScale: b.readUInt32BE(mvhd + 12),
    mediaScale: b.readUInt32BE(mdhd + 12),
    segment: b.readUInt32BE(elst + 8),
    skip: b.readInt32BE(elst + 12)
  };
}

test('cada pista existe, se guarda para jugar sin conexión y no quedan pistas viejas', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const key of Object.keys(TRACKS)) {
    assert.ok(existsSync(new URL(key + '.m4a', audioDir)), key);
    assert.match(sw, new RegExp(`'${key}'`), 'en el service worker: ' + key);
    for (const next of NEXT[key]) assert.ok(TRACKS[next], `${key} -> ${next}`);
  }
  for (const file of readdirSync(audioDir)) {
    if (file.startsWith('fx-') || !file.endsWith('.m4a')) continue;
    assert.ok(TRACKS[file.slice(0, -4)], 'pista sin usar: ' + file);
  }
  for (const old of ['wave-1', 'boss-rage', "'intro'"]) assert.ok(!sw.includes(old), 'sobra ' + old);
});

test('los bucles cierran justos: bloques AAC enteros y duración exacta en muestras', () => {
  for (const [key, track] of Object.entries(TRACKS)) {
    const m = m4a(key);
    assert.equal(m.movieScale, 44100, key + ': duración en muestras, no en milésimas');
    assert.equal(m.mediaScale, 44100, key);
    assert.equal(m.skip, 1024, key + ': se salta el retardo del codificador');
    if (track.loop) assert.equal(m.segment % 1024, 0, key + ': el bucle no lleva relleno');
  }
});

test('las pistas con escena duran lo que su escena, y cada acto de oleadas, dos oleadas', () => {
  const seconds = key => m4a(key).segment / 44100;
  assert.ok(seconds('prologo') >= FILMS.prologue.duration, 'prólogo');
  assert.ok(seconds('epilogo') >= FILMS.epilogue.duration + 2, 'epílogo, con el acorde final sonando');
  assert.ok(seconds('eclipse-renace') >= STORY_DURATION, 'renace');
  for (const key of ['oleadas-1', 'oleadas-2', 'oleadas-3']) {
    assert.ok(Math.abs(seconds(key) - 2 * WAVE_SECONDS) < 0.02, key + ': la música cambia con la oleada');
  }
});

test('cada momento del juego tiene su pista', () => {
  const expect = [
    [['menu'], 'menu'], [['prologue'], 'prologo'], [['epilogue'], 'epilogo'],
    [['waves', 1], 'oleadas-1'], [['waves', 2], 'oleadas-1'], [['waves', 3], 'oleadas-2'], [['waves', 4], 'oleadas-2'],
    [['waves', 5], 'oleadas-3'], [['waves', 6], 'oleadas-3'], [['waves', 0], 'oleadas-1'], [['waves', 9], 'oleadas-3'],
    [['intro'], 'jefe-entrada'], [['boss', 6, false], 'jefe'], [['boss', 6, true], 'jefe-furia'],
    [['story'], 'eclipse-renace'], [['eclipse', 6, true], 'eclipse'], [['won'], 'victoria'], [['lost'], 'derrota'],
    [[null], null], [['algo'], null], [['toString'], null]
  ];
  for (const [args, key] of expect) assert.equal(trackFor(...args), key, JSON.stringify(args));
  for (const key of new Set(expect.map(e => e[1]).filter(Boolean))) assert.ok(TRACKS[key], key);
});

// ───── reproductor de ordenador (Web Audio) con un contexto de mentira ─────
class Param {
  constructor() { this.value = 1; }
  setValueAtTime(v) { this.value = v; }
  linearRampToValueAtTime(v) { this.value = v; }
  cancelScheduledValues() {}
}
class FakeContext {
  constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; this.sources = []; this.decoded = 0; }
  createGain() { return { gain: new Param(), connect() {} }; }
  createBufferSource() {
    const source = { buffer: null, loop: false, start(t, offset) { this.started = { t, offset }; }, stop(t) { this.stopped = t ?? 0; }, connect() {} };
    this.sources.push(source);
    return source;
  }
  decodeAudioData(bytes, ok, fail) { this.decoded++; if (bytes.bad) fail(Error('no')); else ok({ duration: bytes.duration }); }
}
const DUR = { menu: 32, prologo: 19, 'oleadas-1': 24, 'oleadas-2': 24, 'oleadas-3': 24, derrota: 4, epilogo: 20.6, victoria: 5 };
const flush = () => new Promise(resolve => setImmediate(resolve));
const player = (bad = false) => new TrackMusic(async url => ({ duration: DUR[url.split('/').pop().replace('.m4a', '')] ?? 10, bad }));

test('ordenador: suena la pista, cambia con fundido y, tras una pausa, sigue donde iba', async () => {
  const ctx = new FakeContext(), m = player();
  m.attach(ctx);
  m.tick('menu'); await flush(); m.tick('menu');
  const menu = ctx.sources.at(-1);
  assert.equal(menu.loop, true); assert.equal(menu.started.offset, 0);
  ctx.currentTime = 3; m.tick('prologo'); await flush(); m.tick('prologo');
  assert.ok(menu.stopped > 3, 'el menú se funde, no se corta');
  const prologue = ctx.sources.at(-1);
  assert.equal(prologue.loop, false, 'el prólogo no se repite');
  ctx.currentTime = 8; m.tick(null);
  assert.ok(prologue.stopped >= 8);
  ctx.currentTime = 20; m.tick('prologo');
  assert.equal(ctx.sources.at(-1).started.offset, 5, 'reanuda en el segundo 5');
  m.reset(); m.tick('prologo');
  assert.equal(ctx.sources.at(-1).started.offset, 0, 'partida nueva: desde el principio');
});

test('ordenador: una pista de una vez que ya acabó no vuelve a empezar sola', async () => {
  const ctx = new FakeContext(), m = player();
  m.attach(ctx);
  m.tick('derrota'); await flush(); m.tick('derrota');
  const count = ctx.sources.length;
  ctx.currentTime = 9; m.tick(null); m.tick('derrota');
  assert.equal(ctx.sources.length, count, 'acabada: silencio');
  ctx.currentTime = 30; m.tick('derrota');
  assert.equal(ctx.sources.length, count);
});

test('ordenador: un bucle retomado tras pausa sigue dentro del bucle', async () => {
  const ctx = new FakeContext(), m = player();
  m.attach(ctx);
  m.tick('oleadas-1'); await flush(); m.tick('oleadas-1');
  ctx.currentTime = 30; m.tick(null);
  ctx.currentTime = 40; m.tick('oleadas-1');
  assert.equal(ctx.sources.at(-1).started.offset, 6, '30 s de un bucle de 24 s: segundo 6');
});

test('ordenador: guarda pocas pistas descodificadas y, si no sabe leerlas, avisa para usar la música antigua', async () => {
  const ctx = new FakeContext(), m = player();
  m.attach(ctx);
  for (const key of Object.keys(TRACKS)) { m.tick(key); await flush(); m.tick(key); }
  assert.ok(m.buffers.size <= 5, 'en memoria: ' + m.buffers.size);
  const broken = player(true), ctx2 = new FakeContext();
  broken.attach(ctx2); broken.tick('menu'); await flush();
  assert.equal(broken.failed, true);
  broken.tick('menu');
  assert.equal(ctx2.sources.length, 0);
});

test('ordenador: sin contexto en marcha (antes del primer toque) no hace nada', () => {
  const ctx = new FakeContext(), m = player();
  ctx.state = 'suspended';
  m.attach(ctx); m.tick('menu');
  assert.equal(ctx.decoded, 0); assert.equal(ctx.sources.length, 0);
});

// ───── iPhone (reproductor nativo) ─────
function fakeElement() {
  const el = { paused: true, ended: false, loop: false, src: '', listeners: {},
    play() { this.paused = false; this.ended = false; return Promise.resolve(); }, pause() { this.paused = true; },
    addEventListener(type, fn) { this.listeners[type] = fn; }, setAttribute() {} };
  return el;
}

test('iPhone: el prólogo y la victoria suenan una vez; al acabar, el sonido sigue «activo»', async () => {
  const states = [];
  const m = new PhoneAudio(fakeElement, s => states.push(s));
  m.setup();
  m.sync('prologue', {}, true); await flush();
  assert.equal(m.music.loop, false); assert.match(m.music.src, /prologo\.m4a$/);
  assert.equal(m.state, 'ready');
  m.music.paused = true; m.music.ended = true; m.music.listeners.pause();
  assert.equal(m.state, 'ready', 'acabar no es un fallo');
  m.sync('waves', { wave: 3 }); await flush();
  assert.equal(m.music.loop, true); assert.match(m.music.src, /oleadas-2\.m4a$/);
  m.music.paused = true; m.music.ended = false; m.music.listeners.pause();
  assert.equal(m.state, 'idle', 'si el sistema la para a medias, sí se avisa');
});
