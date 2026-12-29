/* =====================================================================
   AutoLab · Interacciones del rediseño cinematográfico
   - Parallax de la palabra gigante "AUTOLAB" de la portada
   - Botón con brillo magnético
   - Borde luminoso que sigue al cursor en tarjetas (spotlight)
   - Secciones que se revelan como escenas (clip-path + IntersectionObserver)
   Todo respeta prefers-reduced-motion y no toca la lógica de la app.
   ===================================================================== */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fino = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- 1. Parallax de la palabra de fondo ---------- */
  const palabra = document.getElementById("heroPalabra");
  const hero = document.getElementById("inicio");
  if (palabra && hero && !reduce) {
    let pendiente = false, mx = 0, my = 0;
    const pintar = () => {
      pendiente = false;
      const alto = hero.offsetHeight || innerHeight;
      const y = Math.min(scrollY, alto * 1.2);
      const p = y / alto;   // 0 → arriba; 1 → la portada salió de la pantalla
      palabra.style.transform =
        `translate3d(${(mx * -18).toFixed(1)}px, ${(y * 0.42 + my * -12).toFixed(1)}px, 0) scale(${(1 + p * 0.12).toFixed(3)})`;
      palabra.style.opacity = String(Math.max(0, 1 - p * 1.1).toFixed(3));
    };
    const pedir = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(pintar); } };
    addEventListener("scroll", pedir, { passive: true });
    addEventListener("resize", pedir);
    if (fino) {
      hero.addEventListener("pointermove", ev => {
        mx = ev.clientX / innerWidth - 0.5;
        my = ev.clientY / innerHeight - 0.5;
        pedir();
      }, { passive: true });
    }
    // La animación de entrada usa transform: el parallax empieza al terminar
    palabra.addEventListener("animationend", () => { palabra.style.animation = "none"; pintar(); }, { once: true });
  }

  /* ---------- 2. Botón magnético ---------- */
  if (fino && !reduce) {
    document.querySelectorAll(".btn-magnetico").forEach(btn => {
      btn.addEventListener("pointermove", ev => {
        const r = btn.getBoundingClientRect();
        const x = ev.clientX - r.left, y = ev.clientY - r.top;
        btn.style.setProperty("--bx", x + "px");
        btn.style.setProperty("--by", y + "px");
        btn.style.transform = `translate(${((x - r.width / 2) * 0.22).toFixed(1)}px, ${((y - r.height / 2) * 0.32).toFixed(1)}px)`;
      });
      btn.addEventListener("pointerleave", () => { btn.style.transform = ""; });
    });
  }

  /* ---------- 3. Spotlight: el borde se ilumina donde está el cursor ---------- */
  if (fino) {
    let activa = null;
    document.addEventListener("pointermove", ev => {
      const t = ev.target.closest && ev.target.closest(".card, .photo");
      if (t !== activa) {
        if (activa) activa.classList.remove("luz");
        activa = t;
        if (t) t.classList.add("luz");
      }
      if (t) {
        const r = t.getBoundingClientRect();
        t.style.setProperty("--mx", (ev.clientX - r.left).toFixed(0) + "px");
        t.style.setProperty("--my", (ev.clientY - r.top).toFixed(0) + "px");
      }
    }, { passive: true });
    document.addEventListener("pointerleave", () => { if (activa) activa.classList.remove("luz"); activa = null; });
  }

  /* ---------- 4. Cada bloque entra como una escena nueva ---------- */
  // "Cómo funciona" queda fuera: su escena es pegajosa (sticky) y ya tiene su propio storytelling
  const escenas = ["servicios", "taller", "citas", "opiniones", "ubicacion"]
    .map(id => document.getElementById(id)).filter(Boolean);
  if (!reduce && "IntersectionObserver" in window) {
    escenas.forEach(el => {
      // Si ya está a la vista al cargar (p. ej. al abrir con #citas), no se oculta
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.9 && r.bottom > 0) return;
      el.classList.add("escena");
    });
    const io = new IntersectionObserver(entradas => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        const el = e.target;
        el.classList.add("en-escena");
        io.unobserve(el);
        // Al terminar se quita el recorte: así no afecta a sticky, menús ni diálogos
        setTimeout(() => el.classList.add("fija"), 1400);
      }
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.04 });
    escenas.forEach(el => { if (el.classList.contains("escena")) io.observe(el); });
    // Si alguien salta con un enlace (#citas), la escena se muestra de inmediato
    addEventListener("hashchange", () => {
      const el = document.getElementById(location.hash.slice(1));
      if (el && el.classList.contains("escena")) el.classList.add("en-escena", "fija");
    });
    document.addEventListener("click", ev => {
      const a = ev.target.closest && ev.target.closest('a[href^="#"]');
      const el = a && document.getElementById(a.getAttribute("href").slice(1));
      if (el && el.classList.contains("escena")) el.classList.add("en-escena");
    });
  }
})();

/* ---------- 5. Escena 3D "El ensamble": se carga solo al acercarse ---------- */
(function () {
  const sec = document.getElementById("ensamble");
  if (!sec) return;
  const pruebaGL = () => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; } };
  if (!pruebaGL()) { sec.classList.add("ens-error"); return; }
  let cargado = false;
  const cargar = () => {
    if (cargado) return; cargado = true;
    import("/ensamble.js?v=d6").catch(err => { console.warn("Ensamble 3D no disponible:", err); sec.classList.add("ens-error"); });
  };
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { cargar(); io.disconnect(); } }, { rootMargin: "120% 0px" });
    io.observe(sec);
  } else cargar();
})();
