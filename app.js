"use strict";
// Mesoni · entrenamiento (https://train.xeesexariot.dev: GitHub Pages detrás de
// Cloudflare). Prueba si el equipo responde (train-vivo.xeesexariot.dev, el
// túnel a la vista en vivo, /api/pulso). Si responde, muestra la vista en vivo en un iframe; si no, el
// último estado conocido: el que el equipo publicó aquí (estado.json) o el
// que este navegador vio por última vez, el más reciente de los dos. Sigue
// probando: cambia sola en cuanto el equipo se conecta o se desconecta.
(() => {
  const VIVO = "https://train-vivo.xeesexariot.dev";
  const CADA_FUERA = 20, CADA_DENTRO = 30, REINTENTO = 10, ESPERA = 8000;
  const TEMA = { servos: ["Servos", "#b76b1c"], magallanes: ["Magallanes", "#c467bd"], ghidra: ["Ghidra", "#179765"],
    chile: ["Chile", "#b71532"], robotica: ["Robótica", "#7a4b9a"] };
  const MOTIVO = { apagado: "publicado al apagarse el equipo", ronda_fin: "publicado tras una ronda",
    seccion_lista: "publicado al cerrar una sección", fin: "publicado al terminar la corrida",
    manual: "publicado por el equipo" };
  // Los nombres de sección son identificadores sin tildes; así se leen bien.
  const PALABRA = { codigo: "código", diagnostico: "diagnóstico", sintesis: "síntesis", gastronomia: "gastronomía",
    cinematica: "cinemática", adaptacion: "adaptación", robotica: "robótica", chile: "Chile", ghidra: "Ghidra",
    dos: "DOS", win98: "Windows 98" };
  const SVG = "http://www.w3.org/2000/svg";
  // Grapefruit Aero: los colores del gráfico son los del tema en pantalla (variables --ga-*).
  const ga = (n) => getComputedStyle(document.documentElement).getPropertyValue("--ga-" + n).trim();
  const $ = (id) => document.getElementById(id);
  const fuera = $("fuera"), conexion = $("conexion"), boton = $("probar");
  let modo = "buscando", fallos = 0, proximo = 0, reloj = 0, probando = false, error = "";
  let publicado = null, visto = null, marco = null;

  try {
    const g = JSON.parse(localStorage.getItem("mesoni-ultimo") || "null");
    if (g && g.v === 1) visto = g;
  } catch { /* sin almacenamiento: solo cuenta lo publicado */ }

  async function pedir(url) {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), ESPERA);
    try {
      const r = await fetch(url, { cache: "no-store", credentials: "omit", signal: c.signal });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } finally {
      clearTimeout(t);
    }
  }

  // ---------- formato ----------
  const num = (v, d = 1) => v.toLocaleString("es-CL", { maximumFractionDigits: d, minimumFractionDigits: d });
  const perdida = (v) => (v == null ? "—" : v.toLocaleString("es-CL", { maximumFractionDigits: 4 }));
  const ciudad = (z) => (z || "").split("/").pop().replace(/_/g, " ");
  function fecha(ms, zona) {
    try {
      return new Intl.DateTimeFormat("es-CL", { timeZone: zona, day: "numeric", month: "short",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(ms);
    } catch {
      return new Date(ms).toLocaleString("es-CL");
    }
  }
  function hace(ms) {
    const s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 90) return "hace un momento";
    const m = Math.round(s / 60);
    if (m < 60) return `hace ${m} min`;
    const h = Math.floor(m / 60);
    if (h < 48) return `hace ${h} h ${m % 60} min`;
    return `hace ${Math.floor(h / 24)} días`;
  }
  function el(tag, props = {}, ...hijos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "texto") e.textContent = v;
      else if (k === "estilo") for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
      else e.setAttribute(k, v);
    }
    for (const h of hijos) if (h != null) e.append(h);
    return e;
  }
  function sv(tag, props = {}, texto) {
    const e = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(props)) e.setAttribute(k, v);
    if (texto != null) e.textContent = texto;
    return e;
  }

  // ---------- el último estado ----------
  function elegido() {
    const c = [publicado && { d: publicado, fuente: "publicado" }, visto && { d: visto, fuente: "visto" }].filter(Boolean);
    c.sort((a, b) => b.d.ms - a.d.ms);
    return c[0] || null;
  }

  function cifra(etq, valor, de, sub) {
    const v = el("span", { class: "valor" }, String(valor));
    if (de != null) v.append(el("i", { texto: ` / ${de}` }));
    return el("div", { class: "cifra" }, el("small", { texto: etq }), v, el("span", { class: "sub", texto: sub }));
  }

  function pintar() {
    const e = elegido();
    if (!e) {
      $("ultimo").textContent = "todavía no hay un estado publicado";
      return;
    }
    const d = e.d, meta = d.meta_respuestas || 0.85;
    $("ultimo").textContent = `${fecha(d.ms, d.zona)} (hora de ${ciudad(d.zona)}) · ${hace(d.ms)} · ` +
      (e.fuente === "visto" ? "visto en vivo por este navegador" : MOTIVO[d.motivo] || "publicado por el equipo");

    const ex = d.secciones.filter((s) => s.n);
    const ok = ex.reduce((a, s) => a + s.ok, 0), n = ex.reduce((a, s) => a + s.n, 0);
    const faltan = ex.reduce((a, s) => a + Math.max(0, Math.ceil(meta * s.n - 1e-9) - s.ok), 0);
    const cumplen = ex.filter((s) => s.ok >= meta * s.n).length;
    const bajo = d.secciones.filter((s) => s.val != null && s.obj != null && s.val <= s.obj).length;
    const ult = (d.examenes || []).at(-1);
    const caja = $("cifras");
    caja.textContent = "";
    caja.append(
      cifra("Entrenamiento", d.fase || (d.entrenando ? "entrenando" : "detenido"), null,
        [d.aviso, d.seccion_viva && `en ${d.seccion_viva}`].filter(Boolean).join(" · ") || "—"),
      cifra("Respuestas correctas", ok, n,
        `${n ? num((100 * ok) / n) : "—"} %${ult ? ` · examen de la rotación ${ult.rot}` : ""}`),
      cifra(`Secciones en la meta (${Math.round(meta * 100)} %)`, cumplen, ex.length,
        `faltan ${faltan} respuestas · ${bajo}/${d.secciones.length} bajo su objetivo de pérdida`),
    );
    historia(d);
    secciones(d);
  }

  // ---------- historia del examen: una línea, una meta ----------
  const tip = el("div", { class: "tip oculto", role: "status" });
  document.body.append(tip);
  function mostrarTip(texto, x, y) {
    tip.textContent = texto;
    tip.classList.remove("oculto");
    const w = tip.offsetWidth;
    tip.style.left = `${Math.min(window.innerWidth - w - 8, Math.max(8, x - w / 2))}px`;
    tip.style.top = `${Math.max(8, y - 38)}px`;
  }
  const ocultarTip = () => tip.classList.add("oculto");

  function historia(d) {
    const caja = $("historia"), ex = d.examenes || [];
    caja.textContent = "";
    if (ex.length < 2) {
      $("historia-nota").textContent = "Todavía no hay exámenes suficientes para una historia.";
      return;
    }
    const meta = d.meta_respuestas || 0.85, n = ex.at(-1).n;
    const W = Math.max(300, caja.clientWidth), H = 190, mi = 40, md = 66, ms = 12, mb = 26;
    const vals = ex.map((x) => x.ok);
    const lo = Math.max(0, Math.floor((Math.min(...vals) - 15) / 25) * 25), hi = n;
    const x = (i) => mi + ((W - mi - md) * i) / (ex.length - 1);
    const y = (v) => ms + (H - ms - mb) * (1 - (v - lo) / (hi - lo));
    const C = { linea: ga("borde-tarjeta"), eje: ga("texto2"), meta: ga("aviso"), texto: ga("texto"),
      serie: ga("uva"), anillo: ga("panel") };
    const s = sv("svg", { viewBox: `0 0 ${W} ${H}`, role: "img",
      "aria-label": `Respuestas correctas por rotación, de ${ex[0].ok} en la rotación ${ex[0].rot} a ${ex.at(-1).ok} en la ${ex.at(-1).rot}, sobre ${n}` });
    for (let v = Math.ceil(lo / 25) * 25; v <= hi; v += 25) {
      s.append(sv("line", { x1: mi, x2: W - md, y1: y(v), y2: y(v), stroke: C.linea, "stroke-width": 1 }));
      s.append(sv("text", { x: mi - 6, y: y(v) + 3, "text-anchor": "end", fill: C.eje, "font-size": 12 }, v));
    }
    const ym = y(meta * n);
    s.append(sv("line", { x1: mi, x2: W - md, y1: ym, y2: ym, stroke: C.meta, "stroke-width": 1.5, "stroke-dasharray": "5 4" }));
    s.append(sv("text", { x: W - md + 6, y: ym + 3, fill: C.texto, "font-size": 12 }, `meta ${Math.round(meta * 100)} %`));
    s.append(sv("polyline", { points: ex.map((e, i) => `${x(i)},${y(e.ok)}`).join(" "), fill: "none",
      stroke: C.serie, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    const mejor = vals.indexOf(Math.max(...vals));
    ex.forEach((e, i) => {
      const texto = `Rotación ${e.rot} · ${e.ok}/${e.n} (${num((100 * e.ok) / e.n)} %) · ${fecha(e.ms, d.zona)}`;
      const g = sv("g", { class: "punto-h", tabindex: 0, "aria-label": texto });
      g.append(sv("circle", { cx: x(i), cy: y(e.ok), r: 14, fill: "transparent" }));
      g.append(sv("circle", { class: "marca-h", cx: x(i), cy: y(e.ok), r: 4, fill: C.serie, stroke: C.anillo, "stroke-width": 2 }));
      const en = () => { const r = g.getBoundingClientRect(); mostrarTip(texto, r.left + r.width / 2, r.top); };
      g.addEventListener("mouseenter", en);
      g.addEventListener("focus", en);
      g.addEventListener("mouseleave", ocultarTip);
      g.addEventListener("blur", ocultarTip);
      s.append(g);
      s.append(sv("text", { x: x(i), y: H - 8, "text-anchor": "middle", fill: C.eje, "font-size": 12 }, `R${e.rot}`));
      if (i === ex.length - 1 || i === mejor)
        s.append(sv("text", { x: x(i) + (i === ex.length - 1 ? 8 : 0), y: y(e.ok) - 9,
          "text-anchor": i === ex.length - 1 ? "start" : "middle", fill: C.texto, "font-size": 12, "font-weight": 700 }, e.ok));
    });
    caja.append(s);
    const u = ex.at(-1);
    $("historia-nota").textContent = `Sobre ${n} preguntas formuladas de una forma que nunca se entrenó. ` +
      `Último examen: rotación ${u.rot}, ${fecha(u.ms, d.zona)}.`;
  }

  // ---------- por sección ----------
  function secciones(d) {
    const caja = $("secciones"), meta = d.meta_respuestas || 0.85;
    caja.textContent = "";
    for (const t of [...new Set(d.secciones.map((s) => s.t))]) {
      const ss = d.secciones.filter((s) => s.t === t);
      const [nombre, color] = TEMA[t] || [t, "#a3afb8"];
      const ok = ss.reduce((a, s) => a + (s.ok || 0), 0), n = ss.reduce((a, s) => a + (s.n || 0), 0);
      caja.append(el("div", { class: "tema", estilo: { "--c": color } }, el("span", { class: "chip" }),
        el("b", { texto: nombre }), el("span", { texto: `${ok}/${n} correctas` })));
      for (const s of ss) {
        const corto = (s.s.startsWith(`${t}_`) ? s.s.slice(t.length + 1) : s.s).split("_")
          .map((w) => PALABRA[w] || w).join(" ");
        const riel = el("div", { class: "riel" });
        if (s.n) riel.append(el("div", { class: "lleno", estilo: { width: `${(100 * s.ok) / s.n}%` } }));
        riel.append(el("div", { class: "meta", estilo: { left: `${100 * meta}%` } }));
        const p = el("span", { class: "perdida", texto: `pérdida ${perdida(s.val)} / ${perdida(s.obj)} ` });
        if (s.val != null && s.obj != null && s.val <= s.obj) p.append(el("span", { class: "ok", texto: "✓" }));
        caja.append(el("div", { class: "fila", estilo: { "--c": color } },
          el("span", { class: "nombre", texto: corto, title: s.s }), riel,
          el("span", { class: "cuenta", texto: s.n ? `${s.ok}/${s.n}` : "—" }), p));
      }
    }
  }

  // ---------- conectado / desconectado ----------
  function ponerEstado(estado, detalle) {
    conexion.dataset.estado = estado;
    $("con-estado").textContent = estado === "buscando" ? "Buscando el equipo" : "Equipo desconectado";
    $("con-detalle").textContent = detalle;
  }

  function conectado() {
    if (modo === "dentro") return;
    modo = "dentro";
    ocultarTip();
    marco = el("iframe", { class: "vivo", title: "Mesoni · entrenamiento en vivo", allow: "fullscreen",
      referrerpolicy: "no-referrer", src: `${VIVO}/?tema=${window.GA ? GA.tema() : "diurno"}` });
    document.body.append(marco);
    fuera.classList.add("oculto");
    document.title = "Mesoni · entrenamiento en vivo";
  }

  function desconectado() {
    if (marco) {
      marco.remove();
      marco = null;
    }
    modo = "fuera";
    fuera.classList.remove("oculto");
    document.title = "Mesoni · entrenamiento (equipo desconectado)";
    pintar();
  }

  function tic() {
    if (modo === "dentro") return;
    if (probando) return ponerEstado(modo, "probando la conexión con el equipo…");
    const s = Math.max(0, Math.round((proximo - Date.now()) / 1000));
    ponerEstado(modo === "buscando" ? "buscando" : "desconectado",
      `el equipo ${error || "no responde"} · vuelvo a probar en ${s} s`);
  }

  async function probar() {
    if (probando) return;
    probando = true;
    clearTimeout(reloj);
    boton.disabled = true;
    tic();
    let d = null;
    try {
      d = await pedir(`${VIVO}/api/pulso`);
      error = "";
    } catch (e) {
      error = e && e.name === "AbortError" ? `sin respuesta en ${ESPERA / 1000} s` : "no responde";
    }
    if (d && d.v === 1) {
      fallos = 0;
      visto = d;
      try { localStorage.setItem("mesoni-ultimo", JSON.stringify(d)); } catch { /* da igual */ }
      conectado();
    } else {
      fallos += 1;
      if (modo !== "dentro" || fallos >= 2) desconectado();
    }
    probando = false;
    boton.disabled = false;
    const cada = modo === "dentro" ? (fallos ? REINTENTO : CADA_DENTRO) : CADA_FUERA;
    proximo = Date.now() + cada * 1000;
    reloj = setTimeout(probar, cada * 1000);
    tic();
  }

  boton.addEventListener("click", probar);
  // Otro tema: se repinta el gráfico y la vista en vivo (si está adentro) cambia igual.
  document.addEventListener("ga-tema", (e) => {
    if (marco) marco.contentWindow.postMessage({ ga_tema: e.detail.tema }, VIVO);
    else if (modo === "fuera") pintar();
  });
  setInterval(tic, 1000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && modo !== "dentro") probar();
  });
  let tr = 0;
  window.addEventListener("resize", () => {
    clearTimeout(tr);
    tr = setTimeout(() => modo === "fuera" && pintar(), 150);
  });

  pedir(`estado.json?t=${Date.now()}`).then((d) => {
    if (d && d.v === 1) publicado = d;
  }).catch(() => {}).finally(() => {
    if (modo !== "dentro") pintar();
  });
  if (visto) pintar();
  probar();
})();
