// Charca Brava · Aventura — controles: joystick táctil flotante, botones, teclado y mando de consola.
// `leer()` devuelve el mando de este fotograma: { mx, my, espada, habilidad, cambiar, escudo, cargar }.
// Las pulsaciones (espada, habilidad, cambiar) valen un solo fotograma; `escudo` es mantener HABILIDAD
// y `cargar` es mantener ESPADA (para el remolino).

const TECLAS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0]
};
const BOTON = { KeyJ: 'espada', Space: 'espada', Enter: 'espada', KeyK: 'habilidad', ShiftLeft: 'habilidad', ShiftRight: 'habilidad', KeyL: 'cambiar', Tab: 'cambiar', KeyQ: 'cambiar' };
// Mando con la disposición estándar: A (abajo) espada, B (derecha) habilidad, X / Y cambiar, Start pausa.
const PAD = [[0, 'espada'], [1, 'habilidad'], [2, 'cambiar'], [3, 'cambiar'], [9, 'pausa']];
const ZONA_MUERTA = .22;

export class Controles {
  constructor({ zona, palanca, botones, alPulsar = () => {}, alConectarMando = () => {} }) {
    this.zona = zona; this.palanca = palanca; this.botones = botones; this.alPulsar = alPulsar;
    this.pad = { antes: {}, vec: [0, 0], espada: false, habilidad: false };
    addEventListener('gamepadconnected', e => alConectarMando(e.gamepad?.id ?? ''));
    this.toque = null;
    this.vec = [0, 0];
    this.teclas = new Set();
    this.pulsado = { espada: false, habilidad: false, cambiar: false };
    this.mantenido = { espada: false, habilidad: false };
    this.activo = true;
    this.radio = 46;
    /** Qué controles se han usado (para el registro de pruebas). */
    this.uso = new Set();
    this.instalar();
  }

  instalar() {
    const z = this.zona;
    z.addEventListener('pointerdown', e => {
      if (!this.activo || this.toque) return;
      e.preventDefault();
      this.uso.add(e.pointerType === 'mouse' ? 'ratón' : 'táctil');
      z.setPointerCapture?.(e.pointerId);
      // k: lo que mide la zona en pantalla frente a su tamaño propio (1, salvo con la página ampliada: juego.mjs encoge
      // el juego y aquí se pasa todo a medidas de la zona, para que la palanca se sienta igual).
      const r = z.getBoundingClientRect(), k = z.offsetWidth ? r.width / z.offsetWidth : 1;
      this.toque = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: (e.clientX - r.left) / k, cy: (e.clientY - r.top) / k, k };
      this.radio = Math.max(38, Math.min(58, (z.offsetWidth || r.width) * .16));
      this.mostrarPalanca(true);
      this.mover(e.clientX, e.clientY);
    });
    z.addEventListener('pointermove', e => { if (this.toque && e.pointerId === this.toque.id) { e.preventDefault(); this.mover(e.clientX, e.clientY); } });
    const fin = e => { if (this.toque && e.pointerId === this.toque.id) { this.toque = null; this.vec = [0, 0]; this.mostrarPalanca(false); } };
    z.addEventListener('pointerup', fin); z.addEventListener('pointercancel', fin); z.addEventListener('lostpointercapture', fin);

    for (const [nombre, el] of Object.entries(this.botones)) {
      el.addEventListener('pointerdown', e => {
        e.preventDefault();
        el.setPointerCapture?.(e.pointerId);
        el.classList.add('pulsado');
        this.uso.add(e.pointerType === 'mouse' ? 'ratón' : 'táctil');
        this.pulsado[nombre] = true;
        if (nombre in this.mantenido) this.mantenido[nombre] = true;
        this.alPulsar(nombre);
      });
      const suelta = () => { el.classList.remove('pulsado'); if (nombre in this.mantenido) this.mantenido[nombre] = false; };
      el.addEventListener('pointerup', suelta); el.addEventListener('pointercancel', suelta); el.addEventListener('lostpointercapture', suelta);
      el.addEventListener('contextmenu', e => e.preventDefault());
    }

