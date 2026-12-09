// Charca Brava · Aventura — núcleo del juego, sin pantalla ni sonido (se prueba con node --test).
// Mapas de casillas, movimiento con colisiones, Solar y Lunar (con cambio y compañera que sigue),
// espada, enemigos, puzles (troncos, losas, puentes, puertas, llaves, cofres) y guardado.
// Las coordenadas van en casillas: (x, y) es el centro de los pies; y crece hacia abajo (sur).

export const SUELO = Object.freeze({ agua: 0, hierba: 1, camino: 2, arena: 3, piedra: 4, muro: 5 });
const NOMBRE_SUELO = Object.keys(SUELO);
const PISABLE = [false, true, true, true, true, false];

/** Caracteres comunes de los mapas. Cada nivel puede añadir los suyos en `leyenda`. */
export const LEYENDA = Object.freeze({
  '~': { suelo: 'agua' }, '.': { suelo: 'hierba' }, ':': { suelo: 'camino' }, ',': { suelo: 'arena' },
  '_': { suelo: 'piedra' }, '#': { suelo: 'muro' },
  T: { suelo: 'hierba', cosa: { tipo: 'arbol' } },
  o: { suelo: 'hierba', cosa: { tipo: 'roca' } },
  O: { suelo: 'piedra', cosa: { tipo: 'roca' } },
  j: { suelo: 'hierba', cosa: { tipo: 'juncos' } },
  L: { suelo: 'hierba', cosa: { tipo: 'tronco' } },
  b: { suelo: 'piedra', cosa: { tipo: 'bloque' } },
  n: { suelo: 'agua', cosa: { tipo: 'nenufar' } },
  f: { suelo: 'hierba', cosa: { tipo: 'luz' } },
  F: { suelo: 'piedra', cosa: { tipo: 'luz' } },
  h: { suelo: 'hierba', cosa: { tipo: 'seta' } },
  H: { suelo: 'piedra', cosa: { tipo: 'seta' } },
  '*': { suelo: 'hierba', cosa: { tipo: 'flores' } },
  v: { suelo: 'hierba', cosa: { tipo: 'vasija' } },
  V: { suelo: 'piedra', cosa: { tipo: 'vasija' } },
  m: { suelo: 'hierba', cosa: { tipo: 'mosquito' } },
  M: { suelo: 'piedra', cosa: { tipo: 'mosquito' } },
  e: { suelo: 'piedra', cosa: { tipo: 'escarabajo' } },
  a: { suelo: 'hierba', cosa: { tipo: 'avispa' } },
  p: { suelo: 'agua', cosa: { tipo: 'pez' } },
  s: { suelo: 'hierba', cosa: { tipo: 'saltamontes' } },
  c: { suelo: 'hierba', cosa: { tipo: 'caracol' } },
  u: { suelo: 'piedra', cosa: { tipo: 'caracol' } }
});

/** Cosas que tapan la casilla: [para las ranas, para los que vuelan]. */
const BLOQUEA = Object.freeze({
  arbol: [1, 1], roca: [1, 1], juncos: [1, 0], tronco: [1, 0], bloque: [1, 0], vasija: [1, 0], cofre: [1, 0],
  cartel: [1, 0], cerradura: [1, 1], puerta: [1, 1], edificio: [1, 1], renacuajo: [1, 0]
});
export const ENEMIGOS = new Set(['mosquito', 'escarabajo', 'avispa', 'pez', 'saltamontes', 'caracol', 'jefe']);
/** Estados en los que un enemigo avisa de que va a atacar (el pintor les pone un destello). */
export const AVISOS = Object.freeze(new Set(['aviso', 'apunta', 'agacha', 'asoma']));
/** Babas del caracol: duran unos segundos y frenan a la rana que las pisa. */
const BABA = Object.freeze({ vida: 6, cada: .32, radio: .34, freno: .55, max: 80 });
const OBJETOS = new Set(['luz', 'corazon']);

export const RANAS = Object.freeze({
  solar: {
    nombre: 'Solar', vel: 3.35, espada: { dur: .36, desde: .08, hasta: .22, alcance: 1.2, angulo: 1.35, dano: 2 },
    remolino: { carga: .62, dur: .42, radio: 1.6, dano: 3 }
  },
  lunar: {
    nombre: 'Lunar', vel: 4.15, espada: { dur: .26, desde: .04, hasta: .16, alcance: 1.08, angulo: 1.25, dano: 1 },
    remolino: { carga: .5, dur: .36, radio: 1.45, dano: 2 }
  }
});
/**
 * Remolino: la espada da 1,15 vueltas, deprisa al principio y frenando. A cada enemigo le da cuando la hoja
 * pasa por él, y el pintor dibuja la hoja con este mismo ángulo. El aro se ve aplastado en vertical (APLASTE).
 */
export const REMOLINO = Object.freeze({ vueltas: 1.15, aplaste: .55 });
/** Radianes que lleva barridos la espada del remolino a los `t` segundos, desde donde miraba la rana. */
export function barridoRemolino(id, t) {
  const f = Math.min(1, t / RANAS[id].remolino.dur);
  return (1 - Math.pow(1 - f, 2)) * TAU * REMOLINO.vueltas;
}
/** ¿Ha pasado ya la hoja del remolino por algo que está a (dx, dy) de la rana y mide `radio`? */
export function barrido(dir, ya, dx, dy, radio = 0) {
  const d = hyp(dx, dy);
  if (d < .35) return true;
  const a = Math.atan2(dy / REMOLINO.aplaste, dx) - Math.atan2(dir[1], dir[0]);
  return ((a % TAU) + TAU) % TAU <= ya + Math.atan2(radio, d);
}
/** Voltereta de Solar: rápida, corta y sin que nada la toque. */
export const VOLTERETA = Object.freeze({ dur: .3, vel: 6.6, espera: .28 });

/** Ayudas de control. `memoria`: segundos que se guarda una pulsación que aún no se puede hacer
 *  (tajo, salto o voltereta en curso, parón de un golpe). `apunta`: distancia de más a la que la espada
 *  busca un bicho; `giro`: ángulo máximo (rad) respecto a la palanca; `centrar`: casillas/s con que
 *  Solar se alinea con lo que empuja. */
export const AYUDA = Object.freeze({ memoria: .2, apunta: .45, giro: 1.35, centrar: 2.6 });

/**
 * La rueda del molino cuando vuelve a cantar. Segundos desde que se llega al patio: `cruje` (la madera, tres noches
 * quieta), `primera` (la primera nota), `agua` (el agua sale por el caz). `vel`: radianes por segundo de la rueda;
 * `aguaVel`: casillas por segundo que avanza el agua por el caz seco. `fin`: segundos desde la última nota hasta que
 * la Abuela Carpa puede hablar (para no cortar la canción).
 */
/**
 * La acequia crecida (nivel.crecida): mientras una mata de juncos le tapa la salida (`presa`), el agua cubre la
 * orilla. Al cortarla, tras `espera` segundos el agua se retira a `vel` casillas por segundo, empezando por la
 * casilla más lejos de la acequia, y lo que era agua queda en arena.
 */
export const CRECIDA = Object.freeze({ espera: .35, vel: 1.15 });
export const RUEDA = Object.freeze({ cruje: .7, primera: 1.9, agua: 2.4, vel: 1.2, aguaVel: 3, fin: 1.4 });
/**
 * Lo que canta la rueda al arrancar: el principio de la Canción de la Charca (semitonos sobre do5, como sonido.nota),
 * un poco desafinado. `en`: segundos desde la primera nota. `desafino`: cuánto se tuerce cada nota (semitonos);
 * `desliz`: de dónde sale (la primera arranca muy baja y no llega del todo). Tras la primera, la rueda coge ritmo.
 */
export const CANCION_RUEDA = Object.freeze([
  { s: -3, en: 0, dur: 2, desafino: -.3, desliz: -1 },
  { s: 2, en: 1.7, dur: 1.3, desafino: .12 },
  { s: 4, en: 2.32, dur: 1.2, desafino: -.18 },
  { s: 6, en: 2.94, dur: 1.8, desafino: -.25, desliz: -.45 },
  { s: 4, en: 4.18, dur: 1.2, desafino: .1 },
  { s: 2, en: 4.8, dur: 1.2, desafino: -.14 },
  { s: -1, en: 5.42, dur: 1.2, desafino: .16 },
  { s: -3, en: 6.04, dur: 1.3, desafino: -.2 },
  { s: -1, en: 6.66, dur: 2.6, desafino: -.3, desliz: -.6 }
].map(Object.freeze));

const MOVIBLE = new Set(['juncos', 'vasija', 'tronco', 'bloque', 'puerta', 'cerradura']);
const RADIO = .3, SALTO_DUR = .42, SALTO_MAX = 2.45, EMPUJE_T = .26;
const VIDA_INICIAL = 6; // medios corazones: 3 corazones

const TAU = Math.PI * 2;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const hyp = Math.hypot;
const norm = (x, y) => { const d = hyp(x, y) || 1; return [x / d, y / d]; };

export function caraDe(dx, dy, anterior = 'frente') {
  if (Math.abs(dx) > Math.abs(dy) * 1.15) return 'lado';
  if (Math.abs(dy) > Math.abs(dx) * 1.15) return dy < 0 ? 'espalda' : 'frente';
  return anterior;
}

/** Lee un mapa ASCII. Devuelve el suelo (Uint8Array) y la lista de cosas con su casilla. */
export function leerMapa(filas, leyenda = {}) {
  const alto = filas.length, ancho = Math.max(...filas.map(f => f.length));
  const suelo = new Uint8Array(ancho * alto).fill(SUELO.hierba);
  const cosas = [], cauce = [], crecida = [];
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    const c = filas[y][x] ?? '.';
    const def = leyenda[c] ?? LEYENDA[c];
    if (!def) throw new Error(`Carácter de mapa desconocido «${c}» en (${x}, ${y})`);
    suelo[y * ancho + x] = SUELO[def.suelo];
    if (def.cosa) cosas.push({ ...def.cosa, tx: x, ty: y });
    if (def.cauce) cauce.push([x, y]);
    if (def.crecida) crecida.push([x, y]);
  }
  return { ancho, alto, suelo, cosas, cauce, crecida };
}

let siguienteId = 1;

export class Aventura {
  constructor({ niveles, guardado = null, aleatorio = Math.random } = {}) {
    this.niveles = niveles;
    this.rnd = aleatorio;
    this.vida = guardado?.vida ?? VIDA_INICIAL;
    this.vidaMax = guardado?.vidaMax ?? VIDA_INICIAL;
    this.luces = guardado?.luces ?? 0;
    this.llaves = guardado?.llaves ?? 0;
    this.objetosClave = new Set(guardado?.objetosClave ?? []);
    this.banderas = new Set(guardado?.banderas ?? []);
    this.activa = guardado?.activa ?? 'lunar';
    this.cola = [];
    this.memo = { espada: 0, habilidad: 0, cambiar: 0 };
    this.tiempo = 0;
    this.pausaGolpe = 0;
    this.trofeo = null;
    this.terminado = false;
    this.cargar(guardado?.nivel ?? Object.keys(niveles)[0], guardado?.entrada ?? 'inicio');
  }

  // ───────────────────────── nivel ─────────────────────────
  cargar(id, entrada = 'inicio') {
    const nivel = this.niveles[id];
    if (!nivel) throw new Error('No existe el nivel ' + id);
    this.nivelId = id; this.nivel = nivel; this.entrada = entrada;
    const mapa = leerMapa(nivel.mapa, nivel.leyenda);
    Object.assign(this, { ancho: mapa.ancho, alto: mapa.alto, suelo: mapa.suelo });
    this.plataforma = new Uint8Array(this.ancho * this.alto); // 1 nenúfar · 2 puente · 3 tronco flotante
    // La vuelta al patio tras la piedra cantora (nivel.final): sin bichos ni puertas, hasta que acaba en el epílogo.
    const fin = nivel.final;
    this.final = fin && this.banderas.has(fin.requiere) && !this.banderas.has(fin.hecho) ? { t: 0, hecho: false } : null;
    this.prepararCauce(nivel.cauce, mapa.cauce);
    this.prepararCrecida(nivel.crecida, mapa.crecida);
    this.cosas = []; this.enemigos = []; this.objetos = []; this.proyectiles = []; this.babas = [];
    this.placas = []; this.grupos = new Map();
    // En la vuelta no hay escenas ni salidas: solo el patio, la rueda y el agua.
    this.disparadores = this.final ? [] : (nivel.disparadores ?? []).map(d => ({ ...d }));
    this.saliendo = null; this.trofeo = null; this.avisoFuria = false;
    const todas = [...mapa.cosas, ...(nivel.cosas ?? []).map(c => ({ ...c }))];
    for (const c of todas) this.crear(c);
    // En la vuelta, la Abuela Carpa espera donde el caz da a la acequia; asoma cuando llega el agua.
    const carpa = this.final && fin.carpa && this.cosas.find(c => c.tipo === 'carpa');
    if (carpa) {
      [carpa.tx, carpa.ty] = fin.carpa; carpa.x = carpa.tx + .5; carpa.y = carpa.ty + .5;
      carpa.espera = !this.aguaLlegada();
    }
    // Troncos que ya se tiraron al agua en otra visita.
    for (const b of this.banderas) {
      const m = b.match(/^flota:(.+):(\d+),(\d+)$/);
      if (!m || m[1] !== id) continue;
      const x = Number(m[2]), y = Number(m[3]);
      this.plataforma[this.i(x, y)] = 3;
      this.cosas.push({ id: siguienteId++, tipo: 'flotante', tx: x, ty: y, x: x + .5, y: y + .5, t: 9 });
    }
    for (const g of this.grupos.values()) {
      const guardado = this.banderas.has('grupo:' + g.id);
      g.activo = guardado || Boolean(g.abierto);
      if (guardado) g.fijo = true;
      g.cerradoPorJefe = false;
      // Las tablas del puente se tienden de la losa hacia fuera.
      for (const m of g.mecanismos) if (m.tipo === 'puente' && m.orden === undefined) {
        m.orden = g.placas.length ? Math.round(Math.min(...g.placas.map(p => hyp(p.x - m.x, p.y - m.y)))) : 0;
      }
    }
    this.aplicarGrupos(true);
    const ent = nivel.entradas[entrada] ?? nivel.entradas.inicio;
    this.ranas = {};
    for (const id of ['solar', 'lunar']) {
      const [x, y] = ent[id];
      this.ranas[id] = this.nuevaRana(id, x, y, ent.cara ?? 'espalda');
    }
    if (!this.ranas[this.activa]) this.activa = 'lunar';
    this.checkpoint = entrada;
    this.recalcular();
    // Un bloque o tronco que ni desde su sitio llega a nada útil no se vigila (no tiene adónde volver mejor).
    for (const c of this.cosas) if (c.casa) c.sinMeta = !this.llegaDesdeCasa(c);
    for (const d of this.disparadores) d.dentro = this.dentroDe(d, this.ranas[this.activa]);
    this.emitir('nivel', { id, nombre: nivel.nombre, musica: this.final ? null : nivel.musica, final: Boolean(this.final) });
    if (nivel.alEntrar && !this.banderas.has('entrar:' + id)) {
      this.banderas.add('entrar:' + id);
      if (!this.final) this.emitir('dialogo', { lineas: nivel.alEntrar });
    }
  }

