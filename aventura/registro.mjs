// Charca Brava · Aventura — registro de pruebas.
// Se guarda SOLO en este dispositivo (localStorage) y nunca se envía a ningún sitio: quien prueba lo copia o lo
// comparte a mano desde el menú de pausa, si quiere. No guarda nombres, cuentas ni nada del dispositivo salvo el
// tamaño de la pantalla y qué controles se usaron.
// Apunta lo que sirve para mejorar el juego: dónde se cae, dónde le hacen daño, cuánto tarda en cada sitio,
// dónde se queda quieto sin avanzar, qué piezas se encajaron y cuántas pulsaciones no llegaron a hacerse.

export const CLAVE_REGISTRO = 'charca-aventura-pro:registro';
const MAX_SESIONES = 6, MAX_EVENTOS = 400;
/** Banderas que no dicen nada del avance (consejos leídos, el prólogo visto, frases dichas…). */
const SIN_INTERES = /^(consejo:|visto:|frase:|fuera:|cayo$)/;

export function registroVacio() { return { v: 1, sesiones: [] }; }

export class Registro {
  constructor({ almacen = globalThis.localStorage ?? null, hoy = () => new Date().toISOString().slice(0, 10) } = {}) {
    this.almacen = almacen;
    this.hoy = hoy;
    this.datos = this.leer();
    this.sesion = null;
    this.sucio = false;
  }

  leer() {
    try {
      const d = JSON.parse(this.almacen?.getItem(CLAVE_REGISTRO) ?? 'null');
      if (d && d.v === 1 && Array.isArray(d.sesiones)) return d;
    } catch { /* roto o sin permiso: se empieza de cero */ }
    return registroVacio();
  }

  guardar() {
    if (!this.sucio) return;
    this.sucio = false;
    try { this.almacen?.setItem(CLAVE_REGISTRO, JSON.stringify(this.datos)); } catch { /* modo privado o lleno */ }
  }

  /** Una sesión nueva cada vez que se empieza o se continúa una partida. */
  empezar({ version = '?', pantalla = '?', partida = 'nueva' } = {}) {
    this.sesion = { dia: this.hoy(), version, pantalla, partida, jugado: 0, tiempo: {}, cuentas: {}, controles: [], eventos: [] };
    this.datos.sesiones.push(this.sesion);
    while (this.datos.sesiones.length > MAX_SESIONES) this.datos.sesiones.shift();
    this.sucio = true;
  }

  /** Tiempo jugado (sin pausas ni diálogos) en `sitio` («nivel/entrada»). */
  pasar(dt, sitio) {
    const s = this.sesion;
    if (!s || !(dt > 0)) return;
    s.jugado += dt;
    s.tiempo[sitio] = (s.tiempo[sitio] ?? 0) + dt;
    this.sucio = true;
  }

  contar(clave, n = 1) {
    const s = this.sesion;
    if (!s) return;
    s.cuentas[clave] = (s.cuentas[clave] ?? 0) + n;
    this.sucio = true;
  }

  /** Un suceso con su momento (segundos jugados) y, si lo tiene, su sitio y casilla. */
  apuntar(tipo, datos = {}) {
    const s = this.sesion;
    if (!s) return;
    this.contar(tipo);
    if (s.eventos.length >= MAX_EVENTOS) return;
    const e = { t: Math.round(s.jugado), tipo };
    for (const [k, v] of Object.entries(datos)) if (v !== undefined && v !== null) e[k] = typeof v === 'number' ? Math.round(v * 10) / 10 : v;
    s.eventos.push(e);
    this.sucio = true;
  }

  /** Banderas nuevas = avance (puzle resuelto, cofre, zona…). */
  hito(bandera, sitio) { if (!SIN_INTERES.test(bandera)) this.apuntar('hito', { que: bandera, sitio }); }

  usar(controles) {
    const s = this.sesion;
    if (!s) return;
    for (const c of controles) if (!s.controles.includes(c)) { s.controles.push(c); this.sucio = true; }
  }

  borrar() {
    this.datos = registroVacio();
    this.sesion = null;
    this.sucio = false;
    try { this.almacen?.removeItem(CLAVE_REGISTRO); } catch { /* nada */ }
  }

  texto() { return resumir(this.datos); }
}

const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const donde = e => [e.sitio, e.x !== undefined ? `(${Math.floor(e.x)},${Math.floor(e.y)})` : ''].filter(Boolean).join(' ');

/** Resumen legible (para leerlo en el móvil o pegarlo en un mensaje) seguido de los datos en bruto. */
export function resumir(datos) {
  const l = ['Registro de prueba · Charca Brava · Aventura', 'Guardado solo en este dispositivo; nada se ha enviado.', ''];
  if (!datos.sesiones.length) l.push('Aún no hay nada apuntado.');
  datos.sesiones.forEach((s, i) => {
    const c = s.cuentas;
    l.push(`Sesión ${i + 1} · ${s.dia} · ${s.partida === 'nueva' ? 'partida nueva' : 'continuando'} · versión ${s.version} · pantalla ${s.pantalla}` + (s.controles.length ? ` · ${s.controles.join(', ')}` : ''));
    l.push(`  Jugado: ${mmss(s.jugado)}`);
    const sitios = Object.entries(s.tiempo).sort((a, b) => b[1] - a[1]);
    if (sitios.length) l.push('  Tiempo por sitio: ' + sitios.map(([k, v]) => `${k} ${mmss(v)}`).join(' · '));
    const de = tipo => s.eventos.filter(e => e.tipo === tipo);
    if (c.derrota) l.push(`  Caídas: ${c.derrota} — ` + de('derrota').map(e => `${mmss(e.t)} ${donde(e)}${e.causa ? ' por ' + e.causa : ''}`).join('; '));
    if (c.herida) {
      const por = {};
      for (const e of de('herida')) { const k = `${e.sitio}${e.causa ? ' (' + e.causa + ')' : ''}`; por[k] = (por[k] ?? 0) + 1; }
      l.push(`  Heridas: ${c.herida} — ` + Object.entries(por).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ×${n}`).join(', '));
    }
    if (c.quieto) l.push(`  Quieto sin avanzar (25 s o más): ${c.quieto} — ` + de('quieto').map(e => `${mmss(e.t)} ${donde(e)}`).join('; '));
    if (c.atasco) l.push(`  Piezas encajadas que volvieron solas: ${c.atasco} — ` + de('atasco').map(e => `${e.cosa} ${donde(e)}`).join('; '));
    if (c.volver) l.push(`  Usó «Volver a la última entrada»: ${c.volver}`);
    const perdidas = ['espada', 'habilidad', 'cambiar'].filter(b => c['perdida-' + b]).map(b => `${b} ${c['perdida-' + b]}`);
    if (perdidas.length) l.push(`  Pulsaciones que no llegaron a hacerse: ${perdidas.join(', ')}`);
    const hitos = de('hito');
    if (hitos.length) l.push('  Avance: ' + hitos.map(e => `${mmss(e.t)} ${e.que}`).join(' · '));
    l.push('');
  });
  l.push('--- datos ---', JSON.stringify(datos));
  return l.join('\n');
}
