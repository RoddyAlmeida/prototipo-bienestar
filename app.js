/* Prototipo de bienestar emocional · lógica de la aplicación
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
  var prefs = LS.get('pb_prefs', { tema: 'auto', tam: 'normal', hora: '20:00', recOn: false, onboarded: false, consent: null, enfoque: '' });
  var memoria = { animos: [], practicas: [] };   // si no hay consentimiento, solo en memoria
  var datos = prefs.consent === 'si' ? LS.get('pb_datos', { animos: [], practicas: [] }) : memoria;

  function guardarPrefs() { LS.set('pb_prefs', prefs.consent === 'si' ? prefs : Object.assign({}, prefs, { enfoque: '' })); }
  function guardarDatos() { if (prefs.consent === 'si') LS.set('pb_datos', datos); }

  /* ---------- Utilidades ---------- */
  var ETQ = { 1: 'Muy mal', 2: 'Mal', 3: 'Regular', 4: 'Bien', 5: 'Muy bien' };
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function claveDia(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function anunciar(texto) {
    var r = $('#estado'); r.textContent = '';
    window.setTimeout(function () { r.textContent = texto; }, 60);
  }
  function el(tag, txt, cls) { var e = document.createElement(tag); if (txt) e.textContent = txt; if (cls) e.className = cls; return e; }

  /* ---------- Apariencia (RD-03, RD-11) ---------- */
  function aplicarApariencia() {
    var h = document.documentElement;
    h.setAttribute('data-theme', prefs.tema);
    h.setAttribute('data-size', prefs.tam);
    var m = document.querySelector('meta[name="theme-color"]');
    var oscuro = prefs.tema === 'dark' || (prefs.tema === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    if (m) m.setAttribute('content', oscuro ? '#121419' : '#27479B');
  }

  /* ---------- Introducción (RD-14, RD-15, RD-20) ---------- */
  var obPaso = 1;
  function mostrarOb(n) {
    obPaso = n;
    $$('.ob').forEach(function (s) { s.hidden = s.id !== 'ob-' + n; });
    var t = $('#ob-' + n + '-t'); document.title = t.textContent + ' · Prototipo de bienestar';
    t.focus();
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
    inicio: { id: 'v-inicio', titulo: 'Inicio', nav: 'inicio', al: vistaInicio },
    practica: { id: 'v-practica', titulo: 'Práctica guiada de respiración', nav: 'inicio', al: vistaPractica },
    animo: { id: 'v-animo', titulo: 'Registrar mi ánimo', nav: 'animo', al: vistaAnimo },
    progreso: { id: 'v-progreso', titulo: 'Progreso', nav: 'progreso', al: vistaProgreso },
    recordatorios: { id: 'v-recordatorios', titulo: 'Recordatorios', nav: 'recordatorios', al: vistaRecordatorios },
    ajustes: { id: 'v-ajustes', titulo: 'Ajustes', nav: '', al: vistaAjustes }
  };
  function ruta() {
    if (!prefs.onboarded) return;
    var k = (location.hash || '#/inicio').replace('#/', '');
    var v = VISTAS[k] || VISTAS.inicio;
    detenerPractica(true);
    $$('.vista').forEach(function (s) { s.hidden = s.id !== v.id; });
    $$('.barra a').forEach(function (a) {
      if (a.getAttribute('data-nav') === v.nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = v.titulo + ' · Prototipo de bienestar';
    if (v.al) v.al();
    var h = $('#' + v.id + ' h1'); if (h) { h.focus(); window.scrollTo(0, 0); }
  }

  /* ---------- Inicio ---------- */
  function vistaInicio() {
    var h = new Date().getHours();
    var s = h < 12 ? 'Buenos días.' : (h < 19 ? 'Buenas tardes.' : 'Buenas noches.');
    $('#saludo').textContent = s + (prefs.enfoque ? ' Tu enfoque: ' + prefs.enfoque.toLowerCase() + '.' : '') + ' ¿Qué quieres hacer?';
  }

  /* ---------- Práctica guiada (T1) ---------- */
  var P = { corre: false, pausa: false, resta: 60, tm: null };
  var FASES = [['Inhala', 4], ['Sostén el aire', 2], ['Exhala', 6]];
  function fmt(s) { return Math.floor(s / 60) + ':' + pad(s % 60); }
  function faseActual() {
    var t = (60 - P.resta) % 12, acum = 0;
    for (var i = 0; i < FASES.length; i++) { acum += FASES[i][1]; if (t < acum) return FASES[i][0]; }
    return FASES[0][0];
  }
  function pintarPractica() {
    $('#tiempo').textContent = fmt(P.resta);
    $('#fase').textContent = P.corre ? (P.pausa ? 'En pausa' : faseActual()) : $('#fase').textContent;
  }
  function vistaPractica() {
    P.corre = false; P.pausa = false; P.resta = 60;
    $('#fase').textContent = 'Listo para comenzar'; $('#tiempo').textContent = '1:00';
    var c = $('#circulo'); c.className = 'circulo';
    $('#p-iniciar').hidden = false; $('#p-pausa').hidden = true; $('#p-detener').hidden = true;
    $('#p-iniciar').textContent = 'Comenzar';
  }
  function iniciarPractica() {
    P.corre = true; P.pausa = false; P.resta = 60;
    $('#circulo').className = 'circulo anim';
    $('#p-iniciar').hidden = true; $('#p-pausa').hidden = false; $('#p-detener').hidden = false;
    $('#p-pausa').textContent = 'Pausar';
    anunciar('Práctica iniciada. Dura un minuto.');
    pintarPractica();
    window.clearInterval(P.tm);
    P.tm = window.setInterval(function () {
      if (P.pausa) return;
      P.resta -= 1; pintarPractica();
      if (P.resta <= 0) terminarPractica();
    }, 1000);
    $('#p-pausa').focus();
  }
  function alternarPausa() {
    P.pausa = !P.pausa;
    $('#circulo').classList.toggle('pausa', P.pausa);
    $('#p-pausa').textContent = P.pausa ? 'Reanudar' : 'Pausar';
    anunciar(P.pausa ? 'Práctica en pausa.' : 'Práctica reanudada.');
    pintarPractica();
  }
  function terminarPractica() {
    window.clearInterval(P.tm); P.corre = false;
    datos.practicas.push({ t: Date.now() }); guardarDatos();
    $('#fase').textContent = 'Práctica completada'; $('#tiempo').textContent = '0:00';
    $('#circulo').className = 'circulo';
    $('#p-pausa').hidden = true; $('#p-detener').hidden = true;
    $('#p-iniciar').hidden = false; $('#p-iniciar').textContent = 'Repetir';
    anunciar('Práctica completada.'); $('#p-iniciar').focus();
  }
  function detenerPractica(silencio) {
    if (!P.corre) return;
    window.clearInterval(P.tm); P.corre = false; P.pausa = false;
    if (silencio === true) return;
    $('#fase').textContent = 'Práctica detenida'; $('#circulo').className = 'circulo';
    $('#p-pausa').hidden = true; $('#p-detener').hidden = true;
    $('#p-iniciar').hidden = false; $('#p-iniciar').textContent = 'Comenzar';
    anunciar('Práctica detenida.'); $('#p-iniciar').focus();
  }

  /* ---------- Registro de ánimo (T2) ---------- */
  function vistaAnimo() {
    $$('input[name="animo"]').forEach(function (i) { i.checked = false; });
    $('#nota').value = ''; $('#animo-error').hidden = true; $('#animo-confirma').hidden = true;
  }
  function guardarAnimo(ev) {
    ev.preventDefault();
    var s = $('input[name="animo"]:checked');
    var err = $('#animo-error');
    if (!s) { err.textContent = 'Elige cómo te sientes antes de guardar.'; err.hidden = false; $('input[name="animo"]').focus(); anunciar('Error: elige cómo te sientes antes de guardar.'); return; }
    err.hidden = true;
    var v = parseInt(s.value, 10);
    datos.animos.push({ t: Date.now(), v: v, n: $('#nota').value.trim() }); guardarDatos();
    var msg = 'Guardado: ' + ETQ[v] + ', hoy a las ' + hhmm(Date.now()) + '.';
    var c = $('#animo-confirma'); c.textContent = msg; c.hidden = false;
    anunciar(msg);                       // se anuncia sin mover el foco (RD-16)
    s.checked = false; $('#nota').value = '';
  }

  /* ---------- Progreso (T3) ---------- */
  function vistaProgreso() {
    var ahora = Date.now(), dias = [], i;
    for (i = 6; i >= 0; i--) { var d = new Date(ahora - i * 86400000); dias.push({ k: claveDia(d), d: d, n: 0, s: 0 }); }
    var mapa = {}; dias.forEach(function (x) { mapa[x.k] = x; });
    datos.animos.forEach(function (a) { var x = mapa[claveDia(a.t)]; if (x) { x.n++; x.s += a.v; } });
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
    var tb = $('#tabla-dias'); tb.textContent = '';
    dias.slice().reverse().forEach(function (x) {
      var li = el('li'); li.appendChild(el('strong', DIAS[x.d.getDay()] + ' ' + x.d.getDate()));
      if (x.n) {
        var prom = x.s / x.n;
        li.appendChild(el('span', x.n + (x.n === 1 ? ' registro' : ' registros') + ' · ánimo promedio ' + prom.toFixed(1).replace('.', ',') + ' de 5 (' + ETQ[Math.round(prom)] + ')', 'dia-d'));
        var b = el('span', '', 'barra-animo'); b.style.width = (prom / 5 * 100) + '%'; b.setAttribute('aria-hidden', 'true'); li.appendChild(b);
      } else { li.appendChild(el('span', 'Sin registro', 'dia-d')); }
      tb.appendChild(li);
    });
    var ul = $('#ultimos'); ul.textContent = '';
    datos.animos.slice(-5).reverse().forEach(function (a) {
      var li = el('li'); var d = new Date(a.t);
      li.appendChild(el('strong', ETQ[a.v])); li.appendChild(document.createTextNode(' · ' + DIAS[d.getDay()] + ' ' + d.getDate() + ', ' + hhmm(a.t)));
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
    if (p === 'granted') {
      st.textContent = 'Estado de los avisos: permitidos.';
      ex.textContent = 'La aplicación puede mostrarte el recordatorio a la hora elegida.'; probar.hidden = false;
    } else if (p === 'denied') {
      st.textContent = 'Estado de los avisos: bloqueados.';
      ex.textContent = 'Para recibir el recordatorio, permite los avisos de este sitio en los ajustes del navegador o del sistema.';
    } else if (p === 'default') {
      st.textContent = 'Estado de los avisos: aún no solicitados.';
      ex.textContent = 'Los avisos se usan solo para recordarte a la hora elegida que registres tu ánimo o hagas una práctica. No se envía ningún dato. Si pulsas el botón, el navegador te pedirá permiso.';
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
    $('#priv-cambiar').textContent = prefs.consent === 'si' ? 'Dejar de guardar' : 'Guardar en este dispositivo';
  }
  function vistaAjustes() {
    $$('input[name="tema"]').forEach(function (i) { i.checked = i.value === prefs.tema; });
    $$('input[name="tam"]').forEach(function (i) { i.checked = i.value === prefs.tam; });
    textoPrivacidad();
    $('#priv-confirma').hidden = true; $('#priv-acc').hidden = false;
  }

  /* ---------- Eventos ---------- */
  function enlazar() {
    $('#p-iniciar').addEventListener('click', iniciarPractica);
    $('#p-pausa').addEventListener('click', alternarPausa);
    $('#p-detener').addEventListener('click', function () { detenerPractica(); });
    $('#f-animo').addEventListener('submit', guardarAnimo);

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
    $('#priv-cambiar').addEventListener('click', function () {
      if (prefs.consent === 'si') { prefs.consent = 'no'; memoria.animos = datos.animos.slice(); memoria.practicas = datos.practicas.slice(); datos = memoria; }
      else { prefs.consent = 'si'; datos = { animos: memoria.animos.slice(), practicas: memoria.practicas.slice() }; guardarDatos(); }
      guardarPrefs(); textoPrivacidad(); anunciar($('#priv-estado').textContent);
    });
    $('#priv-borrar').addEventListener('click', function () { $('#priv-acc').hidden = true; $('#priv-confirma').hidden = false; $('#priv-borrar-no').focus(); });
    $('#priv-borrar-no').addEventListener('click', function () { $('#priv-confirma').hidden = true; $('#priv-acc').hidden = false; $('#priv-borrar').focus(); });
    $('#priv-borrar-si').addEventListener('click', function () {
      datos.animos.length = 0; datos.practicas.length = 0; memoria.animos = []; memoria.practicas = [];
      LS.del('pb_datos'); if (prefs.consent === 'si') { datos = { animos: [], practicas: [] }; guardarDatos(); }
      $('#priv-confirma').hidden = true; $('#priv-acc').hidden = false; $('#priv-borrar').focus();
      anunciar('Se borraron tus registros.');
    });
    window.addEventListener('hashchange', ruta);
  }

  /* ---------- Inicio de la aplicación ---------- */
  aplicarApariencia();
  enlazar();
  if (prefs.onboarded) { $('#app').hidden = false; ruta(); } else { iniciarOb(); }
  window.setInterval(revisarRecordatorio, 20000);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* sin conexión offline */ }); });
  }
})();
