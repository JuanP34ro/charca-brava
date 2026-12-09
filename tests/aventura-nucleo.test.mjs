// Pruebas del núcleo de la aventura vista desde arriba (aventura/). Sin navegador: node --test tests/*.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Aventura, leerMapa, caraDe, RANAS, VOLTERETA, AYUDA } from '../aventura/nucleo.mjs';
import { NIVELES } from '../aventura/niveles.mjs';

const DT = 1 / 60;

/** Azar repetible para que las pruebas no dependan de la suerte. */
function semilla(n = 7) {
  return () => { n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function nueva(guardado = null, { sinEnemigos = true } = {}) {
  const av = new Aventura({ niveles: NIVELES, guardado, aleatorio: semilla() });
  if (sinEnemigos) quitarEnemigos(av);
  av.eventos();
  return av;
}
function quitarEnemigos(av) { av.enemigos = av.enemigos.filter(e => e.tipo === 'jefe'); }

/** Avanza `seg` segundos con el mismo mando; devuelve los eventos. */
function paso(av, mando = {}, seg = DT) {
  const ev = [];
  for (let t = 0; t < seg - 1e-9; t += DT) { av.actualizar(DT, mando); ev.push(...av.eventos()); }
  return ev;
}
/** Una pulsación (un fotograma) y luego suelta. */
function pulsar(av, boton, extra = {}) { return [...paso(av, { [boton]: true, ...extra }), ...paso(av, {}, .05)]; }

const activa = av => av.ranas[av.activa];
const tipos = ev => ev.map(e => e.tipo);

/** Lleva a la rana activa hasta (x, y) por casillas pisables, como lo haría un jugador. */
function ir(av, x, y, { max = 25, tolera = .2 } = {}) {
  const ev = [];
  for (let t = 0; t < max; t += DT) {
    const r = activa(av);
    const d = Math.hypot(x - r.x, y - r.y);
    if (d < tolera) { ev.push(...paso(av, {}, .15)); return ev; }
    let ox = x, oy = y;
    const ruta = av.ruta(r.id, r.x, r.y, x, y);
    if (ruta && ruta.length > 1) { ox = ruta[0][0] + .5; oy = ruta[0][1] + .5; if (Math.hypot(ox - r.x, oy - r.y) < .3) { ox = ruta[1][0] + .5; oy = ruta[1][1] + .5; } }
    const n = Math.hypot(ox - r.x, oy - r.y) || 1, f = d < .6 ? Math.max(.35, d) : 1;
    av.actualizar(DT, { mx: (ox - r.x) / n * f, my: (oy - r.y) / n * f });
    ev.push(...av.eventos());
  }
  const r = activa(av);
  throw new Error(`${r.id} no llegó a (${x}, ${y}); está en (${r.x.toFixed(2)}, ${r.y.toFixed(2)})`);
}
/** Gira a la rana activa hacia (dx, dy) sin apenas moverse. */
function mirar(av, dx, dy) { paso(av, { mx: dx * .3, my: dy * .3 }); paso(av, {}, .1); }
/** Saltar con Lunar hacia una dirección. */
function saltar(av, dx, dy) { mirar(av, dx, dy); const ev = pulsar(av, 'habilidad'); return [...ev, ...paso(av, {}, .6)]; }
/** Empujar con Solar en línea recta durante `seg`. */
function empujar(av, dx, dy, seg = .9) { return paso(av, { mx: dx, my: dy }, seg); }
function cambiar(av) { return pulsar(av, 'cambiar'); }
/** Empujar hasta que se cumpla `listo()` (cada empujón mueve una casilla). */
function empujarHasta(av, dx, dy, listo, max = 6) {
  for (let t = 0; t < max; t += DT) { if (listo()) return paso(av, {}, .3); av.actualizar(DT, { mx: dx, my: dy }); av.eventos(); }
  throw new Error('El empujón no llegó');
}

/** Pone un enemigo del tipo dado en (x, y), con el estado y el tiempo que se pidan. */
let idPrueba = 90000;
function ponerEnemigo(av, tipo, x, y, extra = {}) {
  const e = av.nuevoEnemigo({ id: idPrueba++, tipo, x, y, tx: Math.floor(x), ty: Math.floor(y) });
  return Object.assign(e, extra);
}
/** Solar en un prado abierto de la orilla, mirando hacia arriba. */
function solarEnElPrado() {
  const av = nueva();
  if (av.activa !== 'solar') { av.cambiar(); av.eventos(); }
  const r = activa(av);
  Object.assign(r, { x: 13.5, y: 30.5, vx: 0, vy: 0, espera: false });
  Object.assign(av.ranas.lunar, { x: 6.5, y: 33.5 });
  mirar(av, 0, -1);
  return av;
}

// ───────────────────────── mapas ─────────────────────────
test('los mapas se leen enteros: filas iguales, entradas pisables y salidas a niveles que existen', () => {
  for (const [id, n] of Object.entries(NIVELES)) {
    const anchos = new Set(n.mapa.map(f => f.length));
    assert.equal(anchos.size, 1, `${id}: todas las filas miden igual`);
    const m = leerMapa(n.mapa, n.leyenda);
    assert.ok(m.cosas.length > 10, `${id}: tiene cosas`);
    const av = nueva();
    av.cargar(id);
    for (const [nombre, ent] of Object.entries(n.entradas)) {
      for (const rana of ['solar', 'lunar']) {
        const [x, y] = ent[rana];
        assert.ok(av.pisable(rana, Math.floor(x), Math.floor(y)), `${id}/${nombre}: ${rana} empieza en suelo firme`);
      }
    }
    for (const d of n.disparadores.filter(d => d.salida)) {
      assert.ok(NIVELES[d.salida.nivel], `${id}: la salida lleva a ${d.salida.nivel}`);
      assert.ok(NIVELES[d.salida.nivel].entradas[d.salida.entrada], `${id}: existe la entrada ${d.salida.entrada}`);
    }
  }
});

test('caraDe elige frente, espalda o lado según el joystick', () => {
  assert.equal(caraDe(0, 1), 'frente');
  assert.equal(caraDe(0, -1), 'espalda');
  assert.equal(caraDe(1, .2), 'lado');
  assert.equal(caraDe(.7, .7, 'lado'), 'lado', 'en diagonal conserva la cara anterior');
});

// ───────────────────────── la orilla ─────────────────────────
test('orilla: Lunar cruza el arroyo por el nenúfar y Solar no puede seguirla', () => {
  const av = nueva();
  assert.equal(av.activa, 'lunar');
  const ev = ir(av, 5.5, 23.5);
  assert.ok(tipos(ev).includes('aviso'), 'al ver el arroyo se explica el salto');
  const s1 = saltar(av, 0, -1);
  assert.ok(tipos(s1).includes('salto') && tipos(s1).includes('aterriza'));
  assert.equal(Math.floor(activa(av).y), 21, 'aterriza en el nenúfar');
  assert.ok(s1.find(e => e.tipo === 'aterriza').nenufar);
  const s2 = saltar(av, 0, -1);
  assert.equal(Math.floor(activa(av).y), 19, 'y salta a la otra orilla');
  const espera = [...s1, ...s2, ...paso(av, {}, 1.5)];
  assert.equal(espera.filter(e => e.tipo === 'sin-camino').length, 1, 'avisa (una vez) de que Solar se ha quedado atrás');
  assert.ok(av.ranas.solar.y > 22.5, 'Solar sigue al sur');
  assert.equal(av.pisable('solar', 5, 21), false, 'el nenúfar no aguanta a Solar');
});

test('orilla: la losa tiende el puente, Lunar corta la presa, Solar empuja el tronco a la acequia y llegan al molino', () => {
  const av = nueva();
  ir(av, 5.5, 23.5); saltar(av, 0, -1); saltar(av, 0, -1);
  const ev = ir(av, 12.5, 18.5);
  assert.ok(tipos(ev).includes('losa') && tipos(ev).includes('mecanismo'), 'la losa activa el puente');
  paso(av, {}, 1.5);
  for (const m of av.cosas.filter(c => c.tipo === 'puente')) assert.equal(m.extension, 1, 'el puente acaba tendido');
  ir(av, 11.5, 17.5);
  paso(av, {}, 4);
  assert.ok(av.ranas.solar.y < 19.6, `Solar cruza por el puente y alcanza a Lunar (y=${av.ranas.solar.y.toFixed(2)})`);

  // Lunar no puede con el tronco: hay que cambiar a Solar.
  ir(av, 10.5, 16.5);
  const flojo = empujar(av, 0, -1);
  assert.ok(flojo.some(e => e.tipo === 'aviso' && e.clave === 'peso'), 'Lunar no puede empujar el tronco');
  assert.equal(av.ocupante[av.i(10, 15)]?.tipo, 'tronco');
  // Con la acequia crecida, el tronco no cae: el agua es demasiado ancha.
  ir(av, 12.5, 16.5);
  cambiar(av);
  assert.equal(av.activa, 'solar');
  ir(av, 10.5, 16.6);
  const ancha = empujar(av, 0, -1, 1.2);
  assert.ok(ancha.some(e => e.tipo === 'aviso' && e.clave === 'agua-ancha'), 'el tronco no cae en la crecida');
  assert.equal(av.ocupante[av.i(10, 15)]?.tipo, 'tronco');
  // Lunar salta a la pasarela y corta los juncos de la presa: el agua baja.
  ir(av, 12.5, 16.5);
  cambiar(av);
  ir(av, 14.5, 15.5);
  saltar(av, 0, -1);
  assert.deepEqual([Math.floor(activa(av).x), Math.floor(activa(av).y)], [14, 13], 'Lunar, en la pasarela');
  mirar(av, 0, -1);
  const corte = [...pulsar(av, 'espada'), ...paso(av, {}, 3.5)];
  assert.ok(tipos(corte).includes('presa') && tipos(corte).includes('crecida-baja'), 'la presa cede y la acequia baja');
  assert.ok(av.banderas.has('agua:acequia'));
  ir(av, 13.5, 14.5);
  cambiar(av);
  assert.equal(av.activa, 'solar');
  ir(av, 10.5, 16.6);
  const fuerte = [];
  for (let t = 0; t < 4 && av.plataforma[av.i(10, 12)] !== 3; t += DT) fuerte.push(...paso(av, { mx: 0, my: -1 }));
  assert.ok(tipos(fuerte).includes('tronco-agua'), 'Solar tira el tronco al agua');
  assert.equal(av.plataforma[av.i(10, 12)], 3, 'el tronco flota en la acequia');
  assert.ok(av.banderas.has('flota:orilla:10,12'), 'y se recuerda en el guardado');

  const llega = ir(av, 9.5, 6.5);
  assert.ok(llega.some(e => e.tipo === 'dialogo'), 'al llegar al molino hablan');
  const sale = ir(av, 9.9, 5.4, { tolera: .3 });
  const salida = sale.find(e => e.tipo === 'salida');
  assert.deepEqual(salida && { nivel: salida.nivel, entrada: salida.entrada }, { nivel: 'molino', entrada: 'inicio' });
  assert.ok(av.saliendo, 'el juego se congela durante el fundido');
  av.irA();
  assert.equal(av.nivelId, 'molino');
});

test('orilla: la isla del cofre solo la alcanza Lunar, y el corazón sube la vida máxima', () => {
  const av = nueva();
  ir(av, 15.5, 23.5);
  saltar(av, 0, -1); saltar(av, 1, 0);
  assert.deepEqual([Math.floor(activa(av).x), Math.floor(activa(av).y)], [17, 21]);
  mirar(av, 1, 0);
  assert.equal(av.interaccion?.accion, 'Abrir');
  const ev = pulsar(av, 'espada');
  assert.ok(tipos(ev).includes('cofre'));
  assert.equal(av.vidaMax, 8);
  assert.ok(av.trofeo, 'pose de trofeo');
  paso(av, {}, 2.2);
  assert.equal(av.trofeo, null);
});

// ───────────────────────── bajo el molino ─────────────────────────
function enMolino(extra = {}) {
  const av = nueva({ nivel: 'molino', entrada: 'inicio', ...extra });
  return av;
}

test('molino: hacen falta las dos ranas a la vez para abrir la puerta de las dos losas', () => {
  const av = enMolino();
  const puerta = av.cosas.find(c => c.tipo === 'puerta' && c.grupo === 'dos-losas');
  const ev = ir(av, 3.5, 36.5);
  assert.ok(ev.some(e => e.tipo === 'aviso'), 'explica que hacen falta dos');
  assert.equal(av.puertaAbierta(puerta), false);
  // Lunar en la losa pesada no basta.
  cambiar(av);
  assert.equal(av.activa, 'solar');
  assert.ok(av.ranas.lunar.espera, 'Lunar se queda esperando en su losa');
  const ev2 = ir(av, 15.5, 36.5);
  assert.ok(tipos(ev2).includes('mecanismo'), 'con Solar en la losa pesada se abre');
  const charla = ev2.find(e => e.tipo === 'dialogo');
  assert.ok(charla?.lineas.some(l => l.quien === 'solar' && /No he dicho nada/.test(l.texto)), 'a Solar le cuesta dar las gracias: no lo dice, se nota');
  assert.ok(charla.lineas.some(l => l.quien === 'lunar'), 'y Lunar, que ella sola tampoco');
  assert.equal(av.puertaAbierta(puerta), true);
  assert.ok(av.banderas.has('grupo:dos-losas'), 'y queda abierta para siempre');
  ir(av, 4.5, 36.5);
  assert.equal(av.ranas.lunar.espera, false, 'se reúnen');
});

test('molino: Lunar trae la llave del estanque, abre la cerradura y Solar recibe el escudo', () => {
  const av = enMolino({ banderas: ['grupo:dos-losas'] });
  ir(av, 8.5, 32.5);
  saltar(av, 0, -1);
  assert.deepEqual([Math.floor(activa(av).x), Math.floor(activa(av).y)], [8, 30], 'en el nenúfar');
  saltar(av, 1, -.5);
  assert.deepEqual([Math.floor(activa(av).x), Math.floor(activa(av).y)], [10, 29], 'en el islote');
  mirar(av, 1, 0);
  pulsar(av, 'espada'); paso(av, {}, 2.2);
  assert.equal(av.llaves, 1);
  saltar(av, -1, .5); saltar(av, 0, 1);
  const cerrada = ir(av, 9.9, 25.4);
  void cerrada;
  mirar(av, 0, -1);
  assert.equal(av.interaccion?.accion, 'Abrir');
  const ev = pulsar(av, 'espada');
  assert.ok(tipos(ev).includes('abre-cerradura'));
  assert.equal(av.llaves, 0);
  ir(av, 5.5, 23.5);
  cambiar(av);
  ir(av, 3.5, 23.5);
  // Sin escudo, la habilidad de Solar es una voltereta (y avisa de que hay un escudo bajo el molino).
  const rueda = [...pulsar(av, 'habilidad'), ...paso(av, {}, .4)];
  assert.ok(rueda.some(e => e.tipo === 'voltereta'));
  assert.ok(rueda.some(e => e.tipo === 'aviso' && e.clave === 'sin-escudo'));
  ir(av, 3.5, 23.5);
  mirar(av, 0, -1);
  pulsar(av, 'espada'); paso(av, {}, 2.2);
  assert.ok(av.objetosClave.has('escudo'));
  paso(av, { escudo: true }, .2);
  assert.ok(activa(av).escudo, 'ahora se cubre al mantener HABILIDAD');
});

test('molino: un bloque en la losa deja fijo el puente del caz (una rana sola no basta)', () => {
  const av = enMolino({ banderas: ['grupo:dos-losas', 'puerta:sala-escudo', 'cofre:escudo'], objetosClave: ['escudo'], activa: 'solar' });
  quitarEnemigos(av);
  const g = av.grupos.get('puente-caz');
  ir(av, 4.5, 18.5);
  paso(av, {}, .3);
  assert.equal(g.activo, true, 'pisada, el puente sale');
  ir(av, 6.5, 19.5);
  paso(av, {}, .2);
  assert.equal(g.activo, false, 'al bajar, se recoge');
  // Bloque de (8,20) a (8,18) y luego a la losa (4,18).
  const bloque = av.cosas.find(c => c.tipo === 'bloque');
  ir(av, 8.5, 21.6);
  const ev = empujarHasta(av, 0, -1, () => bloque.ty === 18);
  void ev;
  assert.equal(av.ocupante[av.i(8, 18)]?.tipo, 'bloque');
  ir(av, 9.6, 18.5);
  empujarHasta(av, -1, 0, () => bloque.tx === 4);
  assert.equal(av.ocupante[av.i(4, 18)]?.tipo, 'bloque', 'el bloque está en la losa');
  paso(av, {}, .5);
  assert.equal(g.activo, true);
  assert.equal(g.fijo, true, 'el bloque deja el puente fijo');
  assert.ok(av.banderas.has('grupo:puente-caz'));
  ir(av, 9.5, 12.5);
  paso(av, {}, 2.5);
  assert.ok(av.ranas.lunar.y < 14, 'Lunar también cruza');
  assert.equal(av.checkpoint, 'antesala');
});

test('molino: contra la Avispa, el trabajo es 50/50 — Lunar, de un salto encima mientras está clavada, la marea', () => {
  const av = enMolino({ entrada: 'antesala', banderas: ['grupo:dos-losas', 'puerta:sala-escudo', 'cofre:escudo', 'grupo:puente-caz'], objetosClave: ['escudo'], activa: 'lunar' });
  const jefe = av.enemigos.find(e => e.tipo === 'jefe');
  ir(av, 10, 8.5);
  assert.notEqual(jefe.estado, 'dormido', 'se despierta');
  const r = activa(av);
  assert.equal(r.id, 'lunar');
  // Se ha clavado a dos casillas de Lunar, a su derecha.
  Object.assign(jefe, { estado: 'clavada', t: 0, x: r.x + 2, y: r.y, golpesVentana: 0 });
  const hp = jefe.hp;
  const ev = saltar(av, 1, 0);
  assert.ok(ev.some(e => e.tipo === 'pisoton' && e.jefe), 'Lunar le cae encima');
  assert.equal(jefe.estado, 'mareada', 'y la deja mareada, como el aguijón que devuelve Solar');
  assert.equal(jefe.hp, hp - 2);
  assert.ok(Math.hypot(r.x - jefe.x, r.y - jefe.y) < 1, 'el salto apunta a la Avispa');
  // Fuera de la ventana (volando), el salto no le hace nada.
  Object.assign(jefe, { estado: 'vuelo', t: 0 });
  const hp2 = jefe.hp;
  saltar(av, -1, 0);
  assert.equal(jefe.hp, hp2);
});

test('molino: la Avispa del Molino — picados, aguijones devueltos con el escudo y el cofre final', () => {
  const av = enMolino({ entrada: 'antesala', banderas: ['grupo:dos-losas', 'puerta:sala-escudo', 'cofre:escudo', 'grupo:puente-caz'], objetosClave: ['escudo'], activa: 'solar' });
  const jefe = av.enemigos.find(e => e.tipo === 'jefe');
  assert.equal(jefe.estado, 'dormido');
  const ev = ir(av, 10, 8.5);
  assert.ok(tipos(ev).includes('jefe-aparece'));
  assert.equal(av.puertaAbierta(av.cosas.find(c => c.tipo === 'puerta' && c.grupo === 'sala-rueda')), false, 'la puerta se cierra detrás');
  assert.ok(Math.hypot(av.ranas.lunar.x - av.ranas.solar.x, av.ranas.lunar.y - av.ranas.solar.y) < 2, 'Lunar entra con Solar');

  // Un jugador sencillo: se aparta del picado, pega cuando está clavada y se cubre de frente si hay aguijones.
  let devueltos = 0, golpes = 0, t = 0;
  const todo = [];
  while (jefe.estado !== 'vencida' && !jefe.muerto && t < 120) {
    const r = activa(av);
    let mando = {};
    const vx = jefe.x - r.x, vy = jefe.y - r.y, d = Math.hypot(vx, vy);
    const aguijon = av.proyectiles.find(p => p.de === 'jefe');
    if (jefe.estado === 'apunta' || jefe.estado === 'picado') {
      // Apartarse del blanco marcado (hacia el lado con más sitio).
      if (jefe.t > .45 || jefe.estado === 'picado') mando = { mx: jefe.blanco[0] > 10 ? -1 : 1, my: 0 };
    } else if (jefe.estado === 'clavada' || jefe.estado === 'mareada') {
      if (d > 1) mando = { mx: vx / d, my: vy / d };
      else mando = { mx: vx / d * .2, my: vy / d * .2, espada: true };
    } else if (aguijon) {
      const ax = aguijon.x - r.x, ay = aguijon.y - r.y, da = Math.hypot(ax, ay);
      mando = { mx: ax / da * .2, my: ay / da * .2, escudo: true };
    }
    av.actualizar(DT, mando);
    const e = av.eventos();
    todo.push(...e);
    devueltos += e.filter(x => x.tipo === 'devuelto').length;
    golpes += e.filter(x => x.tipo === 'golpe' && x.tipo !== 'clanc').length;
    if (av.terminado) { av.reintentar(); throw new Error('El jugador de prueba perdió contra la avispa'); }
    t += DT;
  }
  assert.ok(tipos(todo).includes('jefe-furia'), 'pasa a la segunda fase');
  assert.ok(devueltos >= 1, 'el escudo devuelve aguijones');
  assert.ok(golpes >= 3);
  const fin = paso(av, {}, 3);
  assert.ok(tipos(fin).includes('jefe-fin'));
  // Dónde se rinde: ahí saltan las chispas y se queda la Avispa arrepentida mientras habla.
  const rinde = fin.find(e => e.tipo === 'jefe-fin');
  assert.ok(Number.isFinite(rinde.x) && Number.isFinite(rinde.y) && av.dentro(Math.floor(rinde.x), Math.floor(rinde.y)), 'jefe-fin dice dónde');
  assert.ok(av.banderas.has('jefe:molino'));
  assert.equal(av.vidaMax, 8, 'el jefe deja un corazón más');
  const cofre = av.cosas.find(c => c.tipo === 'cofre' && c.bandera === 'piedra-cantora');
  assert.equal(cofre.escondido, false, 'aparece el cofre de la Piedra Cantora');
  assert.equal(av.puertaAbierta(av.cosas.find(c => c.tipo === 'puerta' && c.grupo === 'sala-rueda')), true, 'y se abre la puerta');
  ir(av, 9.5, 4.3);
  mirar(av, 0, -1);
  const ultimo = pulsar(av, 'espada');
  const c = ultimo.find(e => e.tipo === 'cofre');
  assert.deepEqual(c?.vuelta, { nivel: 'orilla', entrada: 'desde-molino' }, 'el cofre final devuelve al patio del molino');
  assert.ok(av.objetosClave.has('piedra-cantora'));
});

// ───────────────────────── combate ─────────────────────────
test('combate: la espada mata mosquitos, el escarabajo para a Lunar de frente y las heridas quitan vida', () => {
  const av = nueva(null, { sinEnemigos: false });
  quitarEnemigos(av);
  const r = activa(av);
  // Un mosquito delante de Lunar.
  const m = av.crear({ tipo: 'mosquito', x: r.x, y: r.y - .9 });
  mirar(av, 0, -1);
  m.x = r.x; m.y = r.y - .9; m.estado = 'descanso'; m.t = 0;
  const ev = pulsar(av, 'espada');
  paso(av, {}, .3);
  assert.ok(tipos([...ev, ...av.eventos()]).includes('espada'));
  assert.ok(m.muerto, 'un tajo basta para un mosquito');

  // Escarabajo mirando a Lunar: el caparazón para el golpe.
  quitarEnemigos(av);
  const e = av.crear({ tipo: 'escarabajo', x: r.x, y: r.y - 1 });
  e.estado = 'aturdido'; e.t = -9; e.dir = [0, 1];
  e.estado = 'ronda'; e.rumbo = [0, 0]; e.cambio = 99; e.t = 0;
  mirar(av, 0, -1);
  e.x = r.x; e.y = r.y - 1; e.dir = [0, 1];
  const clanc = pulsar(av, 'espada');
  paso(av, {}, .3);
  assert.ok(tipos(clanc).includes('clanc'), 'clanc: de frente no le hace nada');
  assert.equal(e.hp, 3);

  // Heridas y derrota.
  quitarEnemigos(av);
  const antes = av.vida;
  av.herir(r, 2, r.x + 1, r.y);
  assert.equal(av.vida, antes - 2);
  assert.ok(r.inv > 0, 'invulnerable un momento');
  av.herir(r, 2, r.x + 1, r.y);
  assert.equal(av.vida, antes - 2, 'sin daño doble durante la invulnerabilidad');
  r.inv = 0; av.herir(r, 99, r.x, r.y + 1);
  assert.ok(av.terminado);
  assert.ok(tipos(av.eventos()).includes('derrota'));
  av.reintentar();
  assert.equal(av.vida, av.vidaMax);
  assert.equal(av.terminado, false);
});

test('combate: el escudo de Solar para la embestida del escarabajo y lo deja aturdido', () => {
  const av = enMolino({ objetosClave: ['escudo'], activa: 'solar' });
  quitarEnemigos(av);
  const r = activa(av);
  mirar(av, 0, -1);
  const e = av.crear({ tipo: 'escarabajo', x: r.x, y: r.y - 3 });
  e.estado = 'carga'; e.t = 0; e.dir = [0, 1];
  const ev = paso(av, { escudo: true }, .8);
  assert.ok(tipos(ev).includes('trompazo'));
  assert.equal(av.vida, av.vidaMax, 'sin daño');
  assert.equal(e.estado, 'aturdido');
  const vida = e.hp;
  e.x = r.x; e.y = r.y - .9;
  pulsar(av, 'espada'); paso(av, {}, .3);
  assert.equal(e.hp, vida - 4, 'aturdido recibe el doble');
});

// ───────────────────────── guardado ─────────────────────────
test('guardado: lo resuelto se recuerda (tronco, puertas, luciérnagas) y el cofre no se repite', () => {
  const av = nueva();
  const luz = av.objetos.find(o => o.tipo === 'luz' && o.y > 24);
  ir(av, luz.x, luz.y + .1, { tolera: .45 });
  paso(av, {}, .3);
  assert.equal(av.luces, 1);
  av.banderas.add('flota:orilla:10,12'); av.banderas.add('fuera:orilla:10,15'); av.banderas.add('cofre:isla'); av.banderas.add('agua:acequia');
  const g = JSON.parse(JSON.stringify(av.guardado()));
  const otra = nueva(g);
  assert.equal(otra.luces, 1);
  assert.equal(otra.objetos.find(o => o.x === luz.x && o.y === luz.y), undefined, 'la luciérnaga ya cogida no vuelve');
  assert.equal(otra.plataforma[otra.i(10, 12)], 3, 'el tronco sigue flotando');
  assert.equal(otra.ocupante[otra.i(10, 15)], null, 'y ya no está en la orilla');
  assert.equal(otra.cosas.find(c => c.tipo === 'cofre' && c.bandera === 'isla').abierto, true);
});

// ───────────────────────── remolino y voltereta ─────────────────────────
test('remolino: mantener ESPADA tras el tajo carga, y al soltar da a todo lo que rodea a la rana', () => {
  const av = solarEnElPrado(), r = activa(av);
  mirar(av, -1, 0); // el primer tajo va a la izquierda (con la palanca allí), donde no hay nadie
  // Tres escarabajos tumbados (no se mueven): arriba, abajo y detrás.
  const quietos = [[13.5, 29.5], [13.5, 31.5], [14.6, 30.5]].map(([x, y]) => ponerEnemigo(av, 'escarabajo', x, y, { estado: 'aturdido', t: -9 }));
  const ev = paso(av, { espada: true, cargar: true, mx: -1 });
  ev.push(...paso(av, { cargar: true }, RANAS.solar.espada.dur + RANAS.solar.remolino.carga + .05));
  assert.ok(tipos(ev).includes('carga-lista'), 'avisa cuando la carga está lista');
  assert.ok(r.carga >= RANAS.solar.remolino.carga);
  const gira = paso(av, {}, .6);
  assert.ok(tipos(gira).includes('remolino'));
  assert.equal(gira.filter(e => e.tipo === 'muere').length, 3, 'los tres, también el de detrás');
  for (const e of quietos) assert.ok(e.muerto);
});

test('remolino: si se suelta antes de tiempo no gira, y la carga frena a la rana', () => {
  const av = solarEnElPrado(), r = activa(av);
  paso(av, { espada: true, cargar: true });
  paso(av, { cargar: true }, RANAS.solar.espada.dur + .05);
  const antes = r.x;
  paso(av, { cargar: true, mx: 1 }, .4);
  const cargando = r.x - antes;
  assert.ok(cargando > .2 && cargando < RANAS.solar.vel * .4 * .7, `anda más despacio mientras carga (${cargando.toFixed(2)})`);
  assert.deepEqual(r.dir, [0, -1], 'y sigue mirando hacia donde miraba');
  const ev = paso(av, {}, .4);
  assert.ok(!tipos(ev).includes('remolino'));
  assert.equal(r.carga, 0);
});

test('remolino: tumba al escarabajo aunque le dé de frente', () => {
  const av = solarEnElPrado();
  const e = ponerEnemigo(av, 'escarabajo', 4.5, 26.5, { estado: 'aturdido', t: -9, hp: 99 });
  paso(av, { espada: true, cargar: true });
  paso(av, { cargar: true }, RANAS.solar.espada.dur + RANAS.solar.remolino.carga + .05);
  // Justo antes de soltar, el escarabajo llega delante de Solar mirándola (con el caparazón por delante).
  Object.assign(e, { x: 13.5, y: 29.4, estado: 'ronda', t: 0, dir: [0, 1], rumbo: [0, 0], cambio: 99 });
  const ev = paso(av, {}, .2);
  assert.ok(tipos(ev).includes('trompazo'));
  assert.equal(e.estado, 'aturdido');
  assert.ok(e.hp < 99);
});

test('voltereta: Solar rueda casi dos casillas y nada la toca mientras rueda', () => {
  const embiste = rueda => {
    const av = solarEnElPrado(), r = activa(av);
    ponerEnemigo(av, 'escarabajo', 16.2, 30.5, { estado: 'carga', t: 0, dir: [-1, 0] });
    const x0 = r.x;
    const ev = rueda ? paso(av, { habilidad: true, mx: 1 }) : paso(av, {});
    ev.push(...paso(av, {}, (rueda ? VOLTERETA.dur : .7) - DT));
    return { ev, r, x0 };
  };
  const quieta = embiste(false);
  assert.ok(tipos(quieta.ev).includes('herida'), 'quieta, el escarabajo la arrolla');
  const { ev, r, x0 } = embiste(true);
  assert.ok(tipos(ev).includes('voltereta'));
  assert.ok(!tipos(ev).includes('herida'), 'rodando, no');
  assert.ok(r.x - x0 > 1.1 && r.x - x0 < 2.1, `rueda ${(r.x - x0).toFixed(2)} casillas`);
});

test('voltereta: con escudo, Solar quieta se cubre y andando rueda; Lunar sigue saltando', () => {
  const av = solarEnElPrado(), r = activa(av);
  av.objetosClave.add('escudo');
  const quieta = paso(av, { habilidad: true, escudo: true });
  assert.ok(!tipos(quieta).includes('voltereta'));
  assert.ok(r.escudo);
  paso(av, {}, .4);
  const anda = paso(av, { habilidad: true, escudo: true, mx: 0, my: 1 });
  assert.ok(tipos(anda).includes('voltereta'));
  assert.ok(!r.escudo, 'mientras rueda no hay escudo');
  paso(av, {}, .6);
  cambiar(av);
  const salto = pulsar(av, 'habilidad', { mx: 1 });
  assert.ok(tipos(salto).includes('salto') && !tipos(salto).includes('voltereta'));
});

test('enemigos nuevos: el pez, el saltamontes y el caracol viven en los mapas', () => {
  const orilla = nueva(null, { sinEnemigos: false });
  const cuenta = av => av.enemigos.reduce((n, e) => ({ ...n, [e.tipo]: (n[e.tipo] ?? 0) + 1 }), {});
  assert.deepEqual([cuenta(orilla).pez, cuenta(orilla).saltamontes, cuenta(orilla).caracol], [2, 2, 1]);
  const molino = nueva({ nivel: 'molino', entrada: 'inicio' }, { sinEnemigos: false });
  assert.deepEqual([cuenta(molino).pez, cuenta(molino).caracol], [1, 2]);
  for (const av of [orilla, molino]) for (const e of av.enemigos) {
    if (e.tipo === 'pez') assert.equal(av.sueloEn(Math.floor(e.x), Math.floor(e.y)), 0, 'el pez, en el agua');
    else if (e.tipo !== 'jefe') assert.ok(av.libreParaAndar(Math.floor(e.x), Math.floor(e.y)), `${e.tipo} en suelo pisable`);
  }
});

/** Solar en la orilla norte de la acequia, mirando al agua. */
function solarEnLaAcequia({ escudo = false } = {}) {
  const av = nueva();
  if (av.activa !== 'solar') { av.cambiar(); av.eventos(); }
  if (escudo) av.objetosClave.add('escudo');
  const r = activa(av);
  Object.assign(r, { x: 16.5, y: 11.35, vx: 0, vy: 0, espera: false });
  Object.assign(av.ranas.lunar, { x: 6.5, y: 9.5 });
  mirar(av, 0, 1);
  return av;
}

test('pez: escondido no se le puede dar; asoma con burbujas, escupe barro y el escudo se lo devuelve', () => {
  const av = solarEnLaAcequia({ escudo: true }), r = activa(av);
  const pez = ponerEnemigo(av, 'pez', 16.5, 12.6, { t: 0, nado: 99, rumbo: [16.5, 12.6] });
  assert.ok(pez.oculto);
  pulsar(av, 'espada'); paso(av, {}, .3);
  assert.equal(pez.hp, 2, 'bajo el agua la espada no llega');
  const ev = [];
  for (let t = 0; t < 4 && !pez.muerto; t += DT) ev.push(...paso(av, { escudo: true }));
  const ts = tipos(ev);
  assert.ok(ts.includes('burbujas'), 'avisa con burbujas antes de salir');
  assert.ok(ts.indexOf('burbujas') < ts.indexOf('escupe'));
  assert.ok(ts.includes('devuelto'), 'el escudo devuelve el barro');
  assert.ok(pez.muerto && ts.includes('muere'), 'su propio barro lo derrota');
  assert.ok(!ts.includes('herida'));
  void r;
});

test('pez: sin escudo el barro hace daño; asomado, la espada sí le da y se zambulle', () => {
  const av = solarEnLaAcequia(), r = activa(av);
  const pez = ponerEnemigo(av, 'pez', 16.5, 12.6, { t: 0, nado: 99, rumbo: [16.5, 12.6] });
  const vida = av.vida;
  const ev = [];
  for (let t = 0; t < 3 && !tipos(ev).includes('herida'); t += DT) ev.push(...paso(av));
  assert.ok(tipos(ev).includes('escupe') && tipos(ev).includes('herida'));
  assert.equal(av.vida, vida - 1);
  // Lunar (un punto de daño) le da cuando está fuera del agua: queda tocado y se zambulle.
  paso(av, {}, 1.2);
  cambiar(av);
  const l = activa(av);
  Object.assign(l, { x: pez.x, y: 11.35, vx: 0, vy: 0 });
  mirar(av, 0, 1);
  Object.assign(pez, { estado: 'escupe', t: 0, oculto: false, inv: 0 });
  const golpe = pulsar(av, 'espada'); paso(av, {}, .2);
  assert.ok(tipos(golpe).includes('golpe'));
  assert.equal(pez.hp, 1);
  assert.ok(['hunde', 'bajo'].includes(pez.estado), 'dolorido, se zambulle');
  void r;
});

test('saltamontes: se agacha marcando dónde caerá, salta y el pisotón hace daño; caído, recibe el doble', () => {
  const av = solarEnElPrado(), r = activa(av);
  const s = ponerEnemigo(av, 'saltamontes', 13.5, 28.2, { t: 1, brinco: 99 });
  const aviso = paso(av, {}, .1);
  assert.ok(tipos(aviso).includes('cri'), 'avisa antes de saltar');
  assert.equal(s.estado, 'agacha');
  assert.ok(Math.hypot(s.blanco[0] - r.x, s.blanco[1] - r.y) < .3, 'marca dónde está la rana');
  const vida = av.vida;
  const ev = paso(av, {}, 1.3);
  const ts = tipos(ev);
  assert.ok(ts.includes('brinco') && ts.includes('pisotazo'));
  assert.ok(ts.indexOf('brinco') < ts.indexOf('pisotazo'));
  assert.equal(av.vida, vida - 1, 'quieta, el pisotón le da');
  assert.equal(s.estado, 'descanso');
  // Recién caído es el momento: un tajo de Solar (2) hace 4.
  r.inv = 0; s.t = 0;
  mirar(av, s.x - r.x, s.y - r.y);
  Object.assign(r, { x: s.x, y: s.y + .9 }); mirar(av, 0, -1);
  pulsar(av, 'espada'); paso(av, {}, .2);
  assert.ok(s.muerto, 'un tajo basta mientras descansa');
});

test('saltamontes: rodando a tiempo, el pisotón no toca a Solar', () => {
  const av = solarEnElPrado();
  const s = ponerEnemigo(av, 'saltamontes', 13.5, 28.2, { t: 1, brinco: 99 });
  const ev = [];
  for (let t = 0; t < 2 && !tipos(ev).includes('brinco'); t += DT) ev.push(...paso(av));
  ev.push(...paso(av, {}, .2));
  ev.push(...pulsar(av, 'habilidad', { mx: 1 }));
  ev.push(...paso(av, {}, .6));
  assert.ok(tipos(ev).includes('voltereta') && tipos(ev).includes('pisotazo'));
  assert.ok(!tipos(ev).includes('herida'));
  void s;
});

test('caracol: la espada da en el caparazón; el remolino lo voltea y panza arriba cae enseguida', () => {
  const av = solarEnElPrado(), r = activa(av);
  const c = ponerEnemigo(av, 'caracol', 13.5, 29.45, { t: 0 });
  const tajo = [...pulsar(av, 'espada'), ...paso(av, {}, .2)];
  assert.ok(tipos(tajo).includes('clanc'));
  assert.equal(c.hp, 3, 'el caparazón lo para');
  assert.equal(c.estado, 'concha');
  assert.ok(tajo.some(e => e.tipo === 'aviso' && e.clave === 'caracol'), 'explica cómo vencerlo');
  // Remolino: carga y suelta.
  Object.assign(r, { x: c.x, y: c.y + 1 }); paso(av, {}, .3);
  c.t = -9; // que siga metido en la concha mientras Solar carga
  paso(av, { espada: true, cargar: true }); paso(av, { cargar: true }, 1.2);
  const giro = paso(av, {}, .5);
  assert.ok(tipos(giro).includes('remolino') && tipos(giro).includes('volteo'));
  assert.equal(c.estado, 'volteado');
  assert.equal(c.hp, 3, 'voltearlo no le quita vida');
  c.inv = 0; r.espada = null;
  mirar(av, 0, -1);
  pulsar(av, 'espada'); paso(av, {}, .2);
  assert.ok(c.muerto, 'panza arriba, un tajo de Solar (el doble) basta');
});

test('caracol: Lunar le cae encima de un salto y lo voltea; sus babas frenan a la rana', () => {
  const av = nueva(), l = activa(av);
  assert.equal(l.id, 'lunar');
  Object.assign(l, { x: 13.5, y: 30.5, vx: 0, vy: 0 });
  Object.assign(av.ranas.solar, { x: 6.5, y: 33.5 });
  const c = ponerEnemigo(av, 'caracol', 13.5, 28.5, { estado: 'concha', t: -9 });
  const ev = saltar(av, 0, -1);
  assert.ok(tipos(ev).includes('pisoton'), 'cae encima');
  assert.equal(c.estado, 'volteado');
  assert.ok(!tipos(paso(av, { mx: .2 }, .4)).includes('herida'), 'panza arriba no hace daño');
  // Babas: la misma carrera, con y sin rastro.
  const carrera = conBaba => {
    const av2 = nueva(), r = activa(av2);
    Object.assign(r, { x: 12.5, y: 30.5, vx: 0, vy: 0 });
    if (conBaba) for (let x = 12.5; x < 16; x += .3) av2.babas.push({ x, y: 30.5, vida: 6 });
    const x0 = r.x; paso(av2, { mx: 1 }, .5); return r.x - x0;
  };
  const libre = carrera(false), pegada = carrera(true);
  assert.ok(pegada < libre * .7, `con babas avanza ${pegada.toFixed(2)} frente a ${libre.toFixed(2)}`);
  // El caracol deja rastro al andar.
  const av3 = nueva();
  const c3 = ponerEnemigo(av3, 'caracol', 8.5, 29.5, { t: 0 });
  paso(av3, {}, 3);
  assert.ok(av3.babas.length >= 3, 'deja babas');
  void c3;
});

// ───────────────────────── control ─────────────────────────
/** Lunar en el mismo prado, mirando hacia arriba. */
function lunarEnElPrado() {
  const av = nueva();
  if (av.activa !== 'lunar') { av.cambiar(); av.eventos(); }
  const r = activa(av);
  Object.assign(r, { x: 13.5, y: 30.5, vx: 0, vy: 0, espera: false });
  Object.assign(av.ranas.solar, { x: 6.5, y: 33.5 });
  mirar(av, 0, -1);
  return av;
}

test('control: lo pulsado mientras la rana está ocupada se hace en cuanto puede (y no antes)', () => {
  // Lunar: SALTO pulsado a media estocada salta al acabar el tajo.
  let av = lunarEnElPrado(), r = activa(av);
  paso(av, { espada: true }); paso(av, {}, .1);
  assert.ok(r.espada, 'está dando el tajo');
  let ev = [...paso(av, { habilidad: true }), ...paso(av, {}, .25)];
  assert.ok(tipos(ev).includes('salto'), 'salta al acabar el tajo');
  // Lunar: ESPADA pulsada justo antes de caer sale al aterrizar.
  av = lunarEnElPrado(); r = activa(av);
  paso(av, { habilidad: true });
  assert.ok(r.salto, 'está en el aire');
  while (r.salto && r.salto.dur - r.salto.t > .1) paso(av);
  ev = [...paso(av, { espada: true }), ...paso(av, {}, .2)];
  assert.ok(tipos(ev).includes('aterriza') && tipos(ev).includes('espada'), 'el tajo sale al aterrizar');
  assert.ok(tipos(ev).indexOf('aterriza') < tipos(ev).indexOf('espada'));
  // Solar: ESPADA pulsada al final de la voltereta sale al levantarse.
  av = solarEnElPrado(); r = activa(av);
  paso(av, { habilidad: true, mx: 1 }); paso(av, {}, .18);
  assert.ok(r.voltereta, 'está rodando');
  ev = [...paso(av, { espada: true }), ...paso(av, {}, .2)];
  assert.ok(tipos(ev).includes('fin-voltereta') && tipos(ev).includes('espada'), 'el tajo sale al acabar de rodar');
  // Durante el parón de un golpe tampoco se pierde nada.
  av = solarEnElPrado(); r = activa(av);
  av.pausaGolpe = .1;
  ev = [...paso(av, { espada: true }), ...paso(av, {}, .2)];
  assert.ok(tipos(ev).includes('espada'), 'el tajo sale tras el parón');
  // Pero la memoria es corta: rodar pulsado al principio de un tajo largo no rueda después.
  av = solarEnElPrado(); r = activa(av);
  paso(av, { espada: true }); paso(av, {}, .02);
  ev = [...paso(av, { habilidad: true, mx: 1 }), ...paso(av, { mx: 1 }, .6)];
  assert.ok(!tipos(ev).includes('voltereta'), 'una pulsación vieja no se hace sola');
  assert.ok(AYUDA.memoria >= .15 && AYUDA.memoria <= .22, "memoria corta");
});

test('control: el tajo apunta al bicho a tiro si va a dar al aire, pero respeta la palanca', () => {
  const tajo = (ex, ey, mando = {}) => {
    const av = lunarEnElPrado(), r = activa(av);
    const e = ponerEnemigo(av, 'mosquito', r.x + ex, r.y + ey + .25, { estado: 'ronda', t: 0 });
    paso(av, { espada: true, ...mando }); paso(av, mando, .2);
    return { e, r };
  };
  for (const [ex, ey, sitio] of [[1, 0, 'a la derecha'], [-1, 0, 'a la izquierda'], [0, 1, 'detrás'], [.8, .8, 'en diagonal atrás']]) {
    assert.ok(tajo(ex, ey).e.muerto, `con la palanca suelta le da ${sitio}`);
  }
  assert.ok(tajo(1, 0, { mx: .8, my: -.6 }).e.muerto, 'con la palanca cerca de esa dirección, también');
  const { e, r } = tajo(1, 0, { mx: -1 });
  assert.ok(!e.muerto, 'con la palanca hacia el otro lado, el tajo va adonde se pide');
  assert.ok(r.dir[0] < 0);
  // Un enemigo a 2,5 casillas está fuera de la ayuda.
  assert.ok(!tajo(2.5, 0).e.muerto, 'no persigue lo que está lejos');
});

test('control: durante el tajo la rana no se gira con la palanca', () => {
  const av = lunarEnElPrado(), r = activa(av);
  paso(av, { espada: true });
  paso(av, { mx: 1 }, .1);
  assert.deepEqual(r.dir, [0, -1], 'sigue mirando hacia donde tajó');
  paso(av, { mx: 1 }, .3);
  assert.deepEqual(r.dir, [1, 0], 'al acabar ya mira adonde va');
});

test('control: Solar se centra sola al empujar un bloque aunque llegue de refilón', () => {
  const av = enMolino({ banderas: ['grupo:dos-losas', 'puerta:sala-escudo', 'cofre:escudo'], objetosClave: ['escudo'], activa: 'solar' });
  quitarEnemigos(av);
  const bloque = av.cosas.find(c => c.tipo === 'bloque');
  const r = activa(av);
  Object.assign(r, { x: bloque.tx + .5 + .44, y: bloque.ty + 1.5, vx: 0, vy: 0 });
  empujarHasta(av, 0, -1, () => bloque.ty === 19, 2);
  assert.ok(Math.abs(r.x - (bloque.tx + .5)) < .1, `queda centrada (${(r.x - bloque.tx - .5).toFixed(2)})`);
});

test('control: CAMBIAR pulsado mientras la otra rana salta se hace al aterrizar', () => {
  const av = lunarEnElPrado();
  av.ranas.solar.salto = { x0: 6.5, y0: 33.5, x1: 6.5, y1: 33.5, t: .3, dur: .42, alto: .9 };
  const ev = [...paso(av, { cambiar: true }), ...paso(av, {}, .2)];
  assert.ok(tipos(ev).includes('cambio'));
  assert.equal(av.activa, 'solar');
});

// ───────────────────────── atascos ─────────────────────────
test('atascos: ningún bloque ni tronco de los mapas empieza sin poder llegar a su sitio', () => {
  for (const [nivel, banderas] of [['orilla', []], ['molino', ['grupo:dos-losas', 'puerta:sala-escudo']]]) {
    const av = nueva({ nivel, entrada: 'inicio', banderas });
    const piezas = av.cosas.filter(c => c.tipo === 'bloque' || c.tipo === 'tronco');
    assert.ok(piezas.length, `${nivel} tiene piezas que empujar`);
    for (const c of piezas) assert.equal(c.sinMeta, false, `${nivel}: ${c.tipo} en ${c.casa} puede llegar a algo útil`);
  }
});

test('atascos: el bloque del molino empujado contra el caz vuelve solo a su sitio (y el camino bueno nunca se marca)', () => {
  const av = enMolino({ banderas: ['grupo:dos-losas', 'puerta:sala-escudo', 'cofre:escudo'], objetosClave: ['escudo'], activa: 'solar' });
  quitarEnemigos(av);
  const bloque = av.cosas.find(c => c.tipo === 'bloque'), r = activa(av);
  // Camino bueno: (8,20) → (8,18) y nunca se da por atascado.
  ir(av, 8.5, 21.6);
  empujarHasta(av, 0, -1, () => bloque.ty === 18);
  assert.equal(bloque.atasco, 0, 'en (8,18) aún puede llegar a la losa');
  // Uno más al norte: contra el agua, ya no hay manera.
  empujarHasta(av, 0, -1, () => bloque.ty === 17);
  assert.ok(bloque.atasco > 0, 'en (8,17) se da por atascado');
  // Mientras Solar esté encima de su sitio, espera; luego vuelve con aviso.
  Object.assign(r, { x: 8.5, y: 20.5 });
  paso(av, {}, 2);
  assert.equal(bloque.ty, 17, 'no aplasta a nadie al volver');
  Object.assign(r, { x: 12.5, y: 20.5 });
  const ev = paso(av, {}, 1.5);
  assert.deepEqual([bloque.tx, bloque.ty], [8, 20], 'vuelve a su sitio');
  assert.ok(tipos(ev).includes('atasco'));
  assert.ok(ev.some(e => e.tipo === 'aviso' && e.clave === 'atasco'));
  assert.equal(av.ocupante[av.i(8, 20)], bloque);
  // Y desde ahí el puzle sigue saliendo.
  ir(av, 8.5, 21.6);
  empujarHasta(av, 0, -1, () => bloque.ty === 18);
  ir(av, 9.6, 18.5);
  empujarHasta(av, -1, 0, () => bloque.tx === 4);
  paso(av, {}, .5);
  assert.ok(av.banderas.has('grupo:puente-caz'));
});

test('atascos: un tronco no cae al agua ancha (no se pierde) y si queda encajado vuelve a su sitio', () => {
  const av = nueva({ nivel: 'orilla', entrada: 'inicio', activa: 'solar' });
  if (av.activa !== 'solar') { av.cambiar(); av.eventos(); }
  const tronco = av.cosas.find(c => c.tipo === 'tronco' && c.casa[0] === 14), r = activa(av);
  Object.assign(av.ranas.lunar, { x: 4.5, y: 16.5, espera: true });
  // Lo llevamos a la orilla del arroyo (tres de ancho).
  tronco.tx = 14; tronco.ty = 18; tronco.x = 14.5; tronco.y = 18.5; av.recalcular();
  Object.assign(r, { x: 14.5, y: 17.4, vx: 0, vy: 0 });
  empujarHasta(av, 0, 1, () => tronco.ty === 19);
  const ev = paso(av, { mx: 0, my: 1 }, .6);
  assert.equal(tronco.ty, 19, 'el arroyo es ancho: el tronco no cae');
  assert.ok(ev.some(e => e.tipo === 'aviso' && e.clave === 'agua-ancha'), 'y se explica por qué');
  assert.ok(![...av.banderas].some(b => b.startsWith('fuera:orilla:14')), 'no se pierde para siempre');
  Object.assign(r, { x: 8.5, y: 16.5 });
  paso(av, {}, 1.6);
  assert.deepEqual([tronco.tx, tronco.ty], [14, 16], 'encajado en la orilla del arroyo, vuelve a su sitio');
  // En la acequia crecida tampoco cae (ni se da por perdido: cuando baje, servirá).
  const otro = av.cosas.find(c => c.tipo === 'tronco' && c.casa[0] === 10);
  Object.assign(r, { x: 10.5, y: 16.6 });
  const crecida = paso(av, { mx: 0, my: -1 }, 1.2);
  assert.equal(otro.ty, 15, 'la crecida es ancha: el tronco no cae');
  assert.ok(crecida.some(e => e.tipo === 'tope'), 'se nota que no entra');
  assert.equal(otro.sinMeta, false, 'y sigue vigilado');
  // Cuando baja, en la acequia (estrecha) sí cae y hace de puente.
  av.cosas.find(c => c.presa).vivo = false; av.recalcular();
  paso(av, {}, 3.5);
  empujarHasta(av, 0, -1, () => av.plataforma[av.i(10, 12)] === 3);
  assert.ok(!av.cosas.includes(otro), 'el tronco de la acequia flota');
});