  crear(c) {
    const o = { id: siguienteId++, ...c };
    if (o.tx !== undefined) { o.x = o.tx + .5; o.y = o.ty + .5; }
    o.tx = Math.floor(o.x); o.ty = Math.floor(o.y);
    if (ENEMIGOS.has(o.tipo)) return this.final ? null : this.nuevoEnemigo(o);
    if (OBJETOS.has(o.tipo)) {
      // Las luciérnagas del mapa se recogen una sola vez.
      o.clave = `luz:${this.nivelId}:${o.tx},${o.ty}`;
      if (this.banderas.has(o.clave)) return null;
      o.fase = this.rnd() * 6; o.vida = Infinity; this.objetos.push(o); return o;
    }
    if (o.tipo === 'tronco') { o.origen = `fuera:${this.nivelId}:${o.tx},${o.ty}`; if (this.banderas.has(o.origen)) return null; }
    if (o.tipo === 'tronco' || o.tipo === 'bloque') { o.casa = [o.tx, o.ty]; o.atasco = 0; }
    if (o.tipo === 'renacuajo') o.rescatado = this.banderas.has('rescate:' + o.bandera);
    if (o.tipo === 'nenufar') this.plataforma[this.i(o.tx, o.ty)] = 1;
    if (o.tipo === 'placa') { o.pulsada = false; this.placas.push(o); this.grupo(o.grupo).placas.push(o); }
    if (o.tipo === 'puente' || o.tipo === 'puerta') this.grupo(o.grupo).mecanismos.push(o);
    if (o.tipo === 'puerta') { o.abierta = 0; o.inversa = Boolean(o.inversa); }
    if (o.tipo === 'puente') o.extension = 0;
    if (o.tipo === 'cofre') { o.abierto = this.banderas.has('cofre:' + o.bandera); if (o.oculto && !this.banderas.has(o.oculto)) o.escondido = true; }
    if (o.tipo === 'cerradura') { o.abierta = this.banderas.has('puerta:' + o.bandera); }
    if (o.tipo === 'juncos' || o.tipo === 'vasija') o.vivo = true;
    // Los juncos que tapaban la acequia, si ya se cortaron, no vuelven a crecer.
    if (o.presa && this.crecida?.estado === 'baja') o.vivo = false;
    if (o.tipo === 'edificio') { o.w = o.w ?? 1; o.h = o.h ?? 1; }
    this.cosas.push(o);
    return o;
  }

  grupo(id) {
    if (!this.grupos.has(id)) {
      const def = this.nivel.grupos?.[id] ?? {};
      this.grupos.set(id, { id, placas: [], mecanismos: [], activo: false, fijo: def.fijo !== false, abierto: def.abierto, aviso: def.aviso, dialogo: def.dialogo });
    }
    return this.grupos.get(id);
  }

  nuevaRana(id, x, y, cara) {
    return {
      id, x, y, vx: 0, vy: 0, r: RADIO, dir: [0, cara === 'frente' ? 1 : -1], cara, flip: false,
      estado: 'libre', t: 0, inv: 0, andado: 0, espera: false, sinCamino: false, ruta: null, rutaT: 0,
      espada: null, salto: null, empuje: 0, escudo: false, trofeo: false,
      carga: 0, sinCarga: false, remolino: null, voltereta: null, volteretaEspera: 0
    };
  }

  nuevoEnemigo(o) {
    const base = {
      mosquito: { hp: 1, r: .28, vuela: true, dano: 1 },
      escarabajo: { hp: 3, r: .38, vuela: false, dano: 2 },
      avispa: { hp: 2, r: .32, vuela: true, dano: 2 },
      pez: { hp: 2, r: .34, vuela: false, dano: 1, nada: true },
      saltamontes: { hp: 2, r: .3, vuela: false, dano: 1 },
      caracol: { hp: 3, r: .36, vuela: false, dano: 1 },
      jefe: { hp: 24, r: .62, vuela: true, dano: 2 }
    }[o.tipo];
    if (o.tipo === 'jefe' && this.banderas.has('jefe:' + this.nivelId)) return null;
    const inicial = o.tipo === 'jefe' ? 'dormido' : o.tipo === 'pez' ? 'bajo' : 'ronda';
    const e = Object.assign(o, base, { hpMax: base.hp, casa: [o.x, o.y], vx: 0, vy: 0, kx: 0, ky: 0, z: 0, estado: inicial, t: this.rnd() * 1.5, inv: 0, dir: [1, 0], destello: 0, fase: this.rnd() * 6, oculto: inicial === 'bajo' });
    this.enemigos.push(e);
    return e;
  }

  i(x, y) { return y * this.ancho + x; }
  dentro(x, y) { return x >= 0 && y >= 0 && x < this.ancho && y < this.alto; }
  sueloEn(x, y) { return this.dentro(x, y) ? this.suelo[this.i(x, y)] : SUELO.muro; }

  /** Marca qué casillas tapan las cosas sólidas (cada vez que cambia algo). */
  recalcular() {
    const n = this.ancho * this.alto;
    this.tapaRana = new Uint8Array(n); this.tapaAire = new Uint8Array(n); this.ocupante = new Array(n).fill(null);
    for (const c of this.cosas) {
      const b = BLOQUEA[c.tipo];
      if (!b) continue;
      if ((c.tipo === 'juncos' || c.tipo === 'vasija') && !c.vivo) continue;
      if (c.tipo === 'cofre' && c.escondido) continue;
      if (c.tipo === 'cerradura' && c.abierta) continue;
      if (c.tipo === 'puerta' && this.puertaAbierta(c)) continue;
      const w = c.w ?? 1, h = c.h ?? 1;
      for (let y = c.ty; y < c.ty + h; y++) for (let x = c.tx; x < c.tx + w; x++) {
        if (!this.dentro(x, y)) continue;
        const k = this.i(x, y);
        if (b[0]) this.tapaRana[k] = 1;
        if (b[1]) this.tapaAire[k] = 1;
        this.ocupante[k] = c;
      }
    }
  }

  puertaAbierta(p) {
    const g = this.grupos.get(p.grupo);
    const activo = g ? g.activo && !g.cerradoPorJefe : false;
    return p.inversa ? !activo : activo;
  }

  /** ¿Puede esta rana pisar la casilla? (Los nenúfares solo aguantan a Lunar.) */
  pisable(rana, x, y) {
    if (!this.dentro(x, y)) return false;
    const k = this.i(x, y);
    if (this.tapaRana[k]) return false;
    if (PISABLE[this.suelo[k]]) return true;
    const p = this.plataforma[k];
    return p === 2 || p === 3 || (p === 1 && rana === 'lunar');
  }

  libreParaVolar(x, y) { return this.dentro(x, y) && !this.tapaAire[this.i(x, y)] && this.suelo[this.i(x, y)] !== SUELO.muro; }

  libreParaAndar(x, y) {
    if (!this.dentro(x, y)) return false;
    const k = this.i(x, y);
    return !this.tapaRana[k] && (PISABLE[this.suelo[k]] || this.plataforma[k] >= 2);
  }

  // ───────────────────────── bucle ─────────────────────────
  /**
   * Avanza el juego `dt` segundos. `mando`: { mx, my } (joystick, -1..1), y pulsaciones de este
   * fotograma: espada, habilidad, cambiar; `escudo` = botón de habilidad mantenido; `cargar` = ESPADA mantenida.
   */
  actualizar(dt, mando = {}) {
    dt = Math.min(dt, 1 / 20);
    if (this.terminado || this.saliendo) return;
    // Lo pulsado se guarda un momento: si la rana aún está ocupada, se hace en cuanto pueda.
    const memo = this.memo;
    for (const k of ['espada', 'habilidad', 'cambiar']) if (mando[k]) memo[k] = AYUDA.memoria;
    this.tiempo += dt;
    this.moverMolino(dt);
    this.moverCrecida(dt);
    if (this.trofeo) {
      this.trofeo.t += dt;
      if (this.trofeo.t >= this.trofeo.dur) { const t = this.trofeo; this.trofeo = null; this.ranas[t.rana].trofeo = false; this.emitir('trofeo-fin', { objeto: t.objeto }); }
      this.olvidarPulsaciones();
      return;
    }
    // Durante el parón de un golpe no se pierde nada de lo pulsado.
    if (this.pausaGolpe > 0) { this.pausaGolpe -= dt; return; }
    const r = this.ranas[this.activa];
    if (memo.cambiar > 0 && this.cambiar()) memo.cambiar = 0;
    this.controlarRana(this.ranas[this.activa], dt, mando);
    for (const k in memo) {
      if (!memo[k]) continue;
      memo[k] = Math.max(0, memo[k] - dt);
      // Pulsación que no llegó a hacerse (para el registro de pruebas: señal de control que frustra).
      if (!memo[k]) this.emitir('perdida', { boton: k });
    }
    const otra = this.ranas[this.activa === 'solar' ? 'lunar' : 'solar'];
    this.seguir(otra, this.ranas[this.activa], dt);
    for (const rr of Object.values(this.ranas)) this.tiempos(rr, dt);
    for (const e of this.enemigos) this.pensar(e, dt);
    this.enemigos = this.enemigos.filter(e => !e.muerto);
    if (this.babas.length) { for (const b of this.babas) b.vida -= dt; this.babas = this.babas.filter(b => b.vida > 0); }
    this.moverProyectiles(dt);
    this.golpesDeEspada();
    this.contactos();
    this.recoger(dt);
    this.losas(dt);
    this.mecanismos(dt);
    this.vigilarAtascos(dt);
    this.disparar();
    this.revisarFinal(dt);
    this.buscarInteraccion();
    void r;
  }

  /** Borra las pulsaciones guardadas (al abrir un diálogo, cambiar de rana, recoger un objeto…). */
  olvidarPulsaciones() { this.memo.espada = this.memo.habilidad = this.memo.cambiar = 0; }

  emitir(tipo, datos = {}) { this.cola.push({ ...datos, tipo }); }
  eventos() { const c = this.cola; this.cola = []; return c; }

  cambiar() {
    const otra = this.activa === 'solar' ? 'lunar' : 'solar';
    const a = this.ranas[this.activa], b = this.ranas[otra];
    if (a.salto || b.salto || a.trofeo) return false;
    a.espera = true; a.vx = a.vy = 0; a.escudo = false; a.espada = null; a.carga = 0; a.remolino = null; a.voltereta = null;
    b.espera = false; b.ruta = null;
    this.activa = otra;
    this.memo.espada = this.memo.habilidad = 0;
    this.emitir('cambio', { activa: otra });
    return true;
  }

  tiempos(r, dt) {
    r.t += dt;
    r.inv = Math.max(0, r.inv - dt);
    if (r.espada) { r.espada.t += dt; if (r.espada.t >= RANAS[r.id].espada.dur) { const otra = r.espada.siguiente; r.espada = null; if (otra) this.blandir(r); } }
    if (r.remolino) { r.remolino.t += dt; if (r.remolino.t >= RANAS[r.id].remolino.dur) r.remolino = null; }
    r.volteretaEspera = Math.max(0, r.volteretaEspera - dt);
    if (r.estado === 'herida' && r.t > .28) r.estado = 'libre';
  }

  controlarRana(r, dt, m) {
    const def = RANAS[r.id];
    if (r.salto) { this.avanzarSalto(r, dt); return; }
    if (r.voltereta) { this.rodar(r, dt); return; }
    let mx = m.mx ?? 0, my = m.my ?? 0;
    const mag = Math.min(1, hyp(mx, my));
    // Mientras carga el remolino o da un tajo, la rana sigue mirando adonde miraba (puede moverse de lado).
    const fija = r.carga > 0 || r.remolino || r.espada;
    if (mag > .12) {
      const [nx, ny] = norm(mx, my);
      r.palanca = [nx, ny];
      if (!fija) { r.dir = [nx, ny]; r.cara = caraDe(nx, ny, r.cara); if (Math.abs(nx) > .2) r.flip = nx < 0; }
    } else { mx = my = 0; r.palanca = null; }
    // HABILIDAD. Lunar: SALTO. Solar: voltereta al pulsar mientras anda (o si aún no tiene escudo);
    // quieta y con escudo, mantener HABILIDAD la cubre. Si no se puede aún, queda guardada un momento.
    const memo = this.memo;
    const tieneEscudo = this.objetosClave.has('escudo');
    if (memo.habilidad > 0) {
      if (r.id === 'lunar') { if (this.saltar(r)) { memo.habilidad = 0; return; } }
      else if (mag > .3 || !tieneEscudo) {
        if (this.voltereta(r, mag > .3 ? norm(mx, my) : r.dir)) {
          memo.habilidad = 0;
          if (!tieneEscudo) this.emitir('aviso', { texto: '¡Voltereta! Nada toca a Solar mientras rueda. Dicen que bajo el molino hay un escudo…', clave: 'sin-escudo' });
          return;
        }
      } else { memo.habilidad = 0; this.emitir('escudo', { x: r.x, y: r.y }); }
    }
    r.escudo = r.id === 'solar' && tieneEscudo && Boolean(m.escudo) && r.estado !== 'herida' && !r.remolino;
    if (memo.espada > 0) {
      if (this.interaccion && this.interaccion.rana === r.id) { memo.espada = 0; this.interactuar(this.interaccion.cosa, r); r.sinCarga = true; }
      else if (this.blandir(r) || r.espada?.siguiente) memo.espada = 0;
    }
    // Remolino: mantener ESPADA después del tajo carga; al soltar con la carga llena, gira.
    const rem = def.remolino;
    if (m.cargar && !r.sinCarga && !r.espada && !r.remolino && !r.escudo && r.estado === 'libre' && !r.trofeo) {
      const antes = r.carga;
      r.carga += dt;
      if (antes < rem.carga && r.carga >= rem.carga) this.emitir('carga-lista', { rana: r.id, x: r.x + r.dir[0] * .45, y: r.y + r.dir[1] * .3 });
    } else if (!m.cargar) {
      if (r.carga >= rem.carga && r.estado === 'libre') this.girar(r);
      r.carga = 0; r.sinCarga = false;
    }
    let vel = def.vel * (r.escudo ? .0 : 1) * (r.espada ? .35 : 1) * (r.carga > .12 ? .5 : 1) * (r.remolino ? .45 : 1) * (this.enBaba(r) ? BABA.freno : 1);
    if (r.estado === 'herida') vel = 0;
    const tx = mx * vel, ty = my * vel;
    const k = r.estado === 'herida' ? 1 - Math.exp(-dt * 4) : 1 - Math.exp(-dt * 16);
    r.vx += (tx - r.vx) * k; r.vy += (ty - r.vy) * k;
    const antes = [r.x, r.y];
    const choque = this.moverCuerpo(r, r.vx * dt, r.vy * dt, (x, y) => this.pisable(r.id, x, y));
    r.andado += hyp(r.x - antes[0], r.y - antes[1]);
    // Empujar: Solar contra un tronco o bloque, en línea recta.
    r.empuje = 0;
    if (choque && mag > .5) this.intentarEmpujar(r, mx, my, dt);
    else r.empujando = 0;
    this.comprobarAgua(r);
  }

