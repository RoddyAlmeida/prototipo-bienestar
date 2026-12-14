/* Prototipo de bienestar emocional · lógica de la aplicación (v0.4)
   Sin dependencias. Los datos se guardan solo en este dispositivo (localStorage) y solo con consentimiento. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- Almacenamiento ---------- */
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* nada */ } }
  };
  var prefs = LS.get('pb_prefs', { tema: 'auto', tam: 'normal', mov: false, hora: '20:00', recOn: false, onboarded: false, consent: null, enfoque: '' });
  var memoria = { animos: [], practicas: [] };   // si no hay consentimiento, solo en memoria
  var datos = prefs.consent === 'si' ? LS.get('pb_datos', { animos: [], practicas: [] }) : memoria;

  function guardarPrefs() { LS.set('pb_prefs', prefs.consent === 'si' ? prefs : Object.assign({}, prefs, { enfoque: '' })); }
  function guardarDatos() { if (prefs.consent === 'si') LS.set('pb_datos', datos); }

  /* ---------- Utilidades ---------- */
  var ETQ = { 1: 'Muy mal', 2: 'Mal', 3: 'Regular', 4: 'Bien', 5: 'Muy bien' };
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var DIAS3 = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function claveDia(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function coma(n) { return n.toFixed(1).replace('.', ','); }
  function anunciar(texto) {
    var r = $('#estado'); r.textContent = '';
    window.setTimeout(function () { r.textContent = texto; }, 60);
  }
  var tmToast;
  function aviso(texto) {
    anunciar(texto);
    var t = $('#toast'); t.textContent = texto; t.style.opacity = '1';
    window.clearTimeout(tmToast); tmToast = window.setTimeout(function () { t.style.opacity = '0'; }, 2600);
  }
  function el(tag, txt, cls) { var e = document.createElement(tag); if (txt) e.textContent = txt; if (cls) e.className = cls; return e; }
  function vibrar() { if (navigator.vibrate && !prefs.mov) { try { navigator.vibrate(40); } catch (e) { /* nada */ } } }

  /* ---------- Apariencia (RD-03, RD-11, RD-24) ---------- */
  function aplicarApariencia() {
    var h = document.documentElement;
    h.setAttribute('data-theme', prefs.tema);
    h.setAttribute('data-size', prefs.tam);
    if (prefs.mov) h.setAttribute('data-motion', 'reducir'); else h.removeAttribute('data-motion');
    var m = document.querySelector('meta[name="theme-color"]');
    var oscuro = prefs.tema === 'dark' || (prefs.tema === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    h.classList.toggle('dark', oscuro); h.classList.toggle('light', !oscuro);
    if (m) m.setAttribute('content', oscuro ? '#1a1c1d' : '#0B5C55');
    var sw = $('#sw-oscuro'); if (sw) sw.setAttribute('aria-checked', oscuro ? 'true' : 'false');
  }

  /* ---------- Introducción (RD-14, RD-15, RD-20) ---------- */
  function marcarMain() {
    $$('main').forEach(function (m) { m.removeAttribute('id'); });
    var m = $('.vista:not([hidden]) main') || $('.ob:not([hidden]) main'); if (m) m.id = 'contenido';
  }
  function mostrarOb(n) {
    $$('.ob').forEach(function (s) { s.hidden = s.id !== 'ob-' + n; });
    var t = $('#ob-' + n + '-t'); document.title = t.textContent + ' · Prototipo de bienestar';
    marcarMain(); t.focus();
  }
  function terminarOb() {
    prefs.onboarded = true; guardarPrefs();
    $('#onboarding').hidden = true; $('#app').hidden = false;
    location.hash = '#/inicio'; ruta();
  }
  function iniciarOb() {
    $('#app').hidden = true; $('#onboarding').hidden = false; mostrarOb(1);
    $('[data-ob-next]').addEventListener('click', function () { mostrarOb(2); });
    $$('[data-consent]').forEach(function (b) {
      b.addEventListener('click', function () {
        prefs.consent = b.getAttribute('data-consent');
        if (prefs.consent === 'si') { datos = LS.get('pb_datos', { animos: [], practicas: [] }); } else { datos = memoria; }
        guardarPrefs(); mostrarOb(3);
      });
    });
    $('[data-ob-fin]').addEventListener('click', function () {
      var s = $('input[name="enfoque"]:checked'); prefs.enfoque = s ? s.value : ''; terminarOb();
    });
    $('[data-ob-omitir]').addEventListener('click', function () { prefs.enfoque = ''; terminarOb(); });
  }

  /* ---------- Rutas ---------- */
  var VISTAS = {
    'inicio': { id: 'v-inicio', titulo: 'Inicio', nav: 'inicio', al: vistaInicio },
    'practica': { id: 'v-practica', titulo: 'Práctica guiada', nav: 'inicio' },
    'practica/respiracion': { id: 'v-resp', titulo: 'Respiración guiada', nav: 'inicio', al: function () { vistaResp('respiracion'); } },
    'practica/cuadrada': { id: 'v-resp', titulo: 'Respiración cuadrada', nav: 'inicio', al: function () { vistaResp('cuadrada'); } },
    'practica/anclaje': { id: 'v-ancla', titulo: 'Anclaje 5-4-3-2-1', nav: 'inicio', al: vistaAncla },
    'animo': { id: 'v-animo', titulo: 'Registrar mi ánimo', nav: 'animo', al: vistaAnimo },
    'progreso': { id: 'v-progreso', titulo: 'Progreso', nav: 'progreso', al: vistaProgreso },
    'recordatorios': { id: 'v-recordatorios', titulo: 'Recordatorios', nav: 'recordatorios', al: vistaRecordatorios },
    'ajustes': { id: 'v-ajustes', titulo: 'Ajustes', nav: '', al: vistaAjustes }
  };
  var NAV_ON = 'bg-primary-fixed text-on-primary-fixed', NAV_OFF = 'text-on-surface-variant';
  function ruta() {
    if (!prefs.onboarded) return;
    var partes = (location.hash || '#/inicio').replace('#/', '').split('?');
    var k = partes[0], auto = partes[1] === 'inicio';
    var v = VISTAS[k] || VISTAS.inicio;
    detenerPractica(true);
    $$('.vista').forEach(function (s) { s.hidden = s.id !== v.id; });
    $$('#barra a[data-nav]').forEach(function (a) {
      var on = a.getAttribute('data-nav') === v.nav, ic = a.querySelector('.material-symbols-outlined');
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      NAV_ON.split(' ').forEach(function (c) { a.classList.toggle(c, on); });
      NAV_OFF.split(' ').forEach(function (c) { a.classList.toggle(c, !on); });
      if (ic) ic.classList.toggle('fill', on);
    });
    document.title = v.titulo + ' · Prototipo de bienestar';
    if (v.al) v.al();
    marcarMain();
    var h = $('#' + v.id + ' h1'); if (h) { h.focus(); window.scrollTo(0, 0); }
    if (auto && v.id === 'v-resp') {       // «Comenzar» desde la lista de prácticas: la práctica arranca al llegar
      iniciarPractica(true);
      if (history.replaceState) history.replaceState(null, '', '#/' + k);
    }
  }

  /* ---------- Inicio ---------- */
  function vistaInicio() {
    var h = new Date().getHours();
    $('#kicker').textContent = (h < 12 ? 'Buenos días' : (h < 19 ? 'Buenas tardes' : 'Buenas noches')) + ', espacio de calma';
    var ef = $('#enfoque-l'); ef.hidden = !prefs.enfoque; ef.textContent = prefs.enfoque ? 'Tu enfoque: ' + prefs.enfoque.toLowerCase() + '.' : '';
    var hoy = claveDia(Date.now());
    var a = datos.animos.some(function (x) { return claveDia(x.t) === hoy; });
    var p = datos.practicas.some(function (x) { return claveDia(x.t) === hoy; });
    $('#hoy-animo').textContent = 'Ánimo de hoy: ' + (a ? '✓ registrado' : 'pendiente');
    $('#hoy-practica').textContent = 'Práctica de hoy: ' + (p ? '✓ hecha' : 'pendiente');
    var c = $('#hero-cta'), ct = $('#hero-cta-t');
    if (!a) { ct.textContent = 'Registrar mi ánimo'; c.setAttribute('href', '#/animo'); }
    else if (!p) { ct.textContent = 'Hacer una práctica'; c.setAttribute('href', '#/practica'); }
    else { ct.textContent = 'Ver mi progreso'; c.setAttribute('href', '#/progreso'); }
  }

  /* ---------- Prácticas con temporizador (T1) ---------- */
  var PR = {
    respiracion: {
      titulo: 'Respiración guiada', seg: 60, cuadrada: false,
      intro: 'Dura un minuto. Sigue el texto: inhala, sostén y exhala. Puedes pausar o detener cuando quieras.',
      fases: [['Inhala', 4], ['Sostén el aire', 2], ['Exhala', 6]],
      texto: ['Siéntate con la espalda cómoda y apoya los pies en el suelo.', 'Inhala por la nariz contando hasta cuatro.', 'Sostén el aire contando hasta dos.', 'Exhala despacio por la boca contando hasta seis.', 'Repite el ciclo durante un minuto. Si te mareas, respira con normalidad.']
    },
    cuadrada: {
      titulo: 'Respiración cuadrada', seg: 120, cuadrada: true,
      intro: 'Dura dos minutos. Cada tiempo dura lo mismo: cuatro cuentas. Puedes pausar o detener cuando quieras.',
      fases: [['Inhala', 4], ['Sostén el aire', 4], ['Exhala', 4], ['Sostén sin aire', 4]],
      texto: ['Siéntate con la espalda cómoda y apoya los pies en el suelo.', 'Inhala por la nariz contando hasta cuatro.', 'Sostén el aire contando hasta cuatro.', 'Exhala despacio contando hasta cuatro.', 'Sostén sin aire contando hasta cuatro.', 'Repite el ciclo durante dos minutos. Si te mareas, respira con normalidad.']
    }
  };
  var P = { id: 'respiracion', corre: false, pausa: false, resta: 60, tm: null, faseAnt: '' };
  function fmt(s) { return Math.floor(s / 60) + ':' + pad(s % 60); }
  function cfg() { return PR[P.id]; }
  function circ(anim, cuadrada, pausa) {
    var c = $('#circulo'); c.classList.toggle('anim', !!anim); c.classList.toggle('cuadrada', !!cuadrada); c.classList.toggle('pausa', !!pausa);
  }
  function itemTexto(n, t) {
    var li = el('li', '', 'flex items-start gap-space-md p-space-sm rounded bg-surface-container-low');
    li.appendChild(el('span', String(n), 'flex-shrink-0 w-7 h-7 rounded-full bg-primary-container text-on-primary font-label-md text-label-md flex items-center justify-center'));
    li.appendChild(el('p', t, 'font-body-md text-body-md text-on-surface'));
    return li;
  }
  function faseActual() {
    var c = cfg(), ciclo = c.fases.reduce(function (a, f) { return a + f[1]; }, 0);
    var t = (c.seg - P.resta) % ciclo, acum = 0;
    for (var i = 0; i < c.fases.length; i++) { acum += c.fases[i][1]; if (t < acum) return c.fases[i][0]; }
    return c.fases[0][0];
  }
  /* Fase en curso: nombre, cuántos segundos faltan para cambiar y cuál sigue. */
  function faseInfo() {
    var c = cfg(), ciclo = c.fases.reduce(function (a, f) { return a + f[1]; }, 0);
    var t = (c.seg - P.resta) % ciclo, acum = 0;
    for (var i = 0; i < c.fases.length; i++) {
      acum += c.fases[i][1];
      if (t < acum) { var s = c.fases[(i + 1) % c.fases.length]; return { n: c.fases[i][0], d: c.fases[i][1], r: acum - t, sig: s[0], sigD: s[1] }; }
    }
    return { n: c.fases[0][0], d: c.fases[0][1], r: c.fases[0][1], sig: c.fases[1][0], sigD: c.fases[1][1] };
  }
  function limpiarCuenta() { $('#cuenta').textContent = ''; $('#puntos').textContent = ''; $('#sig').textContent = ''; }
  function pintarPractica() {
    var c = cfg();
    $('#tiempo').textContent = fmt(P.resta);
    $('#anillo-p').style.strokeDashoffset = String(100 * (1 - P.resta / c.seg));
    if (P.corre) {
      var fi = faseInfo();
      $('#fase').textContent = P.pausa ? 'En pausa' : fi.n;
      $('#cuenta').textContent = String(fi.r);
      var pt = $('#puntos'); pt.textContent = '';
      for (var k = 1; k <= fi.d; k++) {
        pt.appendChild(el('span', '', 'w-4 h-4 rounded-full border-2 border-primary ' + (k <= fi.d - fi.r + 1 ? 'bg-primary' : 'bg-transparent')));
      }
      $('#sig').textContent = 'Después: ' + fi.sig + ' (' + fi.sigD + ' s)';
      if (!P.pausa && fi.n !== P.faseAnt) { vibrar(); anunciar(fi.n + ', ' + fi.d + ' segundos.'); P.faseAnt = fi.n; }
    }
  }
  function vistaResp(id) {
    detenerPractica(true);
    P.id = id; var c = cfg(); P.corre = false; P.pausa = false; P.resta = c.seg; P.faseAnt = '';
    $('#t-resp').textContent = c.titulo; $('#resp-intro').textContent = c.intro;
    var ol = $('#resp-texto'); ol.textContent = '';
    c.texto.forEach(function (t, i) { ol.appendChild(itemTexto(i + 1, t)); });
    $('#fase').textContent = 'Listo'; $('#tiempo').textContent = fmt(c.seg); limpiarCuenta();
    $('#anillo-p').style.strokeDashoffset = '0';
    circ(false);
    $('#p-iniciar').hidden = false; $('#p-pausa').hidden = true; $('#p-detener').hidden = true;
    $('#p-iniciar span:last-child').textContent = 'Comenzar';
  }
  function iniciarPractica(sinFoco) {
    var c = cfg();
    P.corre = true; P.pausa = false; P.resta = c.seg; P.faseAnt = '';
    circ(true, c.cuadrada, false);
    $('#p-iniciar').hidden = true; $('#p-pausa').hidden = false; $('#p-detener').hidden = false;
    $('#p-pausa span:last-child').textContent = 'Pausar'; $('#p-pausa .material-symbols-outlined').textContent = 'pause';
    anunciar('Práctica iniciada. Dura ' + (c.seg === 60 ? 'un minuto' : (c.seg / 60) + ' minutos') + '.');
    pintarPractica();
    window.clearInterval(P.tm);
    P.tm = window.setInterval(function () {
      if (P.pausa) return;
      P.resta -= 1; pintarPractica();
      if (P.resta <= 0) terminarPractica();
    }, 1000);
    if (sinFoco !== true) $('#p-pausa').focus();
  }
  function alternarPausa() {
    P.pausa = !P.pausa;
    $('#circulo').classList.toggle('pausa', P.pausa);
    $('#p-pausa span:last-child').textContent = P.pausa ? 'Reanudar' : 'Pausar';
    $('#p-pausa .material-symbols-outlined').textContent = P.pausa ? 'play_arrow' : 'pause';
    anunciar(P.pausa ? 'Práctica en pausa.' : 'Práctica reanudada.');
    pintarPractica();
  }
  function terminarPractica() {
    window.clearInterval(P.tm); P.corre = false;
    datos.practicas.push({ t: Date.now(), id: P.id }); guardarDatos();
    $('#fase').textContent = 'Práctica completada'; $('#tiempo').textContent = '0:00'; limpiarCuenta();
    $('#anillo-p').style.strokeDashoffset = '100';
    circ(false);
    $('#p-pausa').hidden = true; $('#p-detener').hidden = true;
    $('#p-iniciar').hidden = false; $('#p-iniciar span:last-child').textContent = 'Repetir';
    vibrar(); anunciar('Práctica completada.'); $('#p-iniciar').focus();
  }
  function detenerPractica(silencio) {
    if (!P.corre) return;
    window.clearInterval(P.tm); P.corre = false; P.pausa = false;
    if (silencio === true) return;
    $('#fase').textContent = 'Práctica detenida'; limpiarCuenta(); circ(false);
    $('#p-pausa').hidden = true; $('#p-detener').hidden = true;
    $('#p-iniciar').hidden = false; $('#p-iniciar span:last-child').textContent = 'Comenzar';
    anunciar('Práctica detenida.'); $('#p-iniciar').focus();
  }

  /* ---------- Anclaje 5-4-3-2-1 (paso a paso) ---------- */
  var AN = [
    ['5 cosas que ves', 'Mira a tu alrededor y nombra cinco cosas que puedes ver.'],
    ['4 cosas que sientes', 'Nota cuatro cosas que puedes tocar o sentir, como la ropa o el suelo bajo tus pies.'],
    ['3 cosas que oyes', 'Escucha y nombra tres sonidos, cercanos o lejanos.'],
    ['2 cosas que hueles', 'Nota dos olores. Si no percibes ninguno, recuerda dos olores que te gusten.'],
    ['1 cosa que saboreas', 'Nota un sabor en tu boca o imagina tu sabor favorito.']
  ];
  var an = 0;
  function pintarAncla(anuncio) {
    $('#ancla-n').textContent = 'Paso ' + (an + 1) + ' de ' + AN.length;
    $('#ancla-t').textContent = AN[an][0]; $('#ancla-d').textContent = AN[an][1];
    $('#ancla-ant').disabled = an === 0;
    $('#ancla-sig span').textContent = an === AN.length - 1 ? 'Terminar' : 'Siguiente';
    if (anuncio) anunciar('Paso ' + (an + 1) + ' de ' + AN.length + ': ' + AN[an][0] + '. ' + AN[an][1]);
  }
  function vistaAncla() {
    an = 0;
    var ol = $('#ancla-texto'); ol.textContent = '';
    AN.forEach(function (p, i) { ol.appendChild(itemTexto(i + 1, p[0] + '. ' + p[1])); });
    pintarAncla(false);
  }

  /* ---------- Registro de ánimo (T2) ---------- */
  function vistaAnimo() {
    $$('input[name="animo"]').forEach(function (i) { i.checked = false; });
    $$('input[name="factor"]').forEach(function (i) { i.checked = false; });
    $('#nota').value = ''; $('#mas').open = false; $('#animo-error').hidden = true; $('#animo-confirma').hidden = true;
    var u = datos.animos[datos.animos.length - 1], ul = $('#animo-ultimo');
    ul.hidden = !u;
    if (u) { var hoy = claveDia(Date.now()) === claveDia(u.t); ul.textContent = 'Último registro: ' + ETQ[u.v] + ', ' + (hoy ? 'hoy' : DIAS[new Date(u.t).getDay()] + ' ' + new Date(u.t).getDate()) + ' a las ' + hhmm(u.t) + '.'; }
  }
  function guardarAnimo(ev) {
    ev.preventDefault();
    var s = $('input[name="animo"]:checked');
    var err = $('#animo-error');
    if (!s) { err.textContent = 'Error: elige cómo te sientes antes de guardar.'; err.hidden = false; $('input[name="animo"]').focus(); anunciar('Error: elige cómo te sientes antes de guardar.'); return; }
    err.hidden = true;
    var v = parseInt(s.value, 10);
    var f = $$('input[name="factor"]:checked').map(function (i) { return i.value; });
    datos.animos.push({ t: Date.now(), v: v, n: $('#nota').value.trim(), f: f }); guardarDatos();
    var msg = 'Guardado: ' + ETQ[v] + ', hoy a las ' + hhmm(Date.now()) + '.';
    var c = $('#animo-confirma'); c.textContent = '✓ ' + msg; c.hidden = false;
    anunciar(msg);                       // se anuncia sin mover el foco (RD-16)
    vibrar();
    $('#mas').open = false; s.checked = false; $$('input[name="factor"]').forEach(function (i) { i.checked = false; }); $('#nota').value = '';
  }

  /* ---------- Progreso (T3) ---------- */
  function vistaProgreso() {
    var ahora = Date.now(), dias = [], i;
    for (i = 6; i >= 0; i--) { var d = new Date(ahora - i * 86400000); dias.push({ k: claveDia(d), d: d, n: 0, s: 0 }); }
    var mapa = {}; dias.forEach(function (x) { mapa[x.k] = x; });
    var fac = {}, sumaT = 0;
    datos.animos.forEach(function (a) {
      var x = mapa[claveDia(a.t)];
      if (x) { x.n++; x.s += a.v; sumaT += a.v; (a.f || []).forEach(function (q) { fac[q] = (fac[q] || 0) + 1; }); }
    });
    var pr = datos.practicas.filter(function (p) { return mapa[claveDia(p.t)]; }).length;
    var tot = dias.reduce(function (a, x) { return a + x.n; }, 0);
    var racha = 0;
    for (i = dias.length - 1; i >= 0; i--) { if (dias[i].n > 0) racha++; else if (i === dias.length - 1) continue; else break; }
    var vacio = $('#prog-vacio'), cont = $('#prog-datos');
    if (!datos.animos.length && !datos.practicas.length) {
      vacio.hidden = false; cont.hidden = true;
      vacio.textContent = prefs.consent === 'si'
        ? 'Aún no hay registros. Cuando registres tu ánimo, aquí verás tu progreso.'
        : 'Elegiste no guardar tus registros: aquí solo verás los de esta sesión. Puedes cambiarlo en Ajustes.';
      return;
    }
    vacio.hidden = true; cont.hidden = false;
    $('#r-regs').textContent = tot; $('#r-racha').textContent = racha; $('#r-prac').textContent = pr;
    var prom = tot ? sumaT / tot : 0;
    $('#r-resumen').textContent = tot
      ? 'Esta semana tu ánimo promedio fue ' + coma(prom) + ' de 5 (' + ETQ[Math.round(prom)] + ') en ' + tot + (tot === 1 ? ' registro.' : ' registros.')
      : 'Esta semana aún no registraste tu ánimo.';
    // Gráfico de barras (decorativo: la lista de abajo contiene los mismos datos)
    var g = $('#grafico'); g.textContent = '';
    dias.forEach(function (x) {
      var col = el('div', '', 'flex flex-col items-center justify-end h-full gap-space-xs min-w-0');
      var p = x.n ? x.s / x.n : 0;
      col.appendChild(el('span', x.n ? String(Math.round(p * 10) / 10).replace('.', ',') : '–', 'text-label-md font-label-md text-on-surface'));
      var b = el('div', '', 'w-full max-w-[28px] rounded-t ' + (x.n ? (p >= 3.5 ? 'bg-primary-container dark:bg-inverse-primary' : 'bg-secondary') : 'bg-outline-variant'));
      b.style.height = x.n ? (p / 5 * 90) + '%' : '0.25rem';
      col.appendChild(b);
      col.appendChild(el('span', DIAS3[x.d.getDay()].charAt(0).toUpperCase() + DIAS3[x.d.getDay()].slice(1), 'text-label-sm font-label-sm text-on-surface-variant pt-space-xs'));
      g.appendChild(col);
    });
    var CARAS = ['sentiment_very_dissatisfied', 'sentiment_very_dissatisfied', 'sentiment_dissatisfied', 'sentiment_neutral', 'sentiment_satisfied', 'sentiment_very_satisfied'];
    var tb = $('#tabla-dias'); tb.textContent = '';
    dias.slice().reverse().forEach(function (x) {
      var li = el('li', '', 'flex items-center justify-between gap-space-md py-space-md min-h-[48px]');
      var dv = el('div', '', 'flex flex-col min-w-0');
      dv.appendChild(el('span', DIAS[x.d.getDay()].charAt(0).toUpperCase() + DIAS[x.d.getDay()].slice(1) + ' ' + x.d.getDate(), 'text-body-md font-body-md text-on-surface'));
      if (x.n) {
        var pm = x.s / x.n;
        dv.appendChild(el('span', x.n + (x.n === 1 ? ' registro' : ' registros') + ' · ánimo promedio ' + coma(pm) + ' de 5 (' + ETQ[Math.round(pm)] + ')', 'text-body-md font-body-md text-on-surface-variant'));
        li.appendChild(dv);
        var ico = el('span', CARAS[Math.round(pm)], 'material-symbols-outlined ' + (pm >= 3.5 ? 'text-primary-container dark:text-inverse-primary' : 'text-secondary'));
        ico.setAttribute('aria-hidden', 'true'); li.appendChild(ico);
      } else { dv.appendChild(el('span', 'Sin registro', 'text-body-md font-body-md text-on-surface-variant')); li.appendChild(dv); }
      tb.appendChild(li);
    });
    var claves = Object.keys(fac).sort(function (a, b) { return fac[b] - fac[a]; }).slice(0, 3);
    $('#bloque-factores').hidden = !claves.length;
    $('#factores').textContent = claves.map(function (q) { return q + ' (' + fac[q] + ')'; }).join(', ') + '.';
    var ul = $('#ultimos'); ul.textContent = '';
    datos.animos.slice(-5).reverse().forEach(function (a) {
      var li = el('li', '', 'py-space-sm font-body-md text-body-md text-on-surface-variant'); var d = new Date(a.t);
      li.appendChild(el('strong', ETQ[a.v], 'text-on-surface')); li.appendChild(document.createTextNode(' · ' + DIAS[d.getDay()] + ' ' + d.getDate() + ', ' + hhmm(a.t)));
      if (a.f && a.f.length) { li.appendChild(el('br')); li.appendChild(document.createTextNode('Influyó: ' + a.f.join(', '))); }
      if (a.n) { li.appendChild(el('br')); li.appendChild(document.createTextNode(a.n)); }
      ul.appendChild(li);
    });
  }

  /* ---------- Recordatorios (T4) ---------- */
  function permiso() { return ('Notification' in window) ? Notification.permission : 'no-disponible'; }
  function vistaRecordatorios() {
    var sw = $('#sw-rec'); sw.setAttribute('aria-checked', prefs.recOn ? 'true' : 'false');
    $('#sw-rec-t').textContent = prefs.recOn ? 'Activado' : 'Desactivado';
    var h = $('#hora-rec'); h.value = prefs.hora; h.disabled = !prefs.recOn;
    var p = permiso(), st = $('#perm-estado'), ex = $('#perm-expl');
    var pedir = $('#perm-pedir'), probar = $('#perm-probar');
    pedir.hidden = true; probar.hidden = true;
    var ia = $('#estado-av .material-symbols-outlined'); if (ia) ia.textContent = p === 'granted' ? 'notifications_active' : 'notifications_off';
    if (p === 'granted') {
      st.textContent = 'Estado de los avisos: permitidos.';
      ex.textContent = 'La aplicación puede mostrarte el recordatorio a la hora elegida.'; probar.hidden = false;
    } else if (p === 'denied') {
      st.textContent = 'Estado de los avisos: bloqueados.';
      ex.textContent = 'Para recibir el recordatorio, permite los avisos de este sitio en los ajustes del navegador o del sistema.';
    } else if (p === 'default') {
      st.textContent = 'Estado de los avisos: aún no solicitados.';
      ex.textContent = 'Se usan solo para recordarte a la hora elegida. No se envía ningún dato. Al pulsar el botón, el navegador te pedirá permiso.';
      pedir.hidden = false;
    } else {
      st.textContent = 'Estado de los avisos: no disponibles en este navegador.';
      ex.textContent = 'Este navegador no permite mostrar avisos; el recordatorio no se podrá mostrar.';
    }
  }
  function mostrarAviso() {
    var cuerpo = 'Es hora de registrar cómo te sientes.';
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then(function (r) { r.showNotification('Recordatorio', { body: cuerpo, icon: 'icons/icon-192.png', tag: 'pb-rec' }); })
        .catch(function () { try { new Notification('Recordatorio', { body: cuerpo }); } catch (e) { /* nada */ } });
    } else { try { new Notification('Recordatorio', { body: cuerpo }); } catch (e) { /* nada */ } }
  }
  var ultimoAviso = '';
  function revisarRecordatorio() {
    if (!prefs.recOn || permiso() !== 'granted') return;
    var n = new Date(), k = claveDia(n) + ' ' + hhmm(n);
    if (hhmm(n) === prefs.hora && ultimoAviso !== k) { ultimoAviso = k; mostrarAviso(); }
  }

  /* ---------- Ajustes (T5) ---------- */
  function textoPrivacidad() {
    $('#priv-estado').textContent = prefs.consent === 'si'
      ? 'Tus registros se guardan solo en este dispositivo.'
      : 'Tus registros no se guardan: solo duran mientras la aplicación está abierta.';
    $('#priv-cambiar-t').textContent = prefs.consent === 'si' ? 'Dejar de guardar' : 'Guardar en este dispositivo';
  }
  function vistaAjustes() {
    $$('input[name="tema"]').forEach(function (i) { i.checked = i.value === prefs.tema; });
    $$('input[name="tam"]').forEach(function (i) { i.checked = i.value === prefs.tam; });
    $('#mov').checked = !!prefs.mov;
    $('#bloque-instalar').hidden = !instalador;
    textoPrivacidad();
    $('#priv-confirma').hidden = true; $('#priv-acc').hidden = false;
  }
  function csv(v) { return '"' + String(v).replace(/"/g, '""') + '"'; }
  function exportar() {
    var filas = ['tipo,fecha,hora,animo,etiqueta,factores,nota,practica'];
    datos.animos.forEach(function (a) {
      filas.push(['animo', claveDia(a.t), hhmm(a.t), a.v, csv(ETQ[a.v]), csv((a.f || []).join('; ')), csv(a.n || ''), ''].join(','));
    });
    datos.practicas.forEach(function (p) { filas.push(['practica', claveDia(p.t), hhmm(p.t), '', '', '', '', csv(p.id || '')].join(',')); });
    var blob = new Blob(['﻿' + filas.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mis-registros.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    window.setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    aviso('Archivo de registros descargado.');
  }

  /* ---------- Instalación ---------- */
  var instalador = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); instalador = e;
    var b = $('#bloque-instalar'); if (b) b.hidden = false;
  });
  window.addEventListener('appinstalled', function () { instalador = null; var b = $('#bloque-instalar'); if (b) b.hidden = true; anunciar('Aplicación instalada.'); });

  /* ---------- Eventos ---------- */
  function enlazar() {
    $('#p-iniciar').addEventListener('click', function () { iniciarPractica(); });
    $('#p-pausa').addEventListener('click', alternarPausa);
    $('#p-detener').addEventListener('click', function () { detenerPractica(); });
    $('#ancla-ant').addEventListener('click', function () { if (an > 0) { an--; pintarAncla(true); } });
    $('#ancla-sig').addEventListener('click', function () {
      if (an < AN.length - 1) { an++; pintarAncla(true); }
      else { datos.practicas.push({ t: Date.now(), id: 'anclaje' }); guardarDatos(); vibrar(); anunciar('Práctica completada.'); location.hash = '#/practica'; }
    });
    $('#f-animo').addEventListener('submit', guardarAnimo);
    $('#sw-oscuro').addEventListener('click', function () {
      var osc = document.documentElement.classList.contains('dark');
      prefs.tema = osc ? 'light' : 'dark'; guardarPrefs(); aplicarApariencia();
      anunciar(osc ? 'Modo oscuro desactivado.' : 'Modo oscuro activado.');
    });
    $('.skip').addEventListener('click', function (e) {
      e.preventDefault(); var m = $('#contenido'); if (m) { m.setAttribute('tabindex', '-1'); m.focus(); }
    });
    var nb = $('#barra');
    function medirNav() { document.documentElement.style.setProperty('--nav-h', nb.offsetHeight + 'px'); }
    if (window.ResizeObserver) new ResizeObserver(medirNav).observe(nb); else window.addEventListener('resize', medirNav);
    window.addEventListener('load', medirNav);
    if (window.matchMedia) { try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { if (prefs.tema === 'auto') aplicarApariencia(); }); } catch (e) { /* nada */ } }

    $('#sw-rec').addEventListener('click', function () {
      prefs.recOn = !prefs.recOn; guardarPrefs(); vistaRecordatorios();
      anunciar(prefs.recOn ? 'Recordatorio diario activado a las ' + prefs.hora + '.' : 'Recordatorio diario desactivado.');
    });
    $('#hora-rec').addEventListener('change', function (e) {
      prefs.hora = e.target.value || '20:00'; guardarPrefs(); anunciar('Hora del recordatorio: ' + prefs.hora + '.');
    });
    $('#perm-pedir').addEventListener('click', function () {
      Notification.requestPermission().then(function () { vistaRecordatorios(); anunciar($('#perm-estado').textContent); });
    });
    $('#perm-probar').addEventListener('click', function () { mostrarAviso(); anunciar('Aviso de prueba enviado.'); });

    $$('input[name="tema"]').forEach(function (i) {
      i.addEventListener('change', function () { prefs.tema = i.value; guardarPrefs(); aplicarApariencia(); });
    });
    $$('input[name="tam"]').forEach(function (i) {
      i.addEventListener('change', function () { prefs.tam = i.value; guardarPrefs(); aplicarApariencia(); });
    });
    $('#mov').addEventListener('change', function (e) { prefs.mov = e.target.checked; guardarPrefs(); aplicarApariencia(); });
    $('#btn-instalar').addEventListener('click', function () {
      if (!instalador) return; instalador.prompt(); instalador.userChoice.then(function () { instalador = null; $('#bloque-instalar').hidden = true; });
    });
    $('#priv-cambiar').addEventListener('click', function () {
      if (prefs.consent === 'si') { prefs.consent = 'no'; memoria.animos = datos.animos.slice(); memoria.practicas = datos.practicas.slice(); datos = memoria; LS.del('pb_datos'); }
      else { prefs.consent = 'si'; datos = { animos: memoria.animos.slice(), practicas: memoria.practicas.slice() }; guardarDatos(); }
      guardarPrefs(); textoPrivacidad(); aviso($('#priv-estado').textContent);
    });
    $('#priv-exportar').addEventListener('click', exportar);
    $('#priv-borrar').addEventListener('click', function () { $('#priv-acc').hidden = true; $('#priv-confirma').hidden = false; $('#priv-borrar-no').focus(); });
    $('#priv-borrar-no').addEventListener('click', function () { $('#priv-confirma').hidden = true; $('#priv-acc').hidden = false; $('#priv-borrar').focus(); });
    $('#priv-borrar-si').addEventListener('click', function () {
      datos.animos.length = 0; datos.practicas.length = 0; memoria.animos = []; memoria.practicas = [];
      LS.del('pb_datos'); if (prefs.consent === 'si') { datos = { animos: [], practicas: [] }; guardarDatos(); }
      $('#priv-confirma').hidden = true; $('#priv-acc').hidden = false; $('#priv-borrar').focus();
      aviso('Se borraron tus registros.');
    });
    window.addEventListener('hashchange', ruta);
  }

  /* ---------- Inicio de la aplicación ---------- */
  aplicarApariencia();
  enlazar();
  $('#onboarding').hidden = !!prefs.onboarded;
  if (prefs.onboarded) { $('#app').hidden = false; ruta(); } else { iniciarOb(); }
  window.setInterval(revisarRecordatorio, 20000);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* sin conexión offline */ }); });
  }
})();
