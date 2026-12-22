/* Grapefruit Aero · el selector de tema (Sistema, Viñedo Diurno, Viñedo Nocturno).
   GENERADO por herramientas/grapefruit-aero/tokens.py desde grapefruit-aero.js: no editar la copia.
   Cargarlo en <head> sin defer: aplica el tema antes de pintar.

   <html data-ga-defecto="sistema|diurno|nocturno">   tema si nadie eligió (def. sistema)
   <html data-ga-padres="https://…">                  orígenes que pueden fijar el tema de un iframe
   <div data-ga-selector></div>                        aquí se dibuja el selector
   ?tema=diurno|nocturno en la URL                     fija el tema sin guardarlo (iframes)

   GA.tema() → "diurno" | "nocturno" (el que se ve); GA.eleccion() → también "sistema";
   GA.elegir(x); GA.color("--ga-uva") → el valor de una variable; evento "ga-tema" en document. */
(function () {
  "use strict";
  var MUESTRAS = {"diurno": ["#A8509E", "#4DAF5A", "#3FA9B5", "#F3FAFA"], "nocturno": ["#C67BBD", "#6CC278", "#5EC3CD", "#1C1430"]};
  var CLAVE = "ga-tema";
  var NOMBRES = { sistema: "Sistema", diurno: "Diurno", nocturno: "Nocturno" };
  var TITULOS = { sistema: "Sigue al tema claro u oscuro del equipo", diurno: "Viñedo Diurno, el tema claro",
                  nocturno: "Viñedo Nocturno, el tema oscuro" };
  var raiz = document.documentElement;
  var oscuro = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  var fijado = null;   // por la URL o por el padre: manda y no se guarda

  function valido(x) { return x === "sistema" || x === "diurno" || x === "nocturno"; }
  function leer() {
    try { var x = localStorage.getItem(CLAVE); if (valido(x)) return x; } catch (e) { /* sin almacenamiento */ }
    var d = raiz.getAttribute("data-ga-defecto");
    return valido(d) ? d : "sistema";
  }
  function eleccion() { return fijado || leer(); }
  function resolver(x) { return x === "sistema" ? (oscuro && oscuro.matches ? "nocturno" : "diurno") : x; }
  function tema() { return resolver(eleccion()); }

  var ultimo = null;
  function aplicar() {
    var t = tema();
    raiz.setAttribute("data-tema", t);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", t === "nocturno" ? "#1C1430" : "#F3FAFA");
    pintarSelectores();
    if (t !== ultimo) {
      ultimo = t;
      try { document.dispatchEvent(new CustomEvent("ga-tema", { detail: { tema: t } })); } catch (e) { /* viejo */ }
    }
  }
  function elegir(x) {
    if (!valido(x)) return;
    fijado = null;
    try { localStorage.setItem(CLAVE, x); } catch (e) { /* sin almacenamiento */ }
    aplicar();
  }
  function color(variable) { return getComputedStyle(raiz).getPropertyValue(variable).trim(); }

  function muestras(x) {
    if (!MUESTRAS) return [];
    if (x === "sistema") return [MUESTRAS.diurno[0], MUESTRAS.diurno[3], MUESTRAS.nocturno[0], MUESTRAS.nocturno[3]];
    return MUESTRAS[x];
  }
  function pintarSelectores() {
    var cajas = document.querySelectorAll("[data-ga-selector]");
    for (var i = 0; i < cajas.length; i++) {
      var caja = cajas[i];
      if (!caja.firstChild) {
        caja.classList.add("ga-selector");
        caja.setAttribute("role", "group");
        caja.setAttribute("aria-label", "Tema");
        ["sistema", "diurno", "nocturno"].forEach(function (x) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "ga-boton ga-chico";
          b.dataset.gaTema = x;
          b.title = TITULOS[x];
          var m = document.createElement("span");
          m.className = "ga-muestras";
          m.setAttribute("aria-hidden", "true");
          muestras(x).forEach(function (c) {
            var s = document.createElement("span");
            s.className = "ga-muestra";
            s.style.background = c;
            m.appendChild(s);
          });
          b.appendChild(m);
          b.appendChild(document.createTextNode(NOMBRES[x]));
          b.addEventListener("click", function () { elegir(x); });
          caja.appendChild(b);
        });
      }
      var e = eleccion();
      var bs = caja.querySelectorAll("button[data-ga-tema]");
      for (var j = 0; j < bs.length; j++) bs[j].setAttribute("aria-pressed", String(bs[j].dataset.gaTema === e));
    }
  }

  // ?tema= en la URL (un iframe que hereda el tema de quien lo enmarca).
  try {
    var q = new URLSearchParams(location.search).get("tema");
    if (q === "diurno" || q === "nocturno") fijado = q;
  } catch (e) { /* sin URLSearchParams */ }
  // El padre puede cambiarlo después, solo desde un origen permitido.
  var padres = (raiz.getAttribute("data-ga-padres") || "").split(/\s+/).filter(Boolean);
  if (padres.length && window.parent !== window) {
    window.addEventListener("message", function (ev) {
      if (padres.indexOf(ev.origin) < 0 || !ev.data || typeof ev.data !== "object") return;
      var t = ev.data.ga_tema;
      if (t === "diurno" || t === "nocturno") { fijado = t; aplicar(); }
    });
  }
  if (oscuro) {
    var cambio = function () { if (eleccion() === "sistema") aplicar(); };
    if (oscuro.addEventListener) oscuro.addEventListener("change", cambio); else if (oscuro.addListener) oscuro.addListener(cambio);
  }
  window.addEventListener("storage", function (ev) { if (ev.key === CLAVE) aplicar(); });
  aplicar();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pintarSelectores);
  window.GA = { tema: tema, eleccion: eleccion, elegir: elegir, color: color };
})();