  /** Mueve un círculo contra las casillas que `tapa(x, y)` marca como no pisables. Devuelve si chocó. */
  moverCuerpo(c, dx, dy, pisable) {
    let choque = false;
    const pasos = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / .18));
    for (let s = 0; s < pasos; s++) {
      c.x += dx / pasos; if (this.resolver(c, pisable)) choque = true;
      c.y += dy / pasos; if (this.resolver(c, pisable)) choque = true;
    }
    return choque;
  }

  resolver(c, pisable) {
    const r = c.r;
    let choque = false;
    for (let ty = Math.floor(c.y - r); ty <= Math.floor(c.y + r); ty++) {
      for (let tx = Math.floor(c.x - r); tx <= Math.floor(c.x + r); tx++) {
        if (pisable(tx, ty)) continue;
        const px = clamp(c.x, tx, tx + 1), py = clamp(c.y, ty, ty + 1);
        let dx = c.x - px, dy = c.y - py;
        const d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        choque = true;
        if (d2 > 1e-10) { const d = Math.sqrt(d2), em = r - d; c.x += dx / d * em; c.y += dy / d * em; }
        else {
          // Centro dentro de la casilla: sal por el lado más cercano.
          const izq = c.x - tx, der = tx + 1 - c.x, arr = c.y - ty, aba = ty + 1 - c.y;
          const m = Math.min(izq, der, arr, aba);
          if (m === izq) c.x = tx - r; else if (m === der) c.x = tx + 1 + r; else if (m === arr) c.y = ty - r; else c.y = ty + 1 + r;
        }
      }
    }
    return choque;
  }

  /** Si una rana acaba sobre el agua (p. ej., se cierra un puente), vuelve a tierra con un chapuzón. */
  comprobarAgua(r) {
    if (r.salto) return;
    const tx = Math.floor(r.x), ty = Math.floor(r.y);
    if (this.pisable(r.id, tx, ty)) return;
    const lugar = this.casillaCercana(r.id, tx, ty);
    if (!lugar) return;
    r.x = lugar[0] + .5; r.y = lugar[1] + .5; r.vx = r.vy = 0;
    this.emitir('chapuzon', { x: tx + .5, y: ty + .5, rana: r.id });
    this.herir(r, 1, r.x, r.y + 1, true, 'agua');
  }

  casillaCercana(rana, tx, ty) {
    for (let d = 1; d < 6; d++) for (let y = ty - d; y <= ty + d; y++) for (let x = tx - d; x <= tx + d; x++) {
      if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) === d && this.pisable(rana, x, y)) return [x, y];
    }
    return null;
  }

  intentarEmpujar(r, mx, my, dt) {
    const eje = Math.abs(mx) > Math.abs(my) ? [Math.sign(mx), 0] : [0, Math.sign(my)];
    const fx = Math.floor(r.x + eje[0] * (r.r + .12)), fy = Math.floor(r.y + eje[1] * (r.r + .12));
    if (!this.dentro(fx, fy)) return;
    const c = this.ocupante[this.i(fx, fy)];
    if (!c || (c.tipo !== 'tronco' && c.tipo !== 'bloque')) { r.empujando = 0; return; }
    // Alineado con el tronco (no empuja de refilón). Solar se va centrando sola mientras empuja,
    // salvo que la palanca la lleve claramente hacia un lado.
    const lateral = eje[0] ? Math.abs(r.y - (fy + .5)) : Math.abs(r.x - (fx + .5));
    if (r.id === 'solar' && (eje[0] ? Math.abs(my) : Math.abs(mx)) < .45) this.centrar(r, eje, fx, fy, dt);
    if (lateral > .34) return;
    if (r.id !== 'solar') {
      if (!this.avisoPeso || this.tiempo - this.avisoPeso > 4) { this.avisoPeso = this.tiempo; this.emitir('aviso', { texto: 'Pesa demasiado para Lunar. Pulsa CAMBIAR y que empuje Solar.', clave: 'peso' }); }
      return;
    }
    r.empujando = (r.empujando ?? 0) + dt;
    r.empuje = 1;
    if (r.empujando < EMPUJE_T) return;
    r.empujando = 0;
    this.empujar(c, eje[0], eje[1]);
  }

  centrar(r, eje, fx, fy, dt) {
    const falta = eje[0] ? fy + .5 - r.y : fx + .5 - r.x;
    const paso = clamp(falta, -AYUDA.centrar * dt, AYUDA.centrar * dt);
    if (Math.abs(paso) < 1e-4) return;
    this.moverCuerpo(r, eje[0] ? 0 : paso, eje[0] ? paso : 0, (x, y) => this.pisable(r.id, x, y));
  }

  empujar(c, dx, dy) {
    const nx = c.tx + dx, ny = c.ty + dy;
    if (!this.dentro(nx, ny)) return false;
    const k = this.i(nx, ny);
    if (this.tapaRana[k] || this.ocupante[k]) { this.emitir('tope', { x: c.x, y: c.y }); return false; }
    for (const e of this.enemigos) if (!e.vuela && Math.floor(e.x) === nx && Math.floor(e.y) === ny) return false;
    // No aplasta a la compañera.
    for (const r of Object.values(this.ranas)) if (Math.abs(r.x - (nx + .5)) < .5 + r.r && Math.abs(r.y - (ny + .5)) < .5 + r.r) return false;
    const suelo = this.suelo[k];
    if (suelo === SUELO.agua && this.plataforma[k] === 0) {
      if (c.tipo !== 'tronco') return false;
      // Solo cae donde hace de puente: al otro lado tiene que haber tierra. En el agua ancha (también en la acequia
      // crecida, que tira hacia la salida), se lo llevaría la corriente.
      if (!this.tierraFirme(nx + dx, ny + dy) || this.esCrecida[k]) {
        this.emitir('tope', { x: c.x, y: c.y });
        if (!this.avisoAncha || this.tiempo - this.avisoAncha > 5) { this.avisoAncha = this.tiempo; this.emitir('aviso', { texto: 'Ahí el agua es demasiado ancha: la corriente se llevaría el tronco.', clave: 'agua-ancha' }); }
        return false;
      }
      // El tronco cae al agua y queda flotando: un puente.
      this.cosas = this.cosas.filter(o => o !== c);
      this.plataforma[k] = 3;
      this.cosas.push({ id: siguienteId++, tipo: 'flotante', tx: nx, ty: ny, x: nx + .5, y: ny + .5, desde: [c.x, c.y], t: 0 });
      this.banderas.add(c.origen); this.banderas.add(`flota:${this.nivelId}:${nx},${ny}`);
      this.recalcular();
      this.emitir('tronco-agua', { x: nx + .5, y: ny + .5 });
      return true;
    }
    if (!PISABLE[suelo] && this.plataforma[k] < 2) return false;
    c.desde = [c.x, c.y]; c.deslizar = 0;
    c.tx = nx; c.ty = ny; c.x = nx + .5; c.y = ny + .5;
    this.recalcular();
    this.emitir('empuje', { x: c.x, y: c.y, cosa: c.tipo });
    // ¿Se ha quedado donde ya no sirve para nada? Entonces, al rato, vuelve a su sitio.
    if (c.casa && !c.sinMeta && !c.atasco && !this.puedeLlegar(c)) c.atasco = 1e-6;
    return true;
  }

  /** Tierra donde apoyar un tronco caído o andar (sin contar juncos, vasijas ni cosas que se empujan). */
  tierraFirme(x, y) {
    if (!this.dentro(x, y)) return false;
    const k = this.i(x, y), o = this.ocupante[k];
    if (o && !MOVIBLE.has(o.tipo)) return false;
    return PISABLE[this.suelo[k]] || this.plataforma[k] >= 2;
  }

  /** Metas de un bloque o tronco: las losas que aún faltan (bloque) o el agua estrecha donde hace de puente (tronco).
   *  `null` si ya no le queda nada que hacer. */
  metasDe(c) {
    if (c.tipo === 'tronco') return 'agua';
    const metas = new Set();
    for (const g of this.grupos.values()) {
      if (this.banderas.has('grupo:' + g.id)) continue;
      for (const p of g.placas) metas.add(this.i(p.tx, p.ty));
    }
    return metas.size ? metas : null;
  }

  /**
   * ¿Puede Solar llevar todavía este bloque o tronco a alguna meta? Búsqueda de empujones, como un Sokoban de
   * una sola caja: el estado es dónde está la caja y por qué lado la empujaron. Es optimista (juncos, vasijas,
   * bichos y la otra rana no cuentan como estorbo), así que solo dice «no» cuando de verdad no hay manera.
   */
  puedeLlegar(c, desde = null) {
    const metas = this.metasDe(c);
    if (!metas) return true;
    const W = this.ancho, n = W * this.alto, k0 = this.i(c.tx, c.ty);
    // La acequia crecida cuenta como orilla: cuando baje, se podrá andar y empujar por ella.
    const firme = k => PISABLE[this.suelo[k]] || this.plataforma[k] >= 2 || this.esCrecida[k] === 1;
    // Por dónde puede andar Solar (sin la caja): suelo firme sin cosas que no se quitan.
    const anda = new Uint8Array(n);
    for (let k = 0; k < n; k++) {
      const o = this.ocupante[k];
      anda[k] = firme(k) && (!o || o === c || o.tipo === 'juncos' || o.tipo === 'vasija') ? 1 : 0;
    }
    const cabe = k => { const o = this.ocupante[k]; return !o || o === c || o.tipo === 'juncos' || o.tipo === 'vasija'; };
    const esMeta = (t, dx, dy) => {
      if (metas === 'agua') {
        if (this.suelo[t] !== SUELO.agua || this.plataforma[t] !== 0 || this.esCrecida[t]) return false;
        const x = t % W + dx, y = Math.floor(t / W) + dy;
        return this.tierraFirme(x, y);
      }
      return metas.has(t) && anda[t];
    };
    if (metas !== 'agua' && metas.has(k0)) return true;
    const solar = this.ranas.solar;
    const inicio = desde ?? this.i(Math.floor(solar.x), Math.floor(solar.y));
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const visto = new Uint8Array(n * 5);
    const cola = [[k0, inicio]];
    visto[k0 * 5 + 4] = 1;
    const pila = new Int32Array(n), zona = new Uint16Array(n);
    let marca = 0;
    for (let i = 0; i < cola.length; i++) {
      const [b, f] = cola[i];
      // Zona por donde Solar anda con la caja en `b`.
      marca++;
      if (marca > 65000) { zona.fill(0); marca = 1; }
      let tope = 0;
      if (f !== b && anda[f]) { zona[f] = marca; pila[tope++] = f; }
      while (tope) {
        const k = pila[--tope], x = k % W, y = (k - x) / W;
        for (const [dx, dy] of DIRS) {
          const nx = x + dx, ny = y + dy;
          if (!this.dentro(nx, ny)) continue;
          const q = ny * W + nx;
          if (q === b || zona[q] === marca || !anda[q]) continue;
          zona[q] = marca; pila[tope++] = q;
        }
      }
      const bx = b % W, by = (b - bx) / W;
      for (let d = 0; d < 4; d++) {
        const [dx, dy] = DIRS[d];
        const px = bx - dx, py = by - dy, tx = bx + dx, ty = by + dy;
        if (!this.dentro(px, py) || !this.dentro(tx, ty)) continue;
        if (zona[py * W + px] !== marca) continue;
        const t = ty * W + tx;
        if (!cabe(t)) continue;
        if (esMeta(t, dx, dy)) return true;
        if (!firme(t)) continue;
        if (visto[t * 5 + d]) continue;
        visto[t * 5 + d] = 1;
        cola.push([t, b]);
      }
    }
    return false;
  }

  /** ¿Desde su sitio de salida, empujándolo por algún lado, llega a alguna meta? */
  llegaDesdeCasa(c) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = c.tx + dx, y = c.ty + dy;
      if (this.dentro(x, y) && this.tierraFirme(x, y) && this.puedeLlegar(c, this.i(x, y))) return true;
    }
    return false;
  }

  /** Lo que se quedó encajado vuelve a su sitio al rato (si su sitio está libre). */
  vigilarAtascos(dt) {
    for (const c of this.cosas) {
      if (!c.atasco || c.desde) continue;
      c.atasco += dt;
      if (c.atasco < 1.2) continue;
      const [hx, hy] = c.casa, k = this.i(hx, hy);
      if (this.ocupante[k] && this.ocupante[k] !== c) continue;
      if (Object.values(this.ranas).some(r => Math.abs(r.x - (hx + .5)) < .5 + r.r && Math.abs(r.y - (hy + .5)) < .5 + r.r)) continue;
      const de = [c.x, c.y];
      c.tx = hx; c.ty = hy; c.x = hx + .5; c.y = hy + .5; c.desde = null; c.atasco = 0;
      this.recalcular();
      this.emitir('atasco', { de, x: c.x, y: c.y, cosa: c.tipo });
      this.emitir('aviso', { texto: c.tipo === 'tronco' ? 'Ahí el tronco ya no servía de nada. Ha vuelto adonde estaba.' : 'Ahí el bloque se había quedado encajado. Ha vuelto adonde estaba.', clave: 'atasco' });
    }
  }

  // ───────────────────────── salto de Lunar ─────────────────────────
  /** Mejor sitio para aterrizar hacia donde mira Lunar (con ayuda: busca en un cono). */
  destinoSalto(r) {
    const [dx, dy] = r.dir;
    const x0 = r.x, y0 = r.y, cx = Math.floor(x0), cy = Math.floor(y0);
    let mejor = null, nota = -Infinity;
    const R = Math.ceil(SALTO_MAX) + 1;
    for (let ty = cy - R; ty <= cy + R; ty++) for (let tx = cx - R; tx <= cx + R; tx++) {
      if (tx === cx && ty === cy) continue;
      if (!this.pisable(r.id, tx, ty)) continue;
      const vx = tx + .5 - x0, vy = ty + .5 - y0, d = hyp(vx, vy);
      if (d < .85 || d > SALTO_MAX) continue;
      const largo = vx * dx + vy * dy, lado = Math.abs(vx * dy - vy * dx);
      if (largo <= 0 || lado > .55 + largo * .42) continue;
      if (!this.vueloLibre(x0, y0, tx + .5, ty + .5)) continue;
      // Prefiere cruzar agua (saltos útiles) y llegar lejos en la dirección elegida.
      const agua = this.cruzaAgua(x0, y0, tx + .5, ty + .5);
      const n = largo - lado * 1.4 + (agua ? 1.2 : 0) + (this.plataforma[this.i(tx, ty)] === 1 ? .4 : 0);
      if (n > nota) { nota = n; mejor = [tx + .5, ty + .5, agua]; }
    }
    return mejor;
  }

  vueloLibre(x0, y0, x1, y1) {
    const n = Math.ceil(hyp(x1 - x0, y1 - y0) / .2);
    for (let s = 1; s < n; s++) {
      const x = Math.floor(x0 + (x1 - x0) * s / n), y = Math.floor(y0 + (y1 - y0) * s / n);
      if (!this.dentro(x, y) || this.suelo[this.i(x, y)] === SUELO.muro || this.tapaRana[this.i(x, y)]) return false;
    }
    return true;
  }

  cruzaAgua(x0, y0, x1, y1) {
    const n = Math.ceil(hyp(x1 - x0, y1 - y0) / .2);
    for (let s = 1; s < n; s++) {
      const x = Math.floor(x0 + (x1 - x0) * s / n), y = Math.floor(y0 + (y1 - y0) * s / n);
      if (this.suelo[this.i(x, y)] === SUELO.agua && this.plataforma[this.i(x, y)] !== 2 && this.plataforma[this.i(x, y)] !== 3) return true;
    }
    return false;
  }

  saltar(r) {
    if (r.salto || r.espada || r.estado === 'herida') return false;
    const d = this.blancoPisoton(r) ?? this.destinoSalto(r);
    const destino = d ?? [r.x, r.y, false];
    r.salto = { x0: r.x, y0: r.y, x1: destino[0], y1: destino[1], t: 0, dur: d ? SALTO_DUR : .26, alto: d ? .9 : .35 };
    r.vx = r.vy = 0;
    const vx = destino[0] - r.x, vy = destino[1] - r.y;
    if (hyp(vx, vy) > .1) { r.cara = caraDe(vx, vy, r.cara); if (Math.abs(vx) > .15) r.flip = vx < 0; }
    this.emitir('salto', { x: r.x, y: r.y, rana: r.id, lejos: Boolean(d) });
    return true;
  }

  avanzarSalto(r, dt) {
    const s = r.salto;
    s.t += dt;
    const k = Math.min(1, s.t / s.dur);
    r.x = s.x0 + (s.x1 - s.x0) * k; r.y = s.y0 + (s.y1 - s.y0) * k;
    if (k >= 1) {
      r.salto = null;
      const sobre = this.plataforma[this.i(Math.floor(r.x), Math.floor(r.y))];
      this.emitir('aterriza', { x: r.x, y: r.y, rana: r.id, nenufar: sobre === 1 });
      this.pisoton(r);
    }
  }

  /** Dónde caería Lunar si saltara ahora, solo si el salto sirve de algo (cruza agua o cae sobre la
   *  Avispa clavada): para la marca de ayuda. `null` si no es Lunar la activa o no puede saltar. */
  previsionSalto() {
    const r = this.ranas[this.activa];
    if (r.id !== 'lunar' || r.salto || r.espada || r.remolino || r.estado === 'herida' || r.trofeo || this.trofeo || this.terminado) return null;
    const p = this.blancoPisoton(r);
    if (p) return { x: p[0], y: p[1], pisoton: true };
    const d = this.destinoSalto(r);
    return d && d[2] ? { x: d[0], y: d[1], pisoton: false } : null;
  }

  /** Si Lunar tiene delante a la Avispa clavada, el salto va a caerle encima (justo antes de su centro). */
  blancoPisoton(r) {
    const [dx, dy] = r.dir;
    for (const e of this.enemigos) {
      if (e.tipo !== 'jefe' || e.estado !== 'clavada' || e.muerto) continue;
      const vx = e.x - r.x, vy = e.y - r.y, d = hyp(vx, vy);
      const largo = vx * dx + vy * dy, lado = Math.abs(vx * dy - vy * dx);
      if (d > SALTO_MAX || (d > .5 && (largo <= 0 || lado > .6 + largo * .42))) continue;
      const [nx, ny] = d > .01 ? norm(vx, vy) : [0, 0];
      return [e.x - nx * Math.min(d, .3), e.y - ny * Math.min(d, .3), false];
    }
    return null;
  }

  /** La Avispa del Molino se queda mareada en el suelo: un golpe fuerte y más tiempo para darle. */
  marear(e) {
    e.hp -= 2; e.destello = .2; e.estado = 'mareada'; e.t = 0; e.golpesVentana = 0;
    this.emitir('golpe', { x: e.x, y: e.y - .4, enemigo: 'jefe', fuerte: true });
    this.pausaGolpe = .08;
    if (e.hp <= 0) this.matar(e);
  }

  /** Lunar cae encima de un caracol y lo deja panza arriba (su caparazón no para eso);
   *  encima de la Avispa clavada, la deja mareada (como el aguijón que devuelve Solar). */
  pisoton(r) {
    for (const e of this.enemigos) {
      if (e.tipo === 'jefe' && e.estado === 'clavada' && !e.muerto && r.id === 'lunar' && hyp(e.x - r.x, e.y - r.y) <= e.r + r.r + .25) {
        this.emitir('pisoton', { x: e.x, y: e.y, rana: r.id, jefe: true });
        this.marear(e);
        continue;
      }
      if (e.tipo !== 'caracol' || e.muerto || e.estado === 'volteado') continue;
      if (hyp(e.x - r.x, e.y - r.y) > e.r + r.r + .15) continue;
      this.voltear(e);
      this.emitir('pisoton', { x: e.x, y: e.y, rana: r.id });
    }
  }

  /** ¿Pisa la rana un rastro de babas? */
  enBaba(r) {
    for (const b of this.babas) if (Math.abs(b.x - r.x) < BABA.radio && Math.abs(b.y - r.y) < BABA.radio * .8) return true;
    return false;
  }

  // ───────────────────────── compañera ─────────────────────────
  seguir(p, lider, dt) {
    if (p.salto) { this.avanzarSalto(p, dt); return; }
    const d = hyp(lider.x - p.x, lider.y - p.y);
    if (p.espera) {
      p.vx *= .8; p.vy *= .8;
      // Se reúne cuando la otra vuelve a su lado.
      if (d < 1.5 && !lider.salto) { p.espera = false; this.emitir('reunidas', { rana: p.id }); }
      return;
    }
    // Mientras baja el agua por el caz, la compañera no se mete en él; si estaba dentro, sale a la orilla.
    const mojado = this.molino?.corre && !this.molino.llegado ? (x, y) => this.cazMojado(x, y) : null;
    p.aOrilla = Boolean(mojado?.(Math.floor(p.x), Math.floor(p.y)));
    if (p.aOrilla) { p.ruta = this.orillaDelCaz(p); p.rutaT = .22; p.sinCamino = false; }
    else {
      p.rutaT -= dt;
      if (p.rutaT <= 0 && !lider.salto) {
        p.rutaT = .22;
        // Si es la otra la que está en el caz, espera en la orilla (no es que no pueda seguirla).
        const enCaz = Boolean(mojado?.(Math.floor(lider.x), Math.floor(lider.y)));
        p.ruta = d > 1.25 && !enCaz ? this.ruta(p.id, p.x, p.y, lider.x, lider.y, mojado) : null;
        p.sinCamino = d > 1.6 && !p.ruta && !enCaz;
        if (!p.sinCamino) { p.sinCaminoT = 0; p.avisada = false; }
      }
    }
    // Si la otra se queda atrás un rato sin poder seguir, se avisa (una vez).
    if (p.sinCamino && !p.avisada) {
      p.sinCaminoT = (p.sinCaminoT ?? 0) + dt;
      if (p.sinCaminoT > .7) { p.avisada = true; this.emitir('sin-camino', { rana: p.id }); }
    }
    let tx = 0, ty = 0;
    if (p.ruta && (d > 1.15 || p.aOrilla)) {
      while (p.ruta.length > 1 && hyp(p.ruta[0][0] + .5 - p.x, p.ruta[0][1] + .5 - p.y) < .45) p.ruta.shift();
      const [cx, cy] = p.ruta[0];
      const objetivo = p.ruta.length === 1 && !p.aOrilla ? [lider.x, lider.y] : [cx + .5, cy + .5];
      const v = RANAS[p.id].vel * (d > 3.2 ? 1.25 : .95);
      const [nx, ny] = norm(objetivo[0] - p.x, objetivo[1] - p.y);
      tx = nx * v; ty = ny * v;
      p.dir = [nx, ny]; p.cara = caraDe(nx, ny, p.cara); if (Math.abs(nx) > .2) p.flip = nx < 0;
    }
    const k = 1 - Math.exp(-dt * 10);
    p.vx += (tx - p.vx) * k; p.vy += (ty - p.vy) * k;
    const antes = [p.x, p.y];
    this.moverCuerpo(p, p.vx * dt, p.vy * dt, (x, y) => this.pisable(p.id, x, y));
    p.andado += hyp(p.x - antes[0], p.y - antes[1]);
    p.escudo = false;
    this.comprobarAgua(p);
  }

  /** Mientras baja el agua, ¿es esta una casilla del caz que se va a mojar? (La pasarela no.) */
  cazMojado(x, y) {
    const m = this.molino;
    if (!m?.corre || m.llegado || !this.dentro(x, y)) return false;
    const k = this.i(x, y);
    return this.esCauce[k] === 1 && this.suelo[k] !== SUELO.agua && this.plataforma[k] < 2;
  }

  /** El camino más corto de la rana a una casilla fuera del caz mojado (la orilla o la pasarela). */
  orillaDelCaz(p) {
    const W = this.ancho, ini = this.i(Math.floor(p.x), Math.floor(p.y)), previo = new Map([[ini, -1]]), cola = [ini];
    while (cola.length) {
      const k = cola.shift(), x = k % W, y = (k / W) | 0;
      if (k !== ini && !this.cazMojado(x, y)) {
        const camino = [];
        for (let j = k; j !== ini; j = previo.get(j)) camino.unshift([j % W, (j / W) | 0]);
        return camino;
      }
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const nx = x + dx, ny = y + dy;
        if (!this.pisable(p.id, nx, ny) || previo.has(this.i(nx, ny))) continue;
        previo.set(this.i(nx, ny), k); cola.push(this.i(nx, ny));
      }
    }
    return null;
  }

  /** Camino por casillas (búsqueda en anchura, 8 direcciones sin cortar esquinas). `evita(x, y)`: casillas a rodear. */
  ruta(rana, x0, y0, x1, y1, evita = null) {
    const ax = Math.floor(x0), ay = Math.floor(y0), bx = Math.floor(x1), by = Math.floor(y1);
    if (!this.pisable(rana, bx, by)) return null;
    const pisable = evita ? (r, x, y) => this.pisable(r, x, y) && !evita(x, y) : (r, x, y) => this.pisable(r, x, y);
    const n = this.ancho * this.alto, previo = new Int32Array(n).fill(-1);
    const inicio = this.i(ax, ay), fin = this.i(bx, by);
    const cola = [inicio]; previo[inicio] = inicio;
    const V = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    while (cola.length) {
      const k = cola.shift();
      if (k === fin) break;
      const x = k % this.ancho, y = (k / this.ancho) | 0;
      for (const [dx, dy] of V) {
        const nx = x + dx, ny = y + dy;
        if (!pisable(rana, nx, ny)) continue;
        if (dx && dy && (!pisable(rana, x + dx, y) || !pisable(rana, x, y + dy))) continue;
        const nk = this.i(nx, ny);
        if (previo[nk] !== -1) continue;
        previo[nk] = k; cola.push(nk);
      }
    }
    if (previo[fin] === -1) return null;
    const camino = [];
    for (let k = fin; k !== inicio; k = previo[k]) camino.unshift([k % this.ancho, (k / this.ancho) | 0]);
    return camino.length ? camino : [[bx, by]];
  }

  // ───────────────────────── voltereta ─────────────────────────
  voltereta(r, [dx, dy]) {
    if (r.id !== 'solar' || r.espada || r.remolino || r.volteretaEspera > 0 || r.estado === 'herida' || r.trofeo) return false;
    if (!hyp(dx, dy)) [dx, dy] = r.dir;
    [dx, dy] = norm(dx, dy);
    r.voltereta = { t: 0, dx, dy };
    r.dir = [dx, dy]; r.cara = caraDe(dx, dy, r.cara); if (Math.abs(dx) > .2) r.flip = dx < 0;
    r.carga = 0; r.escudo = false;
    this.emitir('voltereta', { rana: r.id, x: r.x, y: r.y, dx, dy });
    return true;
  }

  rodar(r, dt) {
    const v = r.voltereta;
    v.t += dt;
    const k = Math.min(1, v.t / VOLTERETA.dur);
    const vel = VOLTERETA.vel * (1 - k * .55);
    r.vx = v.dx * vel; r.vy = v.dy * vel;
    const antes = [r.x, r.y];
    const choque = this.moverCuerpo(r, r.vx * dt, r.vy * dt, (x, y) => this.pisable(r.id, x, y));
    r.andado += hyp(r.x - antes[0], r.y - antes[1]);
    // Contra una pared, la voltereta se acaba ahí.
    if (choque && hyp(r.x - antes[0], r.y - antes[1]) < vel * dt * .3) { this.emitir('tope', { x: r.x + v.dx * .35, y: r.y + v.dy * .35 }); v.t = VOLTERETA.dur; }
    if (v.t >= VOLTERETA.dur) {
      r.voltereta = null; r.volteretaEspera = VOLTERETA.espera;
      r.vx *= .3; r.vy *= .3;
      this.emitir('fin-voltereta', { rana: r.id, x: r.x, y: r.y });
    }
    this.comprobarAgua(r);
  }

  // ───────────────────────── remolino ─────────────────────────
  girar(r) {
    if (r.salto || r.espada || r.remolino || r.voltereta || r.estado === 'herida') return false;
    r.remolino = { t: 0, golpeados: new Set() };
    r.carga = 0;
    this.emitir('remolino', { rana: r.id, x: r.x, y: r.y, radio: RANAS[r.id].remolino.radio });
    return true;
  }

  // ───────────────────────── espada ─────────────────────────
  blandir(r) {
    if (r.salto || r.estado === 'herida' || r.escudo) return false;
    if (r.espada) {
      // Encadenar: si ya va por la segunda mitad, el siguiente tajo sale en cuanto acabe.
      if (r.espada.t > RANAS[r.id].espada.dur * .45) r.espada.siguiente = true;
      return false;
    }
    // Cada tajo nuevo sale hacia donde apunta la palanca; si así no da a nadie, busca el bicho a tiro.
    if (r.palanca) { const [nx, ny] = r.palanca; r.dir = [nx, ny]; r.cara = caraDe(nx, ny, r.cara); if (Math.abs(nx) > .2) r.flip = nx < 0; }
    this.apuntar(r);
    r.espada = { t: 0, golpeados: new Set(), lado: (r.combo = ((r.combo ?? 0) + 1) % 2) };
    this.emitir('espada', { rana: r.id, x: r.x, y: r.y, dir: r.dir });
    return true;
  }

  /** Ayuda de puntería: si el tajo no va a dar a ningún bicho, gira hacia el más cercano a tiro.
   *  Con la palanca suelta vale cualquiera; con la palanca, solo los que quedan cerca de esa dirección. */
  apuntar(r) {
    const def = RANAS[r.id].espada;
    let mejor = null, dm = Infinity;
    for (const e of this.enemigos) {
      if (e.muerto || e.oculto || e.estado === 'dormido' || e.estado === 'entrada') continue;
      const ey = e.y - (e.vuela ? .25 : 0);
      if (this.enArco(r, e.x, ey, e.r)) return null;
      const vx = e.x - r.x, vy = ey - r.y, d = hyp(vx, vy);
      if (d < .01 || d > def.alcance + e.r + AYUDA.apunta) continue;
      if (r.palanca && Math.acos(clamp((vx * r.dir[0] + vy * r.dir[1]) / d, -1, 1)) > AYUDA.giro) continue;
      if (d < dm) { dm = d; mejor = [vx / d, vy / d]; }
    }
    if (!mejor) return null;
    // Si delante hay juncos o una vasija, lo que quiere es cortarlos.
    for (const c of this.cosas) if ((c.tipo === 'juncos' || c.tipo === 'vasija') && c.vivo && this.enArco(r, c.x, c.y, .42)) return null;
    const [nx, ny] = mejor;
    r.dir = [nx, ny]; r.cara = caraDe(nx, ny, r.cara); if (Math.abs(nx) > .2) r.flip = nx < 0;
    return mejor;
  }

  enArco(r, x, y, radio) {
    const def = RANAS[r.id].espada;
    const vx = x - r.x, vy = y - r.y, d = hyp(vx, vy);
    if (d > def.alcance + radio) return false;
    if (d < .35) return true;
    const cos = (vx * r.dir[0] + vy * r.dir[1]) / d;
    return Math.acos(clamp(cos, -1, 1)) <= def.angulo / 2 + Math.atan2(radio, d);
  }

  golpesDeEspada() {
    for (const r of Object.values(this.ranas)) {
      if (r.remolino) this.golpesDeRemolino(r);
      if (!r.espada) continue;
      const def = RANAS[r.id].espada, t = r.espada.t;
      if (t < def.desde || t > def.hasta) continue;
      for (const e of this.enemigos) {
        if (e.muerto || e.oculto || r.espada.golpeados.has(e.id) || e.estado === 'dormido' || e.estado === 'entrada') continue;
        if (!this.enArco(r, e.x, e.y - (e.vuela ? .25 : 0), e.r)) continue;
        r.espada.golpeados.add(e.id);
        this.danarEnemigo(e, def.dano, r);
      }
      for (const c of this.cosas) {
        if (r.espada.golpeados.has(c.id)) continue;
        if ((c.tipo === 'juncos' || c.tipo === 'vasija') && c.vivo && this.enArco(r, c.x, c.y, .42)) {
          r.espada.golpeados.add(c.id);
          c.vivo = false;
          this.recalcular();
          this.emitir(c.tipo === 'juncos' ? 'corte' : 'vasija', { x: c.x, y: c.y, presa: Boolean(c.presa) });
          this.soltar(c.x, c.y, c.presa ? 0 : c.tipo === 'juncos' ? .25 : .85, c.contiene);
        }
      }
    }
  }

  /** El remolino da a todo lo que hay alrededor, una vez a cada cosa. */
  golpesDeRemolino(r) {
    const def = RANAS[r.id].remolino, t = r.remolino.t, g = r.remolino.golpeados;
    if (t < .03 || t > def.dur - .05) return;
    const ya = barridoRemolino(r.id, t);
    for (const e of this.enemigos) {
      if (e.muerto || g.has(e.id) || e.estado === 'dormido' || e.estado === 'entrada') continue;
      if (e.oculto) continue;
      const dx = e.x - r.x, dy = e.y - (e.vuela ? .25 : 0) - r.y;
      if (hyp(dx, dy) > def.radio + e.r || !barrido(r.dir, ya, dx, dy, e.r)) continue;
      g.add(e.id);
      this.danarEnemigo(e, def.dano, r, { remolino: true });
    }
    for (const c of this.cosas) {
      if (g.has(c.id) || !(c.tipo === 'juncos' || c.tipo === 'vasija') || !c.vivo) continue;
      if (hyp(c.x - r.x, c.y - r.y) > def.radio + .3 || !barrido(r.dir, ya, c.x - r.x, c.y - r.y, .3)) continue;
      g.add(c.id);
      c.vivo = false;
      this.recalcular();
      this.emitir(c.tipo === 'juncos' ? 'corte' : 'vasija', { x: c.x, y: c.y, presa: Boolean(c.presa) });
      this.soltar(c.x, c.y, c.presa ? 0 : c.tipo === 'juncos' ? .25 : .85, c.contiene);
    }
  }

  soltar(x, y, prob, fijo) {
    if (fijo) { this.objetos.push({ id: siguienteId++, tipo: fijo, x, y, fase: 0, vida: Infinity, salto: 0 }); return; }
    if (this.rnd() > prob) return;
    const corazon = this.vida < this.vidaMax && this.rnd() < .4;
    this.objetos.push({ id: siguienteId++, tipo: corazon ? 'corazon' : 'luz', x, y, fase: this.rnd() * 6, vida: 9, salto: 0 });
  }

  danarEnemigo(e, dano, r, { remolino = false } = {}) {
    if (e.inv > 0) return;
    const vx = e.x - r.x, vy = e.y - r.y, [nx, ny] = norm(vx, vy);
    // El remolino tumba al escarabajo panza arriba, venga de donde venga.
    if (remolino && e.tipo === 'escarabajo' && e.estado !== 'aturdido') { e.estado = 'aturdido'; e.t = 0; this.emitir('trompazo', { x: e.x, y: e.y }); }
    else if (e.tipo === 'escarabajo' && e.estado !== 'aturdido') {
      // De frente, el caparazón para el golpe (Solar lo atraviesa a medias).
      const frente = (-nx * e.dir[0] - ny * e.dir[1]) > .35;
      if (frente) {
        dano = r.id === 'solar' ? 1 : 0;
        this.emitir('clanc', { x: e.x, y: e.y });
        r.vx -= nx * 4; r.vy -= ny * 4;
        if (!dano) { e.kx += nx * 3; e.ky += ny * 3; this.pausaGolpe = .04; return; }
      }
    }
    if (e.tipo === 'caracol' && e.estado !== 'volteado') {
      // El remolino lo voltea; cualquier otro golpe da en el caparazón, y el caracol se esconde dentro.
      if (remolino) { this.voltear(e); return; }
      this.emitir('clanc', { x: e.x, y: e.y - .2 });
      r.vx -= nx * 4; r.vy -= ny * 4;
      e.estado = 'concha'; e.t = 0; e.kx += nx * 2; e.ky += ny * 2;
      this.pausaGolpe = .04;
      this.emitir('aviso', { texto: 'El caparazón lo para todo. Un REMOLINO… o que Lunar le caiga encima de un SALTO.', clave: 'caracol' });
      return;
    }
    if (e.tipo === 'jefe' && e.estado !== 'clavada' && e.estado !== 'mareada') {
      this.emitir('clanc', { x: e.x, y: e.y - .6 });
      e.kx += nx * 2; e.ky += ny * 2;
      return;
    }
    // Ventanas para atacar: aturdido, clavada, panza arriba o recién aterrizado: el doble.
    if (['aturdido', 'clavada', 'mareada', 'volteado'].includes(e.estado) || (e.tipo === 'saltamontes' && e.estado === 'descanso')) dano *= 2;
    if (e.tipo === 'jefe') e.golpesVentana = (e.golpesVentana ?? 0) + 1;
    e.hp -= dano; e.inv = e.tipo === 'jefe' ? .3 : .22; e.destello = .16;
    if (e.tipo === 'saltamontes' && e.vuelo) { e.vuelo = null; e.z = 0; e.estado = 'descanso'; e.t = 0; } // derribado en el aire
    if (e.tipo !== 'jefe' && !e.nada) { e.kx += nx * 6; e.ky += ny * 6; }
    this.pausaGolpe = e.hp <= 0 ? .09 : .055;
    this.emitir('golpe', { x: e.x, y: e.y - (e.vuela ? .3 : .1), enemigo: e.tipo, fuerte: dano >= 2 });
    if (e.hp <= 0) this.matar(e);
    else if (e.tipo === 'pez') { e.estado = 'hunde'; e.t = 0; } // dolorido, se zambulle
  }

  voltear(e) {
    e.estado = 'volteado'; e.t = 0; e.kx = e.ky = 0;
    this.emitir('volteo', { x: e.x, y: e.y });
  }

  matar(e) {
    if (e.tipo === 'jefe') { e.estado = 'vencida'; e.t = 0; e.hp = 0; this.emitir('jefe-vencida', { x: e.x, y: e.y }); return; }
    e.muerto = true;
    this.emitir('muere', { x: e.x, y: e.y, enemigo: e.tipo, flip: e.flip, vuela: e.vuela });
    this.soltar(e.x, e.y, .7);
  }

  // ───────────────────────── enemigos ─────────────────────────
  pensar(e, dt) {
    e.t += dt; e.inv = Math.max(0, e.inv - dt); e.destello = Math.max(0, e.destello - dt); e.fase += dt;
    // Retroceso tras un golpe.
    if (e.kx || e.ky) {
      this.moverCuerpo(e, e.kx * dt, e.ky * dt, e.vuela ? (x, y) => this.libreParaVolar(x, y) : (x, y) => this.libreParaAndar(x, y));
      e.kx *= Math.exp(-dt * 9); e.ky *= Math.exp(-dt * 9);
      if (Math.abs(e.kx) + Math.abs(e.ky) < .05) e.kx = e.ky = 0;
    }
    const r = this.ranas[this.activa];
    const vx = r.x - e.x, vy = r.y - e.y, d = hyp(vx, vy);
    if (e.tipo === 'mosquito') this.mosquito(e, r, vx, vy, d, dt);
    else if (e.tipo === 'escarabajo') this.escarabajo(e, r, dt);
    else if (e.tipo === 'avispa') this.avispa(e, r, vx, vy, d, dt);
    else if (e.tipo === 'pez') this.pez(e, r, d, dt);
    else if (e.tipo === 'saltamontes') this.saltamontes(e, r, d, dt);
    else if (e.tipo === 'caracol') this.caracol(e, r, d, dt);
    else if (e.tipo === 'jefe') this.jefe(e, r, dt);
  }

  /** ¿Hay paso a pie en línea recta entre dos puntos? */
  lineaLibre(x0, y0, x1, y1) {
    const n = Math.ceil(hyp(x1 - x0, y1 - y0) / .3);
    for (let s = 1; s < n; s++) if (!this.libreParaAndar(Math.floor(x0 + (x1 - x0) * s / n), Math.floor(y0 + (y1 - y0) * s / n))) return false;
    return true;
  }

  /**
   * Pez escupidor: nada escondido bajo el agua; cuando ve a una rana sube a la superficie (burbujas: ¡aviso!),
   * le escupe una bola de barro y se queda arriba un momento. Solo se le puede dar entonces: con la espada desde
   * la orilla, o devolviéndole el barro con el escudo de Solar.
   */
  pez(e, r, d, dt) {
    const agua = (x, y) => this.sueloEn(x, y) === SUELO.agua && !this.esCrecida[this.i(x, y)];
    if (e.estado === 'bajo') {
      e.nado = (e.nado ?? 0) - dt;
      if (e.nado <= 0 || !e.rumbo) {
        e.nado = 1.2 + this.rnd() * 1.4;
        for (let i = 0; i < 8; i++) {
          const x = Math.floor(e.casa[0] + (this.rnd() - .5) * 5), y = Math.floor(e.casa[1] + (this.rnd() - .5) * 3);
          if (agua(x, y)) { e.rumbo = [x + .5, y + .5]; break; }
        }
      }
      if (e.rumbo) {
        const [nx, ny] = norm(e.rumbo[0] - e.x, e.rumbo[1] - e.y), lejos = hyp(e.rumbo[0] - e.x, e.rumbo[1] - e.y) > .1;
        if (lejos) { this.moverCuerpo(e, nx * 1.3 * dt, ny * 1.3 * dt, agua); e.dir = [nx, ny]; }
      }
      if (d < 5.2 && e.t > 1.3 && !r.salto) { e.estado = 'asoma'; e.t = 0; this.emitir('burbujas', { x: e.x, y: e.y }); }
    } else if (e.estado === 'asoma') {
      if (e.t > .6) { e.estado = 'escupe'; e.t = 0; this.escupir(e, r); }
    } else if (e.estado === 'escupe') {
      if (e.t > 1.0) { e.estado = 'hunde'; e.t = 0; }
    } else if (e.estado === 'hunde') {
      if (e.t > .32) { e.estado = 'bajo'; e.t = 0; e.nado = 0; this.emitir('chapoteo', { x: e.x, y: e.y }); }
    }
    e.oculto = e.estado === 'bajo';
    if (e.estado !== 'bajo') e.dir = norm(r.x - e.x, r.y - e.y);
    if (Math.abs(e.dir[0]) > .1) e.flip = e.dir[0] < 0;
  }

  escupir(e, r) {
    const [nx, ny] = norm(r.x - e.x, r.y - e.y);
    this.proyectiles.push({ id: siguienteId++, tipo: 'barro', x: e.x + nx * .3, y: e.y + ny * .3, vx: nx * 4.4, vy: ny * 4.4, t: 0, de: 'enemigo', origen: e.id });
    this.emitir('escupe', { x: e.x, y: e.y });
  }

  /**
   * Saltamontes: da saltitos por su prado. Si ve a una rana se agacha (¡aviso!) y marca dónde caerá;
   * salta en arco y al caer da un pisotón que hace daño alrededor. Después se queda un momento quieto: ahí, a por él.
   */
  saltamontes(e, r, d, dt) {
    if (e.vuelo) {
      const v = e.vuelo;
      v.t += dt;
      const k = Math.min(1, v.t / v.dur);
      e.x = v.x0 + (v.x1 - v.x0) * k; e.y = v.y0 + (v.y1 - v.y0) * k;
      e.z = Math.sin(k * Math.PI) * v.alto;
      if (k >= 1) {
        e.vuelo = null; e.z = 0;
        if (e.estado === 'salto') { e.estado = 'descanso'; e.t = 0; this.caer(e); }
      }
      return;
    }
    if (e.estado === 'ronda') {
      e.brinco = (e.brinco ?? .6 + this.rnd()) - dt;
      if (e.brinco <= 0) {
        e.brinco = .9 + this.rnd() * .9;
        const a = this.rnd() * TAU, dx = e.casa[0] - e.x, dy = e.casa[1] - e.y;
        // Saltitos al azar, pero sin alejarse mucho de su sitio.
        const [x, y] = hyp(dx, dy) > 2.2 ? [e.x + norm(dx, dy)[0] * .9, e.y + norm(dx, dy)[1] * .9] : [e.x + Math.cos(a) * .9, e.y + Math.sin(a) * .9];
        if (this.libreParaAndar(Math.floor(x), Math.floor(y)) && this.lineaLibre(e.x, e.y, x, y)) this.brincar(e, x, y, .32, .35);
      }
      if (d < 4.3 && e.t > .9 && !r.salto && this.lineaLibre(e.x, e.y, r.x, r.y)) {
        e.estado = 'agacha'; e.t = 0; e.blanco = [r.x, r.y];
        this.emitir('cri', { x: e.x, y: e.y });
      }
    } else if (e.estado === 'agacha') {
      if (e.t < .4) e.blanco = [r.x, r.y];
      if (e.t > .62) {
        const [x, y] = this.aterrizaje(e, e.blanco);
        e.estado = 'salto'; e.t = 0; e.blanco = [x, y];
        this.brincar(e, x, y, .5, 1.25);
        this.emitir('brinco', { x: e.x, y: e.y });
      }
    } else if (e.estado === 'descanso') {
      if (e.t > 1.05) { e.estado = 'ronda'; e.t = 0; e.blanco = null; }
    }
    if (Math.abs(r.x - e.x) > .1 && e.estado !== 'ronda') e.flip = r.x < e.x;
  }

  brincar(e, x, y, dur, alto) {
    e.vuelo = { x0: e.x, y0: e.y, x1: x, y1: y, t: 0, dur, alto };
    if (Math.abs(x - e.x) > .05) e.flip = x < e.x;
  }

  /** Dónde puede caer el saltamontes de camino al blanco (como mucho 3,4 casillas, y en suelo pisable). */
  aterrizaje(e, [bx, by]) {
    let dx = bx - e.x, dy = by - e.y;
    const d = hyp(dx, dy);
    if (d > 3.4) { dx *= 3.4 / d; dy *= 3.4 / d; }
    for (let k = 1; k > .2; k -= .1) {
      const x = e.x + dx * k, y = e.y + dy * k;
      if (this.libreParaAndar(Math.floor(x), Math.floor(y)) && this.libreParaAndar(Math.floor(x + .25), Math.floor(y)) && this.libreParaAndar(Math.floor(x - .25), Math.floor(y))) return [x, y];
    }
    return [e.x, e.y];
  }

  /** Pisotón al caer: daño alrededor (el escudo de frente lo para; saltando o rodando no toca). */
  caer(e) {
    this.emitir('pisotazo', { x: e.x, y: e.y });
    const r = this.ranas[this.activa];
    if (r.salto || r.voltereta || r.inv > 0 || hyp(r.x - e.x, r.y - e.y) > 1.05 + r.r) return;
    if (r.escudo && this.deFrente(r, e.x, e.y)) { this.emitir('clanc', { x: (e.x + r.x) / 2, y: (e.y + r.y) / 2 }); return; }
    this.herir(r, e.dano, e.x, e.y, false, e.tipo);
  }

  /**
   * Caracol acorazado: avanza despacio hacia la rana dejando un rastro de babas que frena. Cuando la tiene
   * cerca echa la cabeza atrás (¡aviso!) y da un cabezazo. El caparazón para la espada y las embestidas:
   * hay que voltearlo con un remolino o con un salto de Lunar encima, y entonces sí, a golpes.
   */
  caracol(e, r, d, dt) {
    if (e.estado === 'ronda') {
      const cerca = d < 5 && !r.salto;
      const [ox, oy] = cerca ? [r.x, r.y] : [e.casa[0] + Math.cos(e.fase * .4) * 1.5, e.casa[1] + Math.sin(e.fase * .3) * .8];
      let [nx, ny] = norm(ox - e.x, oy - e.y);
      if (e.desvio) { [nx, ny] = e.desvio.dir; e.desvio.t -= dt; if (e.desvio.t <= 0) e.desvio = null; }
      if (hyp(ox - e.x, oy - e.y) > .2) {
        const x0 = e.x, y0 = e.y;
        this.moverCuerpo(e, nx * .55 * dt, ny * .55 * dt, (x, y) => this.libreParaAndar(x, y));
        // Atascado contra algo: lo rodea por el lado que más le acerca a donde va.
        if (!e.desvio && hyp(e.x - x0, e.y - y0) < .55 * dt * .3) {
          const a = [-ny, nx], b = [ny, -nx], hacia = v => v[0] * (ox - e.x) + v[1] * (oy - e.y);
          const lado = hacia(a) >= hacia(b) ? a : b;
          e.desvio = { dir: Math.abs(lado[0]) > Math.abs(lado[1]) ? [Math.sign(lado[0]), 0] : [0, Math.sign(lado[1])], t: .9 };
        }
        e.dir = [nx, ny];
        e.rastro = (e.rastro ?? 0) + hyp(e.x - x0, e.y - y0);
        if (e.rastro > BABA.cada) {
          e.rastro = 0;
          this.babas.push({ x: e.x - nx * .3, y: e.y - ny * .2, vida: BABA.vida, giro: this.rnd() * TAU });
          if (this.babas.length > BABA.max) this.babas.shift();
        }
      }
      if (d < 1.5 && e.t > .8 && !r.salto) { e.estado = 'aviso'; e.t = 0; e.dir = norm(r.x - e.x, r.y - e.y); this.emitir('rasca', { x: e.x, y: e.y }); }
    } else if (e.estado === 'aviso') {
      if (e.t > .5) { e.estado = 'cabezazo'; e.t = 0; }
    } else if (e.estado === 'cabezazo') {
      if (e.t < .22) this.moverCuerpo(e, e.dir[0] * 4.2 * dt, e.dir[1] * 4.2 * dt, (x, y) => this.libreParaAndar(x, y));
      if (e.t > .5) { e.estado = 'ronda'; e.t = 0; }
    } else if (e.estado === 'concha') {
      if (e.t > 1.3) { e.estado = 'ronda'; e.t = 0; }
    } else if (e.estado === 'volteado') {
      if (e.t > 2.6) { e.estado = 'ronda'; e.t = 0; this.emitir('se-endereza', { x: e.x, y: e.y }); }
    }
    if (Math.abs(e.dir[0]) > .1 && e.estado !== 'volteado') e.flip = e.dir[0] < 0;
  }

  volar(e, vx, vy, dt) { this.moverCuerpo(e, vx * dt, vy * dt, (x, y) => this.libreParaVolar(x, y)); }

  mosquito(e, r, vx, vy, d, dt) {
    if (e.estado === 'ronda') {
      const a = e.fase * 1.3;
      const ox = e.casa[0] + Math.cos(a) * .9 - e.x, oy = e.casa[1] + Math.sin(a * 1.7) * .6 - e.y;
      this.volar(e, ox * 2.2, oy * 2.2, dt);
      if (d < 3.6 && e.t > 1.1 && !r.salto) { e.estado = 'aviso'; e.t = 0; e.blanco = [r.x, r.y]; this.emitir('zumbido', { x: e.x, y: e.y }); }
    } else if (e.estado === 'aviso') {
      e.blanco = [r.x, r.y];
      if (e.t > .5) { e.estado = 'picado'; e.t = 0; const [nx, ny] = norm(e.blanco[0] - e.x, e.blanco[1] - e.y); e.dir = [nx, ny]; }
    } else if (e.estado === 'picado') {
      this.volar(e, e.dir[0] * 7.5, e.dir[1] * 7.5, dt);
      if (e.t > .34) { e.estado = 'descanso'; e.t = 0; }
    } else if (e.estado === 'descanso') {
      if (e.t > .9) { e.estado = 'ronda'; e.t = 0; e.casa = [e.x, e.y]; }
    }
    if (Math.abs(vx) > .1) e.flip = vx < 0;
  }

  escarabajo(e, r, dt) {
    const lineaLibre = (x0, y0, x1, y1) => {
      const n = Math.ceil(hyp(x1 - x0, y1 - y0) / .3);
      for (let s = 1; s < n; s++) if (!this.libreParaAndar(Math.floor(x0 + (x1 - x0) * s / n), Math.floor(y0 + (y1 - y0) * s / n))) return false;
      return true;
    };
    if (e.estado === 'ronda') {
      if (!e.rumbo || e.t > e.cambio) {
        const opciones = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        e.rumbo = opciones[Math.floor(this.rnd() * 4)]; e.dir = e.rumbo; e.t = 0; e.cambio = 1 + this.rnd() * 1.4;
      }
      const choca = this.moverCuerpo(e, e.rumbo[0] * 1.1 * dt, e.rumbo[1] * 1.1 * dt, (x, y) => this.libreParaAndar(x, y));
      if (choca) e.cambio = 0;
      const dx = r.x - e.x, dy = r.y - e.y;
      const alineado = (Math.abs(dx) < .45 && Math.abs(dy) < 6) || (Math.abs(dy) < .45 && Math.abs(dx) < 6);
      if (alineado && !r.salto && e.t > .4 && lineaLibre(e.x, e.y, r.x, r.y)) {
        e.estado = 'aviso'; e.t = 0;
        e.dir = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
        this.emitir('rasca', { x: e.x, y: e.y });
      }
    } else if (e.estado === 'aviso') {
      if (e.t > .55) { e.estado = 'carga'; e.t = 0; }
    } else if (e.estado === 'carga') {
      const choca = this.moverCuerpo(e, e.dir[0] * 6.2 * dt, e.dir[1] * 6.2 * dt, (x, y) => this.libreParaAndar(x, y));
      if (choca || e.t > 1.6) {
        e.estado = choca ? 'aturdido' : 'ronda'; e.t = 0;
        if (choca) this.emitir('trompazo', { x: e.x + e.dir[0] * .4, y: e.y + e.dir[1] * .4 });
      }
    } else if (e.estado === 'aturdido') {
      if (e.t > 1.6) { e.estado = 'ronda'; e.t = 0; }
    }
    if (Math.abs(e.dir[0]) > .1) e.flip = e.dir[0] < 0;
  }

  avispa(e, r, vx, vy, d, dt) {
    if (e.estado === 'ronda') {
      // Vuela a media distancia, rodeando a la rana.
      const ang = Math.atan2(e.y - r.y, e.x - r.x) + dt * .9;
      const radio = d > 4.5 ? 2.6 : 2.8;
      const ox = r.x + Math.cos(ang) * radio - e.x, oy = r.y + Math.sin(ang) * radio - e.y;
      const lejos = d > 6;
      const [hx, hy] = lejos ? [e.casa[0] - e.x, e.casa[1] - e.y] : [ox, oy];
      this.volar(e, clamp(hx * 2, -2.6, 2.6), clamp(hy * 2, -2.6, 2.6), dt);
      if (!lejos && e.t > 1.6 && !r.salto) { e.estado = 'apunta'; e.t = 0; e.blanco = [r.x, r.y]; this.emitir('apunta', { x: r.x, y: r.y }); }
    } else if (e.estado === 'apunta') {
      if (e.t < .45) e.blanco = [r.x, r.y];
      if (e.t > .75) { e.estado = 'picado'; e.t = 0; e.desde = [e.x, e.y]; }
    } else if (e.estado === 'picado') {
      const k = Math.min(1, e.t / .26);
      e.x = e.desde[0] + (e.blanco[0] - e.desde[0]) * k; e.y = e.desde[1] + (e.blanco[1] - e.desde[1]) * k;
      if (k >= 1) { e.estado = 'clavada'; e.t = 0; this.emitir('clavada', { x: e.x, y: e.y }); }
    } else if (e.estado === 'clavada') {
      if (e.t > 1.15) { e.estado = 'ronda'; e.t = 0; }
    }
    if (Math.abs(vx) > .1) e.flip = vx < 0;
  }

  /**
   * La Avispa del Molino. Fase 1: vuela en círculos, marca a la rana y se lanza en picado; al fallar se queda
   * clavada (¡a por ella!), pero tras dos golpes se sacude y sube. Fase 2 (media vida): además escupe aguijones
   * que Solar puede devolver con el escudo. El trabajo es de las dos: el aguijón que devuelve Solar, o Lunar
   * cayéndole encima de un salto mientras está clavada, la dejan mareada en el suelo.
   */
  jefe(e, r, dt) {
    const arena = this.nivel.arena;
    const cx = arena.x, cy = arena.y;
    const furia = e.hp <= e.hpMax / 2;
    if (e.estado === 'dormido') return;
    if (e.estado === 'entrada') {
      e.y = e.casa[1] - 3 + Math.min(1, e.t / 1.6) * 3; e.x = e.casa[0];
      if (e.t > 2.2) { e.estado = 'vuelo'; e.t = 0; e.picados = 0; }
      return;
    }
    if (e.estado === 'vencida') {
      e.y += dt * .4;
      if (e.t > 2.6 && !e.muerto) { e.muerto = true; this.jefeVencida(e); }
      return;
    }
    if (furia && !this.avisoFuria) { this.avisoFuria = true; this.emitir('jefe-furia', {}); }
    if (e.estado === 'vuelo') {
      const ang = e.fase * (furia ? .95 : .7);
      const tx = cx + Math.cos(ang) * 3.1, ty = cy - .8 + Math.sin(ang * 2) * 1.6;
      this.volar(e, (tx - e.x) * 2.4, (ty - e.y) * 2.4, dt);
      e.flip = r.x < e.x;
      if (furia) {
        e.disparo = (e.disparo ?? .9) - dt;
        if (e.disparo <= 0) { e.disparo = 1.5; this.aguijon(e, r); }
      }
      if (e.t > (furia ? 2.6 : 2.0)) { e.estado = 'apunta'; e.t = 0; e.blanco = [r.x, r.y]; this.emitir('apunta', { x: r.x, y: r.y, jefe: true }); }
    } else if (e.estado === 'apunta') {
      if (e.t < .5) e.blanco = [r.x, r.y];
      if (e.t > (furia ? .66 : .8)) { e.estado = 'picado'; e.t = 0; e.desde = [e.x, e.y]; this.emitir('picado', { jefe: true }); }
    } else if (e.estado === 'picado') {
      const k = Math.min(1, e.t / .3);
      e.x = e.desde[0] + (e.blanco[0] - e.desde[0]) * k; e.y = e.desde[1] + (e.blanco[1] - e.desde[1]) * k;
      if (k >= 1) {
        e.estado = 'clavada'; e.t = 0; e.picados = (e.picados ?? 0) + 1; e.golpesVentana = 0;
        this.emitir('clavada', { x: e.x, y: e.y, jefe: true });
      }
    } else if (e.estado === 'clavada' || e.estado === 'mareada') {
      const dura = e.estado === 'mareada' ? 2.2 : (furia ? 1.2 : 1.5);
      if (e.t > dura || e.golpesVentana >= 2) { e.estado = 'sacude'; e.t = 0; this.emitir('sacude', { x: e.x, y: e.y }); }
    } else if (e.estado === 'sacude') {
      if (e.t > .35) { e.estado = 'sube'; e.t = 0; }
    } else if (e.estado === 'sube') {
      this.volar(e, 0, -3, dt);
      if (e.t > .5) { e.estado = 'vuelo'; e.t = furia ? .8 : 0; }
    }
  }

  aguijon(e, r) {
    const [nx, ny] = norm(r.x - e.x, r.y - (e.y - .3));
    this.proyectiles.push({ id: siguienteId++, tipo: 'aguijon', x: e.x, y: e.y - .3, vx: nx * 5.2, vy: ny * 5.2, t: 0, de: 'jefe', origen: e.id });
    this.emitir('aguijon', { x: e.x, y: e.y });
  }

  moverProyectiles(dt) {
    for (const p of this.proyectiles) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const tx = Math.floor(p.x), ty = Math.floor(p.y);
      if (!this.libreParaVolar(tx, ty) || p.t > 3) { p.fin = true; continue; }
      // El dueño del disparo: el aguijón devuelto vuelve a la avispa, el barro devuelto al pez.
      const dueno = this.enemigos.find(e => e.id === p.origen && !e.muerto && e.estado !== 'vencida');
      const altura = e => (e.tipo === 'jefe' ? .3 : .1);
      if (p.de !== 'rana') {
        const r = this.ranas[this.activa];
        if (!r.salto && !r.voltereta && hyp(p.x - r.x, p.y - r.y) < .45) {
          if (r.escudo && this.deFrente(r, p.x, p.y)) {
            // ¡Devuelto!
            const [nx, ny] = dueno ? norm(dueno.x - p.x, dueno.y - altura(dueno) - p.y) : norm(-p.vx, -p.vy);
            p.vx = nx * 7; p.vy = ny * 7; p.de = 'rana'; p.t = 0;
            this.emitir('devuelto', { x: p.x, y: p.y, proyectil: p.tipo });
          } else { p.fin = true; this.herir(r, 1, p.x, p.y, false, p.tipo); if (p.tipo === 'barro') this.emitir('salpica', { x: p.x, y: p.y }); }
        }
      } else if (dueno) {
        // Lo devuelto busca a quien lo lanzó.
        const [nx, ny] = norm(dueno.x - p.x, dueno.y - altura(dueno) - p.y);
        const v = hyp(p.vx, p.vy), k = Math.min(1, dt * 6);
        const [dx, dy] = norm(p.vx + (nx * v - p.vx) * k, p.vy + (ny * v - p.vy) * k);
        p.vx = dx * v; p.vy = dy * v;
        if (!dueno.oculto && hyp(p.x - dueno.x, p.y - (dueno.y - altura(dueno))) < dueno.r + .3) {
          p.fin = true;
          if (dueno.tipo === 'jefe') this.marear(dueno);
          else this.danarEnemigo(dueno, 2, { x: p.x - p.vx * .1, y: p.y - p.vy * .1, vx: 0, vy: 0, id: 'solar' });
        }
      }
    }
    this.proyectiles = this.proyectiles.filter(p => !p.fin);
  }

  deFrente(r, x, y) {
    const [nx, ny] = norm(x - r.x, y - r.y);
    return nx * r.dir[0] + ny * r.dir[1] > .25;
  }

  contactos() {
    const r = this.ranas[this.activa];
    if (r.salto || r.inv > 0 || r.voltereta) return;
    for (const e of this.enemigos) {
      if (e.muerto || e.oculto || e.nada || e.estado === 'dormido' || e.estado === 'entrada' || e.estado === 'vencida') continue;
      if (e.tipo === 'saltamontes' && (e.z > .25 || e.estado === 'descanso')) continue; // por encima, o recién caído
      if (e.tipo === 'caracol' && (e.estado === 'concha' || e.estado === 'volteado')) continue;
      const alto = e.vuela && !['picado', 'clavada', 'mareada'].includes(e.estado) ? .25 : 0;
      if (hyp(e.x - r.x, e.y - alto - r.y) > e.r + r.r - .05) continue;
      if (e.tipo === 'escarabajo' && e.estado === 'aturdido') continue;
      if (e.estado === 'clavada' || e.estado === 'mareada' || e.estado === 'sacude') continue;
      if (e.tipo === 'jefe' && e.estado !== 'picado') continue; // vuela alto: solo hace daño al lanzarse
      if (r.escudo && this.deFrente(r, e.x, e.y)) {
        // El escudo de Solar para el golpe; el escarabajo que embiste se queda aturdido.
        const [nx, ny] = norm(e.x - r.x, e.y - r.y);
        e.kx += nx * 5; e.ky += ny * 5;
        if (e.tipo === 'escarabajo' && e.estado === 'carga') { e.estado = 'aturdido'; e.t = 0; this.emitir('trompazo', { x: e.x, y: e.y }); }
        else this.emitir('clanc', { x: (e.x + r.x) / 2, y: (e.y + r.y) / 2 });
        continue;
      }
      const dano = e.tipo === 'escarabajo' && e.estado !== 'carga' ? 1 : e.dano;
      this.herir(r, e.tipo === 'mosquito' ? 1 : dano, e.x, e.y, false, e.tipo);
      if (e.tipo === 'mosquito' && e.estado === 'picado') { e.estado = 'descanso'; e.t = 0; }
      break;
    }
  }

  /** `causa`: qué ha hecho daño (el tipo de enemigo, 'barro', 'aguijon' o 'agua'); la pantalla de caer da la pista de eso. */
  herir(r, dano, desdeX, desdeY, sinEmpuje = false, causa = null) {
    if (r.inv > 0 || this.terminado) return;
    this.vida = Math.max(0, this.vida - dano);
    this.ultimaCausa = causa;
    r.inv = 1.1; r.estado = 'herida'; r.t = 0; r.espada = null; r.carga = 0; r.remolino = null; r.voltereta = null;
    if (!sinEmpuje) { const [nx, ny] = norm(r.x - desdeX, r.y - desdeY); r.vx = nx * 7; r.vy = ny * 7; }
    this.pausaGolpe = .1;
    this.emitir('herida', { rana: r.id, x: r.x, y: r.y, vida: this.vida, causa });
    if (this.vida <= 0) { this.terminado = true; this.banderas.add('cayo'); this.emitir('derrota', { causa, rana: r.id }); }
  }

  /** Tras perder: de vuelta a la última entrada, con la vida llena. Lo resuelto sigue resuelto. */
  reintentar() {
    this.vida = this.vidaMax;
    this.terminado = false;
    this.cargar(this.nivelId, this.checkpoint);
  }

  // ───────────────────────── objetos, losas, mecanismos ─────────────────────────
  recoger(dt) {
    const r = this.ranas[this.activa];
    const otra = this.ranas[this.activa === 'solar' ? 'lunar' : 'solar'];
    for (const o of this.objetos) {
      o.fase += dt; o.vida -= dt;
      if (o.vida <= 0) { o.fin = true; continue; }
      let cerca = null, dm = Infinity;
      for (const q of [r, otra]) { const d = hyp(q.x - o.x, q.y - o.y); if (d < dm && !q.salto) { dm = d; cerca = q; } }
      if (cerca && dm < 1.3 && o.tipo === 'luz') {
        // Las luciérnagas se acercan solas.
        const [nx, ny] = norm(cerca.x - o.x, cerca.y - o.y);
        o.x += nx * dt * 4.5; o.y += ny * dt * 4.5;
      }
      if (cerca && dm < .5) {
        o.fin = true;
        if (o.tipo === 'luz') { this.luces++; if (o.clave) this.banderas.add(o.clave); this.emitir('luz', { x: o.x, y: o.y, total: this.luces }); }
        if (o.tipo === 'corazon') { this.vida = Math.min(this.vidaMax, this.vida + 2); this.emitir('corazon', { x: o.x, y: o.y }); }
      }
    }
    this.objetos = this.objetos.filter(o => !o.fin);
  }

  losas(dt) {
    for (const p of this.placas) {
      let pulsada = false;
      for (const r of Object.values(this.ranas)) {
        if (r.salto) continue;
        if (Math.abs(r.x - p.x) < .46 && Math.abs(r.y - p.y) < .46 && (!p.pesada || r.id === 'solar')) pulsada = true;
        else if (p.pesada && r.id === 'lunar' && Math.abs(r.x - p.x) < .4 && Math.abs(r.y - p.y) < .4) {
          if (!p.avisada || this.tiempo - p.avisada > 5) { p.avisada = this.tiempo; this.emitir('aviso', { texto: 'No se mueve. Esta losa necesita a alguien con más… peso.', clave: 'losa-pesada' }); }
        }
      }
      const c = this.ocupante[this.i(p.tx, p.ty)];
      p.porBloque = Boolean(c && (c.tipo === 'bloque' || c.tipo === 'tronco') && !c.desde);
      if (p.porBloque) pulsada = true;
      if (pulsada !== p.pulsada) { p.pulsada = pulsada; this.emitir(pulsada ? 'losa' : 'losa-suelta', { x: p.x, y: p.y }); }
    }
    for (const g of this.grupos.values()) {
      if (!g.placas.length) continue;
      const todas = g.placas.every(p => p.pulsada);
      // Un bloque encima deja la losa pulsada para siempre.
      if (!g.fijo && todas && g.placas.every(p => p.porBloque)) { g.fijo = true; g.activo = false; }
      if (g.fijo) {
        if (todas && !g.activo) { g.activo = true; this.banderas.add('grupo:' + g.id); this.alActivar(g); }
      } else if (todas !== g.activo) { g.activo = todas; if (todas) this.alActivar(g); else this.aplicarGrupos(); }
    }
    void dt;
  }

  alActivar(g) {
    this.emitir('mecanismo', { grupo: g.id, aviso: g.aviso });
    // Lo que se dicen las ranas al conseguirlo (una sola vez).
    if (g.dialogo && !g.dicho) { g.dicho = true; this.emitir('dialogo', { lineas: g.dialogo }); }
    this.aplicarGrupos();
  }

  aplicarGrupos(inicio = false) {
    for (const g of this.grupos.values()) for (const m of g.mecanismos) {
      if (m.tipo === 'puente') {
        const k = this.i(m.tx, m.ty);
        const activo = g.activo && !g.cerradoPorJefe;
        if (activo) { this.plataforma[k] = 2; if (inicio) m.extension = 1; }
        else if (this.plataforma[k] === 2) this.plataforma[k] = 0;
      }
      if (m.tipo === 'puerta' && inicio) m.abierta = this.puertaAbierta(m) ? 1 : 0;
    }
    this.recalcular();
  }

  mecanismos(dt) {
    for (const g of this.grupos.values()) for (const m of g.mecanismos) {
      if (m.tipo === 'puente') {
        // El puente se tiende tabla a tabla (más tarde cuanto más lejos de la losa).
        const objetivo = this.plataforma[this.i(m.tx, m.ty)] === 2 ? 1 : 0;
        const retraso = (m.orden ?? 0) * .07;
        m.reloj = objetivo ? (m.reloj ?? 0) + dt : 0;
        if (objetivo && m.reloj > retraso) m.extension = Math.min(1, m.extension + dt * 4);
        if (!objetivo) m.extension = Math.max(0, m.extension - dt * 4);
      }
      if (m.tipo === 'puerta') {
        const objetivo = this.puertaAbierta(m) ? 1 : 0;
        m.abierta += Math.sign(objetivo - m.abierta) * Math.min(Math.abs(objetivo - m.abierta), dt * 3);
      }
    }
    for (const c of this.cosas) {
      if (c.desde && c.tipo !== 'flotante') { c.deslizar = Math.min(1, (c.deslizar ?? 0) + dt / .22); if (c.deslizar >= 1) c.desde = null; }
      if (c.tipo === 'flotante') c.t += dt;
    }
  }

  dentroDe(d, r) { return !r.salto && r.x >= d.x && r.x <= d.x + d.w && r.y >= d.y && r.y <= d.y + d.h; }

  /** Zonas del mapa que hacen algo al ENTRAR en ellas (no mientras se está dentro). */
  disparar() {
    const r = this.ranas[this.activa];
    for (const d of this.disparadores) {
      const dentro = this.dentroDe(d, r) && (!d.solo || d.solo === r.id);
      const entra = dentro && !d.dentro;
      d.dentro = dentro;
      if (!entra || d.hecho) continue;
      if (d.bandera && this.banderas.has('disp:' + d.bandera)) { d.hecho = true; continue; }
      if (d.requiere && !this.banderas.has(d.requiere)) continue;
      if (d.bandera) { d.hecho = true; this.banderas.add('disp:' + d.bandera); }
      if (d.checkpoint) { this.checkpoint = d.checkpoint; this.emitir('guardar', {}); }
      if (d.aviso) this.emitir('aviso', { texto: d.aviso, clave: d.bandera });
      if (d.dialogo) this.emitir('dialogo', { lineas: d.dialogo });
      if (d.jefe) this.despertarJefe();
      if (d.salida) { this.saliendo = { ...d.salida }; this.emitir('salida', { ...d.salida }); }
    }
  }

  /** Tras el fundido de una salida: pasa al otro nivel. */
  irA(nivel = this.saliendo?.nivel, entrada = this.saliendo?.entrada) {
    this.saliendo = null;
    this.cargar(nivel, entrada);
    this.emitir('guardar', {});
  }

  despertarJefe() {
    const e = this.enemigos.find(x => x.tipo === 'jefe');
    if (!e || e.estado !== 'dormido') return;
    e.estado = 'entrada'; e.t = 0;
    for (const g of this.grupos.values()) if (g.id === this.nivel.arena.cierra) { g.cerradoPorJefe = true; }
    // La compañera entra también (si se había quedado atrás, llega de un salto).
    const a = this.ranas[this.activa], b = this.ranas[this.activa === 'solar' ? 'lunar' : 'solar'];
    const sitio = this.casillaCercana(b.id, Math.floor(a.x), Math.floor(a.y));
    if (sitio && hyp(b.x - a.x, b.y - a.y) > 1.6) { b.x = sitio[0] + .5; b.y = sitio[1] + .5; }
    b.espera = false; b.salto = null; b.vx = b.vy = 0;
    this.aplicarGrupos();
    this.emitir('jefe-aparece', { nombre: this.nivel.arena.nombre ?? 'La Avispa del Molino' });
    if (this.nivel.arena.dialogo) this.emitir('dialogo', { lineas: this.nivel.arena.dialogo });
  }

  jefeVencida(e) {
    this.banderas.add('jefe:' + this.nivelId);
    for (const g of this.grupos.values()) g.cerradoPorJefe = false;
    const premio = this.nivel.arena.premio;
    if (premio) {
      for (const c of this.cosas) if (c.tipo === 'cofre' && c.oculto === 'jefe:' + this.nivelId) { c.escondido = false; this.emitir('aparece', { x: c.x, y: c.y }); }
    }
    const suelo = Math.min(e.y, this.nivel.arena.y + 1);
    this.objetos.push({ id: siguienteId++, tipo: 'corazon', x: e.x, y: suelo, fase: 0, vida: Infinity, salto: 0 });
    this.vidaMax += 2; this.vida = this.vidaMax;
    this.aplicarGrupos();
    this.emitir('jefe-fin', { vidaMax: this.vidaMax, x: e.x, y: suelo });
    if (this.nivel.arena.dialogoFin) this.emitir('dialogo', { lineas: this.nivel.arena.dialogoFin });
  }

  // ───────────────────────── el caz y la rueda del molino ─────────────────────────
  /**
   * El caz de salida del molino (casillas marcadas con `cauce` en la leyenda): seco hasta que la rueda vuelve a
   * cantar. El agua lo recorre desde `def.desde` (bajo la rueda), casilla a casilla, en el orden de este recorrido.
   * Ya lleno si la piedra está puesta y el agua llegó otra vez (`def.bandera`).
   */
  prepararCauce(def, casillas = []) {
    const W = this.ancho;
    this.cauce = []; this.esCauce = new Uint8Array(W * this.alto); this.molino = null;
    if (!def || !casillas.length) return;
    const en = new Map(casillas.map(([x, y]) => [y * W + x, { x, y, d: Infinity, dx: 0, dy: 1, lleno: 0 }]));
    for (const k of en.keys()) this.esCauce[k] = 1;
    const ini = en.get(def.desde[1] * W + def.desde[0]);
    if (!ini) throw new Error('El caz no empieza en ' + def.desde);
    ini.d = 0;
    const cola = [ini];
    while (cola.length) {
      const c = cola.shift();
      for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
        const n = en.get((c.y + dy) * W + c.x + dx);
        if (!n || n.d <= c.d + 1) continue;
        n.d = c.d + 1; n.dx = dx; n.dy = dy; cola.push(n);
      }
    }
    this.cauce = [...en.values()].filter(c => c.d < Infinity).sort((a, b) => a.d - b.d);
    // Por dónde sale el agua al final: hacia el agua que ya había.
    const boca = this.cauce[this.cauce.length - 1];
    for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) if (this.sueloEn(boca.x + dx, boca.y + dy) === SUELO.agua && !this.esCauce[this.i(boca.x + dx, boca.y + dy)]) { boca.sale = [dx, dy]; break; }
    const canta = this.objetosClave.has(def.objeto), lleno = canta && this.banderas.has(def.bandera);
    for (const c of this.cauce) if (lleno) { c.lleno = 1; this.suelo[this.i(c.x, c.y)] = SUELO.agua; }
    if (canta) {
      this.molino = lleno
        ? { t: 99, ang: 0, vel: RUEDA.vel, arranca: false, nota: CANCION_RUEDA.length, notaEn: -99, llegado: true }
        : { t: 0, ang: 0, vel: 0, arranca: true, nota: 0, notaEn: -99, crujio: false, corre: false, llegado: false };
    }
  }

  /** ¿Está la rueda arrancando y cantando su frase? (Hasta un poco después de la última nota.) */
  cantando() {
    const m = this.molino;
    return Boolean(m?.arranca) && m.t < RUEDA.primera + CANCION_RUEDA[CANCION_RUEDA.length - 1].en + RUEDA.fin;
  }

  /** ¿Ha llegado ya el agua al final del caz? (Sin caz, sí.) */
  aguaLlegada() { return !this.nivel.cauce || !this.cauce.length || Boolean(this.molino?.llegado); }

  /** De 0 (lejos) a 1 (al lado): lo cerca que está la rana activa de la rueda (para el volumen de su canción). */
  cercaDeRueda() {
    const r = this.ranas?.[this.activa], [x, y] = this.nivel.cauce?.rueda ?? [0, 0];
    return r ? clamp(1 - (hyp(r.x - x, r.y - y) - 3) / 12, .3, 1) : 1;
  }

  /**
   * La rueda, cuando vuelve la piedra cantora: al llegar al patio cruje, arranca despacio, canta el principio de
   * la Canción de la Charca (un poco desafinada) y suelta el agua por el caz.
   */
  moverMolino(dt) {
    const m = this.molino;
    if (!m) return;
    m.t += dt;
    const [x, y] = this.nivel.cauce.rueda;
    if (m.arranca && !m.crujio && m.t >= RUEDA.cruje) { m.crujio = true; this.emitir('rueda-cruje', { x, y, cerca: this.cercaDeRueda() }); }
    const meta = !m.arranca || m.t >= RUEDA.cruje ? RUEDA.vel : 0;
    // Arranca despacio, como algo pesado que lleva tres noches quieto.
    m.vel += (meta - m.vel) * Math.min(1, dt * (m.arranca ? .55 : 3));
    m.ang += m.vel * dt;
    while (m.arranca && m.nota < CANCION_RUEDA.length && m.t >= RUEDA.primera + CANCION_RUEDA[m.nota].en) {
      m.notaEn = this.tiempo; m.fuerza = m.nota === 0 ? 1 : .55;
      this.emitir('rueda-nota', { ...CANCION_RUEDA[m.nota], i: m.nota, x, y, cerca: this.cercaDeRueda() });
      m.nota++;
    }
    if (m.arranca && !m.corre && m.t >= RUEDA.agua) {
      m.corre = true;
      const c = this.cauce[0];
      this.emitir('agua-corre', { x: c.x + .5, y: c.y + .2 });
    }
    if (m.corre && !m.llegado) this.llenarCauce(m.t - RUEDA.agua);
  }

  /** El agua avanza por el caz. Una casilla con una rana encima se moja, pero no se vuelve agua hasta que se aparta. */
  llenarCauce(seg) {
    const m = this.molino, frente = seg * RUEDA.aguaVel;
    let todo = true;
    for (const c of this.cauce) {
      c.lleno = clamp(frente - c.d, 0, 1);
      if (c.lleno < 1) { todo = false; continue; }
      const k = this.i(c.x, c.y);
      if (this.suelo[k] === SUELO.agua) continue;
      const encima = this.plataforma[k] < 2 && Object.values(this.ranas).some(r => !r.salto && Math.floor(r.x) === c.x && Math.floor(r.y) === c.y);
      c.mojando = encima;
      if (encima) { todo = false; continue; }
      this.suelo[k] = SUELO.agua;
    }
    if (!todo) return;
    m.llegado = true;
    this.banderas.add(this.nivel.cauce.bandera);
    const b = this.cauce[this.cauce.length - 1], [sx, sy] = b.sale ?? [b.dx, b.dy];
    this.emitir('agua-llega', { x: b.x + .5 + sx * .6, y: b.y + .5 + sy * .6 });
    const carpa = this.cosas.find(c => c.tipo === 'carpa' && c.espera);
    if (carpa) { carpa.espera = false; this.emitir('burbujas', { x: carpa.x, y: carpa.y }); }
    this.emitir('guardar', {});
  }

  /**
   * La vuelta acaba al llegar al agua de la acequia (nivel.final.zona) con el agua ya allí y la canción acabada,
   * o, si no se va, a los `espera` segundos. Entonces habla la Abuela Carpa y después viene el epílogo.
   */
  revisarFinal(dt) {
    const f = this.final, def = this.nivel.final;
    if (!f || f.hecho) return;
    f.t += dt;
    const cantada = !this.cantando();
    // Sin el agua no hay Abuela Carpa: si una rana se queda dentro del caz, se la espera.
    if (!this.aguaLlegada()) return;
    if (!(cantada && this.dentroDe(def.zona, this.ranas[this.activa])) && f.t < def.espera) return;
    f.hecho = true;
    this.emitir('final', { lineas: def.dialogo });
  }

  // ───────────────────────── la acequia crecida ─────────────────────────
  /**
   * La acequia crecida (casillas marcadas con `crecida` en la leyenda): agua hasta que se cortan los juncos de la
   * presa. Cada casilla sabe hacia dónde se retira el agua (`dx`, `dy`: hacia la acequia de siempre) y cuándo le
   * toca secarse (`d`: antes las que quedan más lejos). Ya baja si se cortó otra vez (`def.bandera`) o si ya se
   * había llegado más allá (`def.ya`: partidas de antes de la crecida).
   */
  prepararCrecida(def, casillas = []) {
    const W = this.ancho;
    this.crecida = null; this.esCrecida = new Uint8Array(W * this.alto);
    if (!def || !casillas.length) return;
    for (const [x, y] of casillas) this.esCrecida[y * W + x] = 1;
    const en = new Map(casillas.map(([x, y]) => [y * W + x, { x, y, n: Infinity, dx: 0, dy: -1, seco: 0 }]));
    const cola = [];
    for (const c of en.values()) for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
      const x = c.x + dx, y = c.y + dy;
      if (!this.dentro(x, y) || this.esCrecida[y * W + x] || this.suelo[y * W + x] !== SUELO.agua || c.n === 1) continue;
      c.n = 1; c.dx = dx; c.dy = dy; cola.push(c);
    }
    while (cola.length) {
      const c = cola.shift();
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
        const v = en.get((c.y + dy) * W + c.x + dx);
        if (!v || v.n <= c.n + 1) continue;
        v.n = c.n + 1; v.dx = -dx; v.dy = -dy; cola.push(v);
      }
    }
    const lejos = Math.max(...[...en.values()].map(c => (c.n < Infinity ? c.n : 0)));
    const casillasC = [...en.values()].map(c => ({ ...c, d: lejos - Math.min(c.n, lejos) }));
    const baja = this.banderas.has(def.bandera) || Boolean(def.ya && this.banderas.has(def.ya));
    if (baja) for (const c of casillasC) { c.seco = 1; this.suelo[this.i(c.x, c.y)] = SUELO[def.suelo ?? 'arena']; }
    this.crecida = { def, casillas: casillasC, estado: baja ? 'baja' : 'alta', t: 0, lejos };
  }

  /** Cuando ya no queda viva ninguna mata de la presa, el agua se va por la salida y la orilla vuelve a asomar. */
  moverCrecida(dt) {
    const C = this.crecida;
    if (!C || C.estado === 'baja') return;
    if (C.estado === 'alta') {
      const presa = this.cosas.filter(c => c.presa);
      if (!presa.length || presa.some(c => c.vivo)) return;
      C.estado = 'bajando'; C.t = 0; C.desde = this.tiempo;
      C.boca = [presa[0].x, presa[0].y];
      this.emitir('presa', { x: presa[0].x, y: presa[0].y });
      return;
    }
    C.t += dt;
    const frente = (C.t - CRECIDA.espera) * CRECIDA.vel;
    let todo = true;
    for (const c of C.casillas) {
      c.seco = clamp(frente - c.d, 0, 1);
      if (c.seco < 1) { todo = false; continue; }
      const k = this.i(c.x, c.y);
      if (this.suelo[k] === SUELO.agua) { this.suelo[k] = SUELO[C.def.suelo ?? 'arena']; c.secoEn = this.tiempo; }
    }
    if (!todo) return;
    C.estado = 'baja'; C.hasta = this.tiempo;
    this.banderas.add(C.def.bandera);
    // Lo que no podía llegar a nada con el agua alta, ahora quizá sí (el tronco de la orilla).
    for (const c of this.cosas) if (c.casa) c.sinMeta = !this.llegaDesdeCasa(c);
    const [x, y] = C.casillas.reduce(([a, b], c) => [a + c.x + .5, b + c.y + .5], [0, 0]).map(v => v / C.casillas.length);
    this.emitir('crecida-baja', { x, y });
    this.emitir('guardar', {});
  }

  /** Pasa a otro sitio sin puerta (tras la piedra cantora, de la sala de la rueda al patio del molino). */
  volverA({ nivel, entrada }) {
    this.saliendo = { nivel, entrada };
    this.emitir('salida', { nivel, entrada });
  }

  // ───────────────────────── interacción ─────────────────────────
  buscarInteraccion() {
    const r = this.ranas[this.activa];
    this.interaccion = null;
    if (r.salto || r.espada) return;
    let mejor = null, dm = 1.25;
    for (const c of this.cosas) {
      let accion = null;
      if (c.tipo === 'cartel') accion = 'Leer';
      else if (c.tipo === 'cofre' && !c.abierto && !c.escondido) accion = 'Abrir';
      else if (c.tipo === 'cerradura' && !c.abierta) accion = this.llaves > 0 ? 'Abrir' : 'Cerrada';
      else if (c.tipo === 'renacuajo' && !c.rescatado) accion = 'Hablar';
      else if (c.tipo === 'carpa' && this.banderas.has('disp:' + c.bandera) && !c.espera && !(this.final && !this.final.hecho)) accion = 'Hablar';
      if (!accion) continue;
      const w = c.w ?? 1;
      const cx = c.tx + w / 2, cy = c.ty + .5;
      const d = hyp(cx - r.x, cy - r.y);
      if (d > dm) continue;
      // Que esté delante (o muy cerca).
      const [nx, ny] = norm(cx - r.x, cy - r.y);
      if (d > .8 && nx * r.dir[0] + ny * r.dir[1] < .3) continue;
      dm = d; mejor = { cosa: c, accion, rana: r.id };
    }
    this.interaccion = mejor;
  }

  interactuar(c, r) {
    if (c.tipo === 'cartel') { this.emitir('dialogo', { lineas: c.texto }); return; }
    if (c.tipo === 'carpa') {
      // Da la pista de lo que aún falta: la primera de su lista cuya bandera no está.
      const pista = c.segun.find(p => !p.falta || !this.banderas.has(p.falta));
      this.banderas.add('hablar:' + c.bandera);
      this.emitir('dialogo', { lineas: pista.lineas });
      return;
    }
    if (c.tipo === 'renacuajo') {
      if (!c.rescatado) { c.rescatado = true; this.banderas.add('rescate:' + c.bandera); this.emitir('rescate', { x: c.x, y: c.y }); }
      this.emitir('dialogo', { lineas: c.texto });
      return;
    }
    if (c.tipo === 'cerradura') {
      if (this.llaves <= 0) { this.emitir('aviso', { texto: c.sinLlave ?? 'Cerrada con llave.', clave: 'cerrada' }); return; }
      this.llaves--; c.abierta = true; this.banderas.add('puerta:' + c.bandera);
      this.recalcular();
      this.emitir('abre-cerradura', { x: c.x, y: c.y });
      return;
    }
    if (c.tipo === 'cofre') {
      c.abierto = true; this.banderas.add('cofre:' + c.bandera);
      const objeto = c.contiene;
      if (objeto === 'llave') this.llaves++;
      else if (objeto === 'corazon') { this.vidaMax += 2; this.vida = this.vidaMax; }
      else if (objeto?.startsWith('luces')) this.luces += Number(objeto.split(':')[1] || 10);
      else this.objetosClave.add(objeto);
      r.trofeo = true; r.vx = r.vy = 0; r.cara = 'frente';
      this.trofeo = { rana: r.id, objeto, t: 0, dur: 1.9, x: c.x, y: c.y };
      this.emitir('cofre', { x: c.x, y: c.y, objeto, texto: c.texto, vuelta: c.vuelta, despues: c.despues });
      this.emitir('guardar', {});
    }
  }

  // ───────────────────────── guardado ─────────────────────────
  guardado() {
    return {
      v: 1, nivel: this.nivelId, entrada: this.checkpoint, vida: Math.max(this.vida, 2), vidaMax: this.vidaMax,
      luces: this.luces, llaves: this.llaves, activa: this.activa, objetosClave: [...this.objetosClave], banderas: [...this.banderas]
    };
  }

  /** Estado resumido (para pruebas y depuración). */
  resumen() {
    const r = this.ranas;
    return {
      nivel: this.nivelId, activa: this.activa, vida: this.vida, vidaMax: this.vidaMax, luces: this.luces, llaves: this.llaves,
      solar: { x: +r.solar.x.toFixed(2), y: +r.solar.y.toFixed(2), espera: r.solar.espera, estado: r.solar.estado },
      lunar: { x: +r.lunar.x.toFixed(2), y: +r.lunar.y.toFixed(2), espera: r.lunar.espera, estado: r.lunar.estado, salto: Boolean(r.lunar.salto) },
      enemigos: this.enemigos.map(e => ({ tipo: e.tipo, hp: e.hp, estado: e.estado, x: +e.x.toFixed(2), y: +e.y.toFixed(2) })),
      interaccion: this.interaccion ? this.interaccion.accion : null,
      banderas: [...this.banderas]
    };
  }
}

export { NOMBRE_SUELO };