    addEventListener('keydown', e => {
      if (e.repeat) return;
      if (TECLAS[e.code] || BOTON[e.code]) this.uso.add('teclado');
      if (TECLAS[e.code]) { this.teclas.add(e.code); e.preventDefault(); }
      const b = BOTON[e.code];
      if (b) { e.preventDefault(); this.pulsado[b] = true; if (b in this.mantenido) this.mantenido[b] = true; this.alPulsar(b); }
    });
    addEventListener('keyup', e => {
      this.teclas.delete(e.code);
      const b = BOTON[e.code];
      if (b && b in this.mantenido) this.mantenido[b] = false;
    });
    addEventListener('blur', () => { this.teclas.clear(); this.toque = null; this.vec = [0, 0]; this.mostrarPalanca(false); this.mantenido.espada = this.mantenido.habilidad = false; });
  }

  mover(x, y) {
    const t = this.toque, e = t.k ?? 1;
    let dx = (x - t.x) / e, dy = (y - t.y) / e;
    const d = Math.hypot(dx, dy), R = this.radio;
    // La base sigue al dedo si se aleja mucho (joystick flotante).
    if (d > R * 1.35) { const k = (d - R * 1.35) / d; t.x += dx * k * e; t.y += dy * k * e; t.cx += dx * k; t.cy += dy * k; dx = (x - t.x) / e; dy = (y - t.y) / e; }
    const dd = Math.hypot(dx, dy);
    const m = Math.min(1, dd / R);
    // Zona muerta pequeña y respuesta un poco curva: más control a poca inclinación.
    const efectivo = m < .14 ? 0 : Math.pow((m - .14) / .86, .85);
    this.vec = dd > 0 ? [dx / dd * efectivo, dy / dd * efectivo] : [0, 0];
    this.dibujarPalanca(dx, dy, R);
  }

  mostrarPalanca(si) { this.palanca.classList.toggle('visible', si); }

  dibujarPalanca(dx, dy, R) {
    const t = this.toque, p = this.palanca;
    const d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
    p.style.setProperty('--x', t.cx + 'px'); p.style.setProperty('--y', t.cy + 'px');
    p.style.setProperty('--px', dx * k + 'px'); p.style.setProperty('--py', dy * k + 'px');
    p.style.setProperty('--r', R + 'px');
  }

  soltarTodo() {
    this.toque = null; this.vec = [0, 0]; this.mostrarPalanca(false);
    for (const k in this.pulsado) this.pulsado[k] = false;
    this.mantenido.espada = this.mantenido.habilidad = false;
    for (const el of Object.values(this.botones)) el.classList.remove('pulsado');
  }

  /** Lee el mando de consola (si hay): pulsaciones nuevas, botones mantenidos y la palanca o la cruceta. */
  leerMando() {
    const p = this.pad;
    let pad = null;
    for (const g of globalThis.navigator?.getGamepads?.() ?? []) if (g && g.connected) { pad = g; break; }
    if (!pad) { p.vec = [0, 0]; p.espada = p.habilidad = false; p.antes = {}; return; }
    if (pad.buttons.some(b => b?.pressed) || pad.axes.some(a => Math.abs(a) > .5)) this.uso.add('mando');
    const ahora = {};
    for (const [i, nombre] of PAD) ahora[nombre] = ahora[nombre] || Boolean(pad.buttons[i]?.pressed);
    for (const nombre of ['espada', 'habilidad', 'cambiar', 'pausa']) {
      if (!ahora[nombre] || p.antes[nombre]) continue;
      if (nombre !== 'pausa') this.pulsado[nombre] = true;
      this.alPulsar(nombre);
    }
    p.antes = ahora; p.espada = ahora.espada; p.habilidad = ahora.habilidad;
    let ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0;
    const b = i => Boolean(pad.buttons[i]?.pressed);
    if (b(14) || b(15) || b(12) || b(13)) { ax = b(15) - b(14); ay = b(13) - b(12); }
    const m = Math.hypot(ax, ay);
    p.vec = m < ZONA_MUERTA ? [0, 0] : [ax / m * Math.min(1, (m - ZONA_MUERTA) / (1 - ZONA_MUERTA)), ay / m * Math.min(1, (m - ZONA_MUERTA) / (1 - ZONA_MUERTA))];
  }

  leer() {
    if (this.activo) this.leerMando();
    let [mx, my] = this.vec;
    if (!mx && !my) [mx, my] = this.pad.vec;
    if (this.teclas.size) {
      // Si se pisan dos direcciones opuestas, manda la última pulsada (el conjunto guarda el orden).
      let kx = 0, ky = 0;
      for (const k of this.teclas) { const [x, y] = TECLAS[k]; if (x) kx = x; if (y) ky = y; }
      const d = Math.hypot(kx, ky);
      if (d) { mx = kx / d; my = ky / d; }
    }
    const m = {
      mx, my, espada: this.pulsado.espada, habilidad: this.pulsado.habilidad, cambiar: this.pulsado.cambiar,
      escudo: this.mantenido.habilidad || this.pad.habilidad, cargar: this.mantenido.espada || this.pad.espada
    };
    this.pulsado.espada = this.pulsado.habilidad = this.pulsado.cambiar = false;
    return m;
  }
}
