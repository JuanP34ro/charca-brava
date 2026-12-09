// Pruebas de la historia del Capítulo I: el Cuaderno de la charca, la Abuela Carpa y lo que se aprende al caer.
// Sin navegador: node --test tests/*.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Aventura, ENEMIGOS } from '../aventura/nucleo.mjs';
import { NIVELES } from '../aventura/niveles.mjs';
import { PROLOGO, EPILOGO, PORTADA, FINAL, CONSEJOS, PISTAS, BARKS, consejosNuevos, cuaderno, alCaer } from '../aventura/historia.mjs';
import { ritmo, textoPlano, marcasCerradas, duracionFrase, VOZ } from '../aventura/dialogo.mjs';
import { CARAS, BUSTOS, bustoDe, bustosPedidos, caraBase, colocar, voltear } from '../aventura/retratos.mjs';

const DT = 1 / 60;
function semilla(n = 7) {
  return () => { n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function nueva(guardado = null) {
  const av = new Aventura({ niveles: NIVELES, guardado, aleatorio: semilla() });
  av.enemigos = av.enemigos.filter(e => e.tipo === 'jefe');
  av.eventos();
  return av;
}
const activa = av => av.ranas[av.activa];
function paso(av, mando = {}, seg = DT) {
  const ev = [];
  for (let t = 0; t < seg - 1e-9; t += DT) { av.actualizar(DT, mando); ev.push(...av.eventos()); }
  return ev;
}
/** Todos los niveles cargados, para ver qué banderas se pueden ganar en cada uno. */
const ENTRADA = { orilla: null, molino: { nivel: 'molino', entrada: 'inicio' } };
const niveles = () => Object.keys(NIVELES).map(id => nueva(ENTRADA[id] ?? { nivel: id, entrada: Object.keys(NIVELES[id].entradas)[0] }));

/** Las banderas que el núcleo puede poner jugando el capítulo. */
function banderasPosibles() {
  const b = new Set(['cayo']);
  for (const av of niveles()) {
    for (const d of av.disparadores) if (d.bandera) b.add('disp:' + d.bandera);
    for (const id of av.grupos.keys()) b.add('grupo:' + id);
    for (const c of av.cosas) {
      if (c.tipo === 'cofre') b.add('cofre:' + c.bandera);
      if (c.tipo === 'renacuajo') b.add('rescate:' + c.bandera);
      if (c.tipo === 'carpa') b.add('hablar:' + c.bandera);
      if (c.tipo === 'cerradura') b.add('puerta:' + c.bandera);
    }
    if (av.enemigos.some(e => e.tipo === 'jefe')) b.add('jefe:' + av.nivelId);
  }
  return b;
}

// ───────────────────────── el cuaderno ─────────────────────────
test('cuaderno: cada consejo se puede ganar jugando, con su id único y una frase corta', () => {
  const posibles = banderasPosibles();
  const ids = new Set();
  for (const c of CONSEJOS) {
    assert.ok(!ids.has(c.id), `id repetido: ${c.id}`); ids.add(c.id);
    assert.ok(['solar', 'lunar', 'carpa', 'pecas', 'bruma'].includes(c.quien), `${c.id}: lo dice alguien de la historia`);
    assert.ok(c.texto.length <= 110, `${c.id}: frase corta (${c.texto.length} letras)`);
    if (typeof c.si === 'string') assert.ok(posibles.has(c.si), `${c.id}: la bandera ${c.si} no la pone nada del capítulo`);
  }
  // El de los pequeños pide rescatar a los dos renacuajos.
  assert.ok(posibles.has('rescate:pecas') && posibles.has('rescate:bruma'));
  const pequenos = CONSEJOS.find(c => c.id === 'pequenos');
  assert.equal(pequenos.si(new Set(['rescate:pecas'])), false, 'con uno solo, aún no');
  assert.equal(pequenos.si(new Set(['rescate:pecas', 'rescate:bruma'])), true);
});

test('cuaderno: los consejos se apuntan una vez, en orden, y el cuaderno los lista todos', () => {
  const b = new Set(['disp:carpa', 'cayo', 'grupo:dos-losas']);
  assert.deepEqual(consejosNuevos(b).map(c => c.id), ['la-otra', 'caer', 'ayudar']);
  b.add('consejo:la-otra');
  assert.deepEqual(consejosNuevos(b).map(c => c.id), ['caer', 'ayudar'], 'el apuntado ya no vuelve a salir');
  const lista = cuaderno(b);
  assert.equal(lista.length, CONSEJOS.length);
  assert.deepEqual(lista.filter(c => c.tiene).map(c => c.id), ['la-otra']);
  assert.equal(consejosNuevos(new Set()).length, 0, 'al empezar no hay ninguno: se ganan haciendo');
});

// ───────────────────────── el prólogo ─────────────────────────
test('cinemáticas: el prólogo cuenta cuatro cosas y el epílogo deja ganas de más; todos los fondos existen', () => {
  assert.equal(PROLOGO.length, 4);
  assert.ok(EPILOGO.length >= 2);
  assert.match(EPILOGO.at(-1).texto, /Corona/, 'el epílogo termina con la Corona: lo que viene');
  assert.ok(EPILOGO.some(e => /Raíces Huecas/.test(e.texto)), 'y anuncia el Capítulo II');
  const dentro = v => v >= 0 && v <= 1;
  for (const e of [...PROLOGO, ...EPILOGO, PORTADA, FINAL]) {
    assert.ok(fs.existsSync(new URL('../aventura/' + e.fondo, import.meta.url)), e.fondo);
    for (const p of [e.desde, e.hasta].filter(Boolean)) assert.ok(dentro(p[0]) && dentro(p[1]) && p[2] >= 1, `${e.fondo}: encuadre ${p}`);
    for (const l of e.luces ?? []) assert.ok(dentro(l.x) && dentro(l.y) && l.color.length === 3, `${e.fondo}: luz fuera del dibujo`);
    if (e.corona) assert.ok(fs.existsSync(new URL('../aventura/' + e.corona.dibujo, import.meta.url)), 'la Corona es la del clásico');
  }
  for (const e of [...PROLOGO, ...EPILOGO]) assert.ok(e.texto.length > 20 && e.texto.length <= 180, 'rótulos que se leen de un vistazo');
  // La música de las cinemáticas existe.
  for (const pista of ['prologo', 'epilogo']) assert.ok(fs.existsSync(new URL(`../aventura/audio/${pista}.m4a`, import.meta.url)), pista);
});

/** Los textos de una frase suelta (todas sus variantes, también las de después de aprender). */
const barkTextos = b => [...(Array.isArray(b.textos) ? b.textos : Object.values(b.textos).flat()), ...Object.values(b.tras ?? {}).flatMap(t => t.textos)];

/** Todo lo que se dice en el capítulo: zonas, al entrar, al abrir mecanismos, cosas, carpa, jefe y final. */
function lineasDelCapitulo() {
  return Object.values(NIVELES).flatMap(n => [
    ...(n.disparadores ?? []).flatMap(d => d.dialogo ?? []), ...(n.alEntrar ?? []),
    ...Object.values(n.grupos ?? {}).flatMap(g => g.dialogo ?? []),
    ...Object.values(n.leyenda ?? {}).flatMap(l => [l.cosa?.texto, l.cosa?.despues, ...(l.cosa?.segun ?? []).map(s => s.lineas)].flat().filter(x => x && typeof x === 'object')),
    ...(n.arena?.dialogo ?? []), ...(n.arena?.dialogoFin ?? []), ...(n.final?.dialogo ?? [])
  ]);
}

// ───────────────────────── 50/50 y todos aprenden ─────────────────────────
test('50/50: Solar y Lunar ganan los mismos consejos y hablan lo mismo', () => {
  const de = q => CONSEJOS.filter(c => c.quien === q).length;
  assert.equal(de('solar'), de('lunar'), `consejos: Solar ${de('solar')}, Lunar ${de('lunar')}`);
  const lineas = lineasDelCapitulo();
  const dice = q => lineas.filter(l => l.quien === q).length;
  assert.ok(Math.abs(dice('solar') - dice('lunar')) <= 1, `frases: Solar ${dice('solar')}, Lunar ${dice('lunar')}`);
  // Al caer, cada una anima una vez y da la pista la otra.
  for (let n = 1; n <= 3; n++) assert.equal(new Set(alCaer('jefe', n).map(l => l.quien)).size, 2);
});

test('todos aprenden, y se ve en lo que hacen (no lo dicen)', () => {
  for (const q of ['solar', 'lunar', 'carpa', 'pecas', 'bruma']) assert.ok(CONSEJOS.some(c => c.quien === q), `${q} tiene su página en el cuaderno`);
  const lineas = lineasDelCapitulo(), texto = q => lineas.filter(l => l.quien === q).map(l => l.texto).join(' ');
  // Solar: no sabe dar las gracias… y al final le deja a Lunar el golpe («Déjamelo a mí» → «Tuya»).
  const losas = NIVELES.molino.grupos['dos-losas'].dialogo;
  assert.ok(losas.some(l => l.quien === 'solar' && l.texto === '…') && losas.some(l => /No he dicho nada/.test(l.texto)));
  assert.match(texto('solar'), /déjamelo a mí/i);
  assert.equal(BARKS.tuya.quien, 'solar'); assert.match(BARKS.tuya.textos[0], /Tuya/);
  assert.equal(BARKS['se-queda'].tras.solar.si, 'grupo:dos-losas', 'después de las losas, lo que dice Solar al quedarse cambia');
  // Lunar: siempre «¡Primera!»… hasta la puerta de la Avispa.
  assert.match(NIVELES.orilla.grupos['puente-arroyo'].dialogo[0].texto, /Primera/);
  assert.match(texto('lunar'), /Segunda\. Por esta vez/);
  assert.equal(BARKS['se-queda'].tras.lunar.si, 'disp:antesala');
  // La Abuela Carpa: tardó en pedir ayuda, y lo reconoce con humor.
  assert.match(texto('carpa'), /orgullo pesa más que las escamas/);
  // Pecas: el epílogo lo enseña esperando a Bruma.
  assert.ok(EPILOGO.some(e => /Pecas iba el último/.test(e.texto)));
  // Bruma: susurra… pero lo importante lo dice en voz alta, y en la pelea grita «¡AHORA!».
  const bruma = lineas.filter(l => l.quien === 'bruma');
  assert.ok(bruma.some(l => l.texto.startsWith('_')) && bruma.some(l => /clava/.test(l.texto) && !l.texto.includes('_')));
  assert.equal(BARKS.ahora.quien, 'bruma');
  // La Avispa: tenía sed (no es mala), y no consigue terminar de pedir perdón.
  const fin = NIVELES.molino.arena.dialogoFin.filter(l => l.quien === 'avispa').map(l => l.texto);
  assert.ok(fin.some(t => /secó/.test(t)) && fin.some(t => /renacuajos que…$/.test(t)));
  // El jefe es de las dos: la pista nombra el salto de Lunar y el escudo de Solar.
  assert.match(PISTAS.jefe.mas, /Lunar/); assert.match(PISTAS.aguijon.texto, /Solar/);
});

test('tono adulto: nadie dice la moraleja', () => {
  const MORALEJA = [/\bser (valiente|fuerte)\b/i, /de valientes/i, /pedir ayuda (no )?es/i, /tener miedo es/i, /caer no es/i,
    /\blo (bueno|importante|que importa) es\b/i, /hay que (ayudar|compartir)/i, /\bjuntas (somos|llegamos)/i, /\baprend(e|emos|imos) que\b/i];
  const todo = [
    ...lineasDelCapitulo().filter(l => l.texto).map(l => l.texto), ...CONSEJOS.map(c => c.texto), ...[...PROLOGO, ...EPILOGO].map(e => e.texto),
    ...[1, 2, 3].flatMap(n => alCaer('otro', n).map(l => l.texto)), ...Object.values(BARKS).flatMap(barkTextos)
  ];
  for (const t of todo) for (const m of MORALEJA) assert.doesNotMatch(textoPlano(t), m, `suena a moraleja: «${t}»`);
  // «Vale» es una muletilla de Lunar: nadie más la dice.
  for (const l of lineasDelCapitulo()) if (l.texto && /\bvale\b/i.test(textoPlano(l.texto))) assert.equal(l.quien, 'lunar', l.texto);
});

test('diálogos: cuadros cortos, escenas cortas, marcas bien cerradas y silencios racionados', () => {
  const escenas = Object.values(NIVELES).flatMap(n => [
    n.alEntrar, ...(n.disparadores ?? []).map(d => d.dialogo), ...Object.values(n.grupos ?? {}).map(g => g.dialogo),
    ...Object.values(n.leyenda ?? {}).flatMap(l => [l.cosa?.despues, ...(l.cosa?.segun ?? []).map(x => x.lineas), l.cosa?.tipo === 'renacuajo' && l.cosa.texto]),
    n.arena?.dialogo, n.arena?.dialogoFin, n.final?.dialogo
  ]).filter(Array.isArray);
  let fijos = 0;
  for (const esc of escenas) {
    const cuadros = esc.filter(l => l.quien !== 'silencio');
    assert.ok(cuadros.length <= 8, `escena de ${cuadros.length} cuadros: «${cuadros[0]?.texto}»`);
    assert.ok(esc.filter(l => l.quien === 'silencio').length <= 2, 'como mucho dos silencios por escena');
    assert.ok(esc.filter(l => l.texto === '…').length <= 1, 'como mucho un «…» por escena');
    for (const l of esc) {
      if (l.quien === 'silencio') { assert.ok(l.ms >= 500 && l.ms <= 1600); if (l.fija) fijos++; continue; }
      assert.ok(marcasCerradas(l.texto), `marcas sin cerrar: «${l.texto}»`);
      const max = l.quien === 'cartel' ? 95 : 82;
      assert.ok(textoPlano(l.texto).length <= max, `cuadro largo (${textoPlano(l.texto).length}): «${l.texto}»`);
    }
  }
  assert.ok(fijos >= 1 && fijos <= 2, 'uno o dos silencios que no se pueden saltar en el capítulo');
});

test('frases sueltas: cada una la dice alguien, es corta y su bandera se puede ganar', () => {
  const posibles = banderasPosibles();
  for (const [id, b] of Object.entries(BARKS)) {
    for (const t of barkTextos(b)) { assert.ok(textoPlano(t).length <= 30, `${id}: «${t}» es larga`); assert.ok(marcasCerradas(t), `${id}: ${t}`); }
    if (b.quien) assert.ok(VOZ[b.quien], `${id}: ${b.quien} no tiene voz`);
    else assert.deepEqual(Object.keys(b.textos).sort(), ['lunar', 'solar'], `${id}: frases de las dos ranas`);
    for (const t of Object.values(b.tras ?? {})) assert.ok(posibles.has(t.si), `${id}: la bandera ${t.si} no la pone nada`);
  }
  // 50/50 también aquí: las dos ranas dicen lo mismo de frases sueltas.
  const de = q => Object.values(BARKS).filter(b => b.quien === q || (!b.quien && b.textos[q])).length;
  assert.equal(de('solar'), de('lunar'), `Solar ${de('solar')}, Lunar ${de('lunar')}`);
});

test('ritmo: cada voz a su velocidad, pausas en la puntuación, el susurro más lento y las marcas no se leen', () => {
  assert.equal(textoPlano('¿Quién entra en ^MI^ molino?|'), '¿Quién entra en MI molino?');
  const r = ritmo('Hola, tú. Ven…| ya.', 'solar');
  assert.equal(r.letras.map(l => l.c).join(''), 'Hola, tú. Ven… ya.');
  const en = c => r.letras.find(l => l.c === c).en;
  const paso = 1 / VOZ.solar.cps;
  assert.ok(en('t') - en(',') > paso + .1, 'tras la coma, una pausa');
  assert.ok(en('V') - en('.') > paso + .25, 'tras el punto, más');
  assert.ok(en('y') - en('…') > paso + .45 + .4, 'tras «…» y el silencio, mucho más');
  assert.ok(ritmo('aaaa', 'carpa').dura > ritmo('aaaa', 'lunar').dura, 'la Abuela Carpa habla más despacio que Lunar');
  assert.ok(ritmo('_aaaa_', 'solar').dura > ritmo('aaaa', 'solar').dura, 'el susurro va más lento');
  assert.deepEqual(ritmo('a *b* c', 'solar').letras.find(l => l.c === 'b').efectos, ['enf']);
  assert.ok(!marcasCerradas('una *sola'));
  assert.ok(duracionFrase('¡Mía!') >= 1.4 && duracionFrase('x'.repeat(200)) <= 4.5);
});
// ───────────────────────── los dibujos de la historia ─────────────────────────
test('dibujos de la historia: las viñetas abren el prólogo y el epílogo, y cada personaje que habla tiene retrato', () => {
  assert.equal(PROLOGO[0].fondo, 'img/prologo-isla.webp', 'el prólogo empieza en la isla, con la Corona guardada');
  assert.equal(EPILOGO[0].fondo, 'img/epilogo-casa.webp', 'el epílogo empieza con los renacuajos en casa');
  // Los retratos del diálogo (juego.mjs no se puede importar sin navegador: se leen del texto).
  const juego = fs.readFileSync(new URL('../aventura/juego.mjs', import.meta.url), 'utf8');
  const bloque = juego.match(/const RETRATO = \{([\s\S]*?)\};/)[1];
  const retratos = Object.fromEntries([...bloque.matchAll(/'?([\w-]+)'?: '([^']+)'/g)].map(m => [m[1], m[2]]));
  for (const [quien, ruta] of Object.entries(retratos)) assert.ok(fs.existsSync(new URL('../aventura/' + ruta, import.meta.url)), `${quien}: falta ${ruta}`);
  const lineas = lineasDelCapitulo();
  const quienes = new Set(lineas.map(l => l.quien));
  for (const q of ['carpa', 'pecas', 'bruma', 'avispa']) assert.ok(quienes.has(q) && retratos[q], `${q} habla y tiene retrato`);
  // Al rendirse, la Avispa habla con la cara de arrepentida.
  const fin = NIVELES.molino.arena.dialogoFin.filter(l => l.quien === 'avispa');
  assert.ok(fin.length >= 2 && fin.every(l => l.cara === 'arrepentida' && retratos['avispa-arrepentida']));
  // Pecas y Bruma: el pintor elige el dibujo por la bandera del renacuajo.
  const renacuajos = Object.values(NIVELES).flatMap(n => Object.values(n.leyenda ?? {})).filter(l => l.cosa?.tipo === 'renacuajo').map(l => l.cosa.bandera);
  assert.deepEqual(renacuajos.sort(), ['bruma', 'pecas']);
});

// ───────────────────────── la Abuela Carpa ─────────────────────────
test('carpa: habla al llegar al arroyo, y después da la pista de lo que falta', () => {
  const av = nueva();
  const carpa = av.cosas.find(c => c.tipo === 'carpa');
  assert.ok(carpa, 'la Abuela Carpa vive en el arroyo de la orilla');
  const r = activa(av);
  const delante = () => { Object.assign(r, { x: carpa.tx + .5, y: carpa.ty + 1.45, dir: [0, -1], vx: 0, vy: 0 }); av.buscarInteraccion(); return av.interaccion; };
  assert.equal(delante()?.cosa, undefined, 'antes de conocerla no se le puede hablar');

  // Al cruzar la franja del arroyo, se presenta.
  Object.assign(r, { x: 9.5, y: 26.6 });
  const ev = paso(av, { my: -1 }, .5);
  const dlg = ev.find(e => e.tipo === 'dialogo');
  assert.equal(dlg?.lineas[0].quien, 'carpa');
  assert.ok(dlg.lineas.some(l => /cuatro familias/.test(l.texto)), 'cuenta quién levantó el molino');
  assert.ok(dlg.lineas.some(l => l.quien === 'solar' && /pedido ayuda/.test(l.texto)), 'y Solar pregunta lo que ella misma no hace');
  assert.ok(av.banderas.has('disp:carpa'));

  const i = delante();
  assert.equal(i?.cosa, carpa); assert.equal(i.accion, 'Hablar');
  const pista = () => { av.interactuar(carpa, r); return av.eventos().find(e => e.tipo === 'dialogo').lineas.map(l => l.texto).join(' '); };
  assert.match(pista(), /losa vieja/, 'primero: la losa del otro lado');
  assert.ok(av.banderas.has('hablar:carpa'), 'preguntarle cuenta: «pedir ayuda no es rendirse»');
  av.banderas.add('grupo:puente-arroyo');
  assert.match(pista(), /juncos/, 'luego: los juncos que tapan la acequia');
  av.banderas.add('agua:acequia');
  assert.match(pista(), /tronco/, 'luego: el tronco flota');
  av.banderas.add('disp:ver-molino');
  assert.match(pista(), /dos/, 'luego: las puertas del molino piden dos');
  assert.match(pista(), /volved/, 'y si caéis, volved');
  av.banderas.add('jefe:molino');
  assert.match(pista(), /raíces/, 'al final: el agua vuelve, y algo más abajo suena raro');
});

// ───────────────────────── caer y aprender ─────────────────────────
test('caer: la derrota dice qué os ha pillado, apunta «cayo» y se recuerda al reintentar', () => {
  const av = nueva();
  const r = activa(av);
  r.inv = 0;
  av.herir(r, 99, r.x, r.y - 1, false, 'saltamontes');
  const ev = av.eventos();
  assert.equal(ev.find(e => e.tipo === 'herida').causa, 'saltamontes');
  assert.deepEqual(ev.find(e => e.tipo === 'derrota'), { tipo: 'derrota', causa: 'saltamontes', rana: r.id });
  assert.ok(av.banderas.has('cayo'));
  assert.deepEqual(consejosNuevos(av.banderas).map(c => c.id), ['caer'], 'caer también enseña: se gana un consejo');
  av.reintentar();
  assert.ok(av.banderas.has('cayo'), 'lo aprendido no se pierde al volver a intentarlo');
  assert.ok(nueva(av.guardado()).banderas.has('cayo'), 'y se guarda');
});

test('caer: un mosquito que toca a la rana deja su nombre como causa', () => {
  const av = nueva();
  const r = activa(av);
  Object.assign(r, { inv: 0 });
  const e = av.nuevoEnemigo({ id: 99001, tipo: 'mosquito', x: r.x + .2, y: r.y, tx: Math.floor(r.x), ty: Math.floor(r.y) });
  let herida = null;
  for (let t = 0; t < 3 && !herida; t += DT) {
    Object.assign(e, { x: r.x + .2, y: r.y });
    av.actualizar(DT, {});
    herida = av.eventos().find(x => x.tipo === 'herida');
  }
  assert.equal(herida?.causa, 'mosquito');
});

test('caer: cada cosa que puede herir tiene su pista, y desde el tercer intento hay más ayuda', () => {
  for (const causa of [...ENEMIGOS, 'barro', 'aguijon', 'agua']) {
    assert.ok(PISTAS[causa], `falta la pista para ${causa}`);
    const l = alCaer(causa, 1);
    assert.equal(l.length, 3, 'dos frases de ánimo y la pista');
    assert.equal(l[2].texto, PISTAS[causa].texto);
    assert.notEqual(l[2].quien, l[1].quien, 'la pista la da la otra rana: se ayudan');
    const tercera = alCaer(causa, 3);
    if (PISTAS[causa].mas) assert.equal(tercera.at(-1).texto, PISTAS[causa].mas);
    else assert.equal(tercera.length, 3);
  }
  assert.ok(Object.values(PISTAS).filter(p => p.mas).length >= 4, 'los sitios difíciles tienen ayuda extra');
  assert.equal(alCaer('algo-raro', 1)[2].texto, PISTAS.otro.texto, 'lo desconocido también da un consejo');
  assert.equal(alCaer('jefe', 9).length, 4, 'pasado el tercer intento sigue ayudando');
  // El ánimo cambia con los intentos, y nunca es «has perdido» a secas.
  assert.notEqual(alCaer('pez', 1)[0].texto, alCaer('pez', 2)[0].texto);
  for (const n of [1, 2, 3]) for (const l of alCaer('jefe', n)) assert.doesNotMatch(l.texto, /has perdido|game over|fin del juego/i);
});

// ───────────────────────── el mérito se reparte ─────────────────────────
test('final: la Avispa confiesa lo de la corona y el cofre de la piedra reparte el mérito', () => {
  const av = nueva({ nivel: 'molino', entrada: 'inicio' });
  const fin = NIVELES.molino.arena.dialogoFin.map(l => l.texto).join(' ');
  assert.match(fin, /voz que brillaba/, 'la Avispa habla de la voz que brillaba (la Corona, sin nombrarla)');
  const cofre = av.cosas.find(c => c.tipo === 'cofre' && c.bandera === 'piedra-cantora');
  cofre.escondido = false;
  const r = activa(av);
  av.interactuar(cofre, r);
  const ev = av.eventos().find(e => e.tipo === 'cofre');
  assert.deepEqual(ev.vuelta, { nivel: 'orilla', entrada: 'desde-molino' }, 'el cofre de la piedra devuelve al patio del molino');
  const despues = ev.despues.map(l => l.texto).join(' ');
  assert.match(despues, /Mitad y mitad/, 'el mérito se reparte (y Lunar cree que le tocó un poco más)');
  assert.ok(['solar', 'lunar'].every(q => ev.despues.some(l => l.quien === q)));
  // Lo demás se dice fuera, con el agua corriendo: la Abuela Carpa donde el caz da a la acequia.
  const carpa = NIVELES.orilla.final.dialogo, dice = carpa.map(l => l.texto).join(' ');
  assert.ok(carpa.filter(l => l.quien !== 'silencio').every(l => l.quien === 'carpa'));
  assert.match(dice, /desafinada/, 'la piedra canta, pero no del todo: el final cuesta algo');
  assert.match(dice, /raíces/, 'y la Abuela Carpa anuncia lo que viene');
  assert.ok(av.banderas.has('cofre:piedra-cantora'));
  assert.ok(consejosNuevos(av.banderas).some(c => c.id === 'merito'));
});

test('diálogos: Pecas y Bruma hablan con su nombre', () => {
  const av = nueva({ nivel: 'molino', entrada: 'inicio' });
  const quien = new Set(av.cosas.filter(c => c.tipo === 'renacuajo').flatMap(c => c.texto.map(l => l.quien)));
  assert.ok(quien.has('pecas') && quien.has('bruma'));
  assert.ok(!quien.has('renacuajo'));
});

// ───────────────────────── bustos con expresiones ─────────────────────────
test('bustos: cada cara usada existe, cada busto pedido sale en alguna línea y las dos ranas tienen las mismas caras', () => {
  assert.equal(CARAS.solar.length, CARAS.lunar.length, 'mitad y mitad también en las caras');
  const usadas = new Set();
  for (const l of lineasDelCapitulo()) {
    if (l.quien === 'silencio') {
      for (const [q, c] of Object.entries(l.caras ?? {})) { assert.ok(CARAS[q]?.includes(c), `silencio: ${q} no tiene la cara «${c}»`); usadas.add(q + '-' + c); }
      continue;
    }
    if (!CARAS[l.quien]) { assert.equal(l.cara, undefined, `${l.quien} no tiene bustos: «${l.texto}»`); continue; }
    if (l.cara !== undefined) assert.ok(CARAS[l.quien].includes(l.cara), `${l.quien} no tiene la cara «${l.cara}»: «${l.texto}»`);
    usadas.add(l.quien + '-' + (l.cara ?? caraBase(l.quien)));
  }
  // Ningún dibujo se pide para nada: cada busto que se pide sale al menos una vez.
  for (const b of bustosPedidos()) assert.ok(usadas.has(b), `el busto ${b} no sale en ninguna línea`);
  // Están todos dibujados, y los que están existen de verdad.
  assert.deepEqual([...BUSTOS].sort(), bustosPedidos().sort(), 'faltan bustos por dibujar o conectar');
  for (const b of BUSTOS) {
    assert.ok(bustosPedidos().includes(b), `busto que no se pide: ${b}`);
    assert.ok(fs.existsSync(new URL(`../aventura/img/busto-${b}.webp`, import.meta.url)), `falta el archivo de ${b}`);
  }
  // Mientras falte un busto, sale la figura que ya hay (y existe).
  for (const b of bustosPedidos()) {
    const [q, c] = b.split('-');
    const d = bustoDe(q, c);
    assert.ok(d, b);
    assert.ok(fs.existsSync(new URL('../aventura/' + d.src, import.meta.url)), `no existe ${d.src} para ${b}`);
  }
  assert.equal(bustoDe('cartel'), null);
  assert.equal(bustoDe('solar', 'no-existe').cara, 'seria');
});

test('bustos: las dos ranas comparten lado frente a quien no es rana, y cada una mira hacia el centro', () => {
  const vacio = { izq: null, der: null, habla: null };
  const escena = quienes => quienes.reduce(colocar, vacio);
  // Solar y Lunar solas: Solar a la izquierda, Lunar a la derecha, empiece quien empiece.
  assert.deepEqual(escena(['lunar', 'solar']), { izq: 'solar', der: 'lunar', habla: 'izq' });
  assert.deepEqual(escena(['solar', 'lunar', 'solar']), { izq: 'solar', der: 'lunar', habla: 'izq' });
  // Con la Abuela Carpa: ella enfrente; las ranas se turnan en su lado.
  assert.deepEqual(escena(['carpa', 'lunar', 'carpa', 'solar']), { izq: 'solar', der: 'carpa', habla: 'izq' });
  assert.deepEqual(escena(['carpa', 'lunar', 'solar', 'lunar']), { izq: 'lunar', der: 'carpa', habla: 'izq' });
  // La Avispa entra, contesta Solar y después Lunar: la Avispa no se mueve.
  assert.deepEqual(escena(['avispa', 'solar', 'avispa', 'lunar']), { izq: 'lunar', der: 'avispa', habla: 'izq' });
  // Las ranas hablan y luego la Carpa desde el canal: ocupa su lado.
  assert.deepEqual(escena(['lunar', 'solar', 'carpa']), { izq: 'solar', der: 'carpa', habla: 'der' });
  // Mirar hacia el centro: a la izquierda, mirando a la derecha; a la derecha, al revés.
  assert.equal(voltear('izq', 'der'), false); assert.equal(voltear('izq', 'izq'), true);
  assert.equal(voltear('der', 'izq'), false); assert.equal(voltear('der', 'der'), true);
});
