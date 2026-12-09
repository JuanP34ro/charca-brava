// Las poses pintadas de las ranas, al compás del golpe de verdad (aventura/). Sin navegador.
// Lo que se comprueba aquí es lo que explica docs/aventura/SINCRONIA-POSES.md: el dibujo «tajo» sale justo en
// los fotogramas en que la espada puede dar, y cada tajo del combo empieza en la pose en que acabó el anterior.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Aventura, RANAS } from '../aventura/nucleo.mjs';
import { NIVELES } from '../aventura/niveles.mjs';
import { Pintor, PINTADOS } from '../aventura/pintor.mjs';

const DT = 1 / 60;
const fase = r => Pintor.prototype.faseTajo.call(null, r);

function semilla(n = 7) {
  return () => { n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

test('cada rana tiene sus tres tiempos del tajo, la carga y el paso en las tres vistas', () => {
  for (const id of ['solar', 'lunar']) {
    for (const cara of ['lado', 'frente', 'espalda']) {
      for (const pose of ['prepara', 'tajo', 'remata', 'carga', 'paso']) assert.ok(PINTADOS[`${id}-${pose}-${cara}`], `falta ${id}-${pose}-${cara}`);
    }
    assert.ok(PINTADOS[`${id}-remolino`], `falta ${id}-remolino`);
  }
  assert.ok(PINTADOS['solar-voltereta'], 'falta la bola de la voltereta');
  for (const k of ['pez', 'pez-escupe', 'saltamontes', 'saltamontes-agacha', 'saltamontes-vuela', 'caracol', 'caracol-concha', 'caracol-volteado']) {
    assert.ok(PINTADOS[k], `falta ${k}`);
  }
});

test('faseTajo: «tajo» exactamente mientras la espada puede dar, para las dos ranas, las tres vistas y los dos sentidos', () => {
  const vistas = [['lado', [1, 0]], ['lado', [-1, 0]], ['frente', [0, 1]], ['espalda', [0, -1]]];
  for (const id of ['solar', 'lunar']) {
    const def = RANAS[id].espada;
    for (const [cara, dir] of vistas) {
      for (const lado of [0, 1]) {
        for (let t = 0; t < def.dur; t += .001) {
          const f = fase({ id, cara, dir, flip: false, espada: { t, lado } });
          const da = t >= def.desde && t <= def.hasta;
          assert.equal(f.pose === 'tajo', da, `${id} ${cara} [${dir}] lado ${lado} t=${t.toFixed(3)}: ${f.pose}`);
          if (!da) assert.ok(['prepara', 'remata'].includes(f.pose));
        }
      }
    }
  }
});

test('faseTajo: un tajo va prepara → tajo → remata y el siguiente del combo, al revés', () => {
  for (const id of ['solar', 'lunar']) {
    const def = RANAS[id].espada;
    for (const [cara, dir] of [['lado', [1, 0]], ['lado', [-1, 0]], ['frente', [0, 1]], ['espalda', [0, -1]]]) {
      const tiempos = [0, (def.desde + def.hasta) / 2, def.dur - .001];
      const ida = tiempos.map(t => fase({ id, cara, dir, flip: false, espada: { t, lado: 1 } }).pose);
      const vuelta = tiempos.map(t => fase({ id, cara, dir, flip: false, espada: { t, lado: 0 } }).pose);
      assert.equal(ida[1], 'tajo'); assert.equal(vuelta[1], 'tajo');
      assert.deepEqual(vuelta, [...ida].reverse(), `${id} ${cara} [${dir}]`);
      assert.notEqual(ida[0], ida[2], 'empieza y acaba en poses distintas');
    }
  }
});

/** Juega un combo de tres tajos con el motor de verdad contra un escarabajo tumbado que no se mueve. */
function combo(id, dir) {
  const av = new Aventura({ niveles: NIVELES, aleatorio: semilla() });
  av.enemigos = av.enemigos.filter(e => e.tipo === 'jefe');
  av.eventos();
  if (av.activa !== id) { av.cambiar(); av.eventos(); }
  const r = av.ranas[id];
  Object.assign(r, { x: 13.5, y: 30.5, vx: 0, vy: 0, espera: false });
  const otra = av.ranas[id === 'solar' ? 'lunar' : 'solar'];
  Object.assign(otra, { x: 6.5, y: 33.5 });
  // Girar sin moverse apenas.
  av.actualizar(DT, { mx: dir[0] * .3, my: dir[1] * .3 });
  for (let i = 0; i < 6; i++) av.actualizar(DT, {});
  Object.assign(r, { x: 13.5, y: 30.5 });
  av.eventos();
  const ex = r.x + dir[0] * .8, ey = r.y + dir[1] * .8;
  const e = av.nuevoEnemigo({ id: 95000, tipo: 'escarabajo', x: ex, y: ey, tx: Math.floor(ex), ty: Math.floor(ey) });
  const fotos = [];
  let tajos = 0, ultimoLado = null;
  for (let i = 0; i < 160 && tajos <= 3; i++) {
    Object.assign(e, { x: ex, y: ey, kx: 0, ky: 0, estado: 'aturdido', t: -9, hp: 999, muerto: false });
    av.actualizar(DT, { espada: tajos < 3 });
    const ev = av.eventos();
    if (!r.espada) { if (tajos >= 1 && !ev.length) break; continue; }
    if (r.espada.lado !== ultimoLado || r.espada.t === 0) { if (r.espada.lado !== ultimoLado) tajos++; ultimoLado = r.espada.lado; }
    fotos.push({ tajo: tajos, t: r.espada.t, lado: r.espada.lado, cara: r.cara, pose: fase(r).pose, da: ev.some(x => x.tipo === 'golpe') });
  }
  return fotos;
}

for (const id of ['solar', 'lunar']) {
  for (const [nombre, dir] of [['derecha', [1, 0]], ['izquierda', [-1, 0]], ['abajo', [0, 1]], ['arriba', [0, -1]]]) {
    test(`combo de ${id} hacia ${nombre}: cada golpe cae en el dibujo «tajo» y los tajos se encadenan sin saltos`, () => {
      const fotos = combo(id, dir), def = RANAS[id].espada;
      const golpes = fotos.filter(f => f.da);
      assert.equal(golpes.length, 3, `tres golpes (${golpes.length})`);
      for (const f of golpes) assert.equal(f.pose, 'tajo', `el golpe de t=${f.t.toFixed(3)} se dibuja como ${f.pose}`);
      for (const f of fotos) assert.equal(f.pose === 'tajo', f.t >= def.desde && f.t <= def.hasta, `t=${f.t.toFixed(3)}: ${f.pose}`);
      // Donde acaba un tajo empieza el siguiente.
      for (let i = 1; i < fotos.length; i++) {
        if (fotos[i].tajo !== fotos[i - 1].tajo) assert.equal(fotos[i].pose, fotos[i - 1].pose, `del tajo ${fotos[i - 1].tajo} al ${fotos[i].tajo}`);
      }
      // Los tres tiempos salen en cada tajo, en orden de ida o de vuelta.
      for (let n = 1; n <= 3; n++) {
        const poses = fotos.filter(f => f.tajo === n).map(f => f.pose).filter((p, i, a) => p !== a[i - 1]);
        assert.ok(['prepara,tajo,remata', 'remata,tajo,prepara'].includes(poses.join()), `tajo ${n}: ${poses.join(' → ')}`);
      }
    });
  }
}

/** Remolino con cuatro escarabajos tumbados alrededor: a qué tiempo y con qué cara dibujada le da a cada uno. */
function remolinoAlrededor(id, dir) {
  const av = new Aventura({ niveles: NIVELES, aleatorio: semilla() });
  av.enemigos = av.enemigos.filter(e => e.tipo === 'jefe');
  av.eventos();
  if (av.activa !== id) { av.cambiar(); av.eventos(); }
  const r = av.ranas[id];
  Object.assign(r, { x: 13.5, y: 30.5, vx: 0, vy: 0, espera: false, dir });
  Object.assign(av.ranas[id === 'solar' ? 'lunar' : 'solar'], { x: 6.5, y: 33.5 });
  const sitios = { derecha: [1, 0], abajo: [0, 1], izquierda: [-1, 0], arriba: [0, -1] };
  const quietos = Object.entries(sitios).map(([nombre, [dx, dy]], i) => ({ nombre, x: r.x + dx, y: r.y + dy, e: av.nuevoEnemigo({ id: 96000 + i, tipo: 'escarabajo', x: r.x + dx, y: r.y + dy, tx: 0, ty: 0 }) }));
  av.girar(r); av.eventos();
  const pintor = Object.create(Pintor.prototype), golpes = [];
  for (let i = 0; i < 60 && r.remolino; i++) {
    for (const q of quietos) Object.assign(q.e, { x: q.x, y: q.y, kx: 0, ky: 0, estado: 'aturdido', t: -9, hp: 999, muerto: false });
    const antes = new Set(r.remolino.golpeados);
    av.actualizar(DT, {});
    av.eventos();
    if (!r.remolino) break;
    for (const q of quietos) if (r.remolino.golpeados.has(q.e.id) && !antes.has(q.e.id)) golpes.push({ nombre: q.nombre, t: r.remolino.t, cara: pintor.caraRemolino(r) });
  }
  return golpes;
}

for (const id of ['solar', 'lunar']) {
  test(`remolino de ${id}: da a cada uno cuando la hoja pasa por él, en el sentido en que gira`, () => {
    const vuelta = ['derecha', 'abajo', 'izquierda', 'arriba'], cara = { derecha: 'lado-d', abajo: 'frente', izquierda: 'lado-i', arriba: 'espalda' };
    for (const [inicio, dir] of [['derecha', [1, 0]], ['abajo', [0, 1]], ['izquierda', [-1, 0]], ['arriba', [0, -1]]]) {
      const golpes = remolinoAlrededor(id, dir);
      assert.equal(golpes.length, 4, `mirando a la ${inicio}: da a los cuatro`);
      const k = vuelta.indexOf(inicio), orden = [...vuelta.slice(k), ...vuelta.slice(0, k)];
      const cuando = Object.fromEntries(golpes.map(g => [g.nombre, g.t]));
      for (let i = 1; i < 4; i++) assert.ok(cuando[orden[i]] >= cuando[orden[i - 1]], `mirando a la ${inicio}: ${orden[i - 1]} antes que ${orden[i]}`);
      assert.ok(cuando[orden[3]] > cuando[orden[0]] + .05, 'lo de detrás llega más tarde');
      // Pasado el primer fotograma en que puede dar, la rana dibujada mira hacia lo que golpea.
      for (const g of golpes) if (g.t > .04) assert.equal(g.cara, cara[g.nombre], `${g.nombre} a t=${g.t.toFixed(3)}`);
    }
  });
}
