/* AutoBot: asistente virtual de AutoLab.
   Responde con reglas fijas (sin IA): solo usa datos que ya están en la página. */
(function () {
  "use strict";

  const WA = "524522527996";
  const TEL = "452 252 7996";
  const MAIL = "autolabservices05@gmail.com";
  const MAPS = "https://maps.app.goo.gl/LSQ18dvemBLJVxm18";

  const A_CITA = { label: "Ir al formulario de cita", href: "#citas" };
  const A_WA = { label: "WhatsApp", href: "https://wa.me/" + WA };
  const A_TEL = { label: "Llamar", href: "tel:4522527996" };
  const A_MAPS = { label: "Abrir en Google Maps", href: MAPS };
  const A_SERV = { label: "Ver servicios", href: "#servicios" };

  /* ---------- Dibujo del robot (blanco, gris y rojo) ---------- */
  const TEMPLATE = `
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <symbol id="bot-head" viewBox="0 0 100 80">
      <rect x="4" y="5" width="92" height="66" rx="13" fill="#f2f2f2"/>
      <path d="M5 56Q5 71 20 71H80Q95 71 95 56Z" fill="#d4d4d4"/>
      <rect x="4" y="5" width="92" height="66" rx="13" fill="none" stroke="#1a1a1a" stroke-width="2.4"/>
      <rect x="56" y="9" width="18" height="3.5" rx="1.7" fill="#bdbdbd"/>
      <rect x="11" y="14" width="58" height="46" rx="9" fill="#2e2e2e" stroke="#1a1a1a" stroke-width="2"/>
      <path d="M17 21Q30 17 50 18" stroke="#575757" stroke-width="2" fill="none" stroke-linecap="round"/>
      <circle cx="17" cy="20" r="2.4" fill="#9B1C24" stroke="#1a1a1a" stroke-width="1"/>
      <circle cx="63" cy="20" r="2.4" fill="#9B1C24" stroke="#1a1a1a" stroke-width="1"/>
      <circle cx="17" cy="54" r="2.4" fill="#9B1C24" stroke="#1a1a1a" stroke-width="1"/>
      <circle cx="63" cy="54" r="2.4" fill="#9B1C24" stroke="#1a1a1a" stroke-width="1"/>
      <ellipse cx="31" cy="35" rx="5" ry="6.5" fill="#fff"/>
      <ellipse cx="49" cy="35" rx="5" ry="6.5" fill="#fff"/>
      <path d="M37 46q3 3 6 0" stroke="#cfcfcf" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <circle cx="82" cy="36" r="10" fill="#d4d4d4" stroke="#1a1a1a" stroke-width="2"/>
      <circle cx="82" cy="36" r="7" fill="#f2f2f2" stroke="#9B1C24" stroke-width="3"/>
      <circle cx="82" cy="36" r="3.4" fill="#9a9a9a" stroke="#1a1a1a" stroke-width="1"/>
    </symbol>
    <symbol id="bot-full" viewBox="0 0 100 140">
      <ellipse cx="50" cy="134" rx="34" ry="4" fill="#000" opacity=".35"/>
      <g stroke="#1a1a1a" stroke-width="2" stroke-linejoin="round">
        <rect x="31" y="100" width="15" height="24" rx="4" fill="#6b6b6b"/>
        <rect x="54" y="100" width="15" height="24" rx="4" fill="#6b6b6b"/>
        <rect x="27" y="122" width="22" height="9" rx="3" fill="#8a8a8a"/>
        <rect x="51" y="122" width="22" height="9" rx="3" fill="#8a8a8a"/>
        <rect x="30" y="96" width="17" height="14" rx="4" fill="#f2f2f2"/>
        <rect x="53" y="96" width="17" height="14" rx="4" fill="#f2f2f2"/>
        <rect x="12" y="68" width="13" height="28" rx="4" fill="#8a8a8a"/>
        <rect x="75" y="68" width="13" height="28" rx="4" fill="#8a8a8a"/>
        <circle cx="18.5" cy="98" r="6" fill="#4a4a4a"/>
        <circle cx="81.5" cy="98" r="6" fill="#4a4a4a"/>
        <rect x="35" y="92" width="30" height="9" rx="3" fill="#3a3a3a"/>
        <rect x="42" y="58" width="16" height="9" rx="2" fill="#3a3a3a"/>
        <rect x="28" y="64" width="44" height="30" rx="7" fill="#f2f2f2"/>
      </g>
      <path d="M29 84h42v3a6 6 0 0 1-6 6H35a6 6 0 0 1-6-6z" fill="#d4d4d4"/>
      <circle cx="18" cy="70" r="6.5" fill="#3a3a3a" stroke="#9B1C24" stroke-width="2.5"/>
      <circle cx="82" cy="70" r="6.5" fill="#3a3a3a" stroke="#9B1C24" stroke-width="2.5"/>
      <circle cx="38" cy="74" r="3" fill="#8a8a8a" stroke="#1a1a1a" stroke-width="1.2"/>
      <rect x="52" y="72" width="14" height="3.5" rx="1.7" fill="#9B1C24"/>
      <g transform="translate(10 0) scale(0.8)"><use href="#bot-head" width="100" height="80"/></g>
    </symbol>
  </defs>
</svg>

<div class="buddy-bubble" id="buddyBubble" role="status" hidden>
  <span class="buddy-texto" id="buddyTexto"></span>
  <button type="button" class="buddy-cerrar" id="buddyCerrar" aria-label="Cerrar mensaje">×</button>
</div>
<button type="button" id="botLauncher" class="bot-launcher" aria-label="Abrir asistente virtual AutoBot" aria-expanded="false" aria-controls="botPanel">
  <span class="buddy-tilt">
    <svg class="buddy-svg" viewBox="0 0 100 140" aria-hidden="true">
      <ellipse class="b-shadow" cx="50" cy="134" rx="30" ry="4" fill="#000" opacity=".35"/>
      <g class="b-bob">
        <g stroke="#1a1a1a" stroke-width="2" stroke-linejoin="round">
          <g class="b-leg b-leg-l"><rect x="31" y="100" width="15" height="24" rx="4" fill="#6b6b6b"/><rect x="27" y="122" width="22" height="9" rx="3" fill="#8a8a8a"/><rect x="30" y="96" width="17" height="14" rx="4" fill="#f2f2f2"/></g>
          <g class="b-leg b-leg-r"><rect x="54" y="100" width="15" height="24" rx="4" fill="#6b6b6b"/><rect x="51" y="122" width="22" height="9" rx="3" fill="#8a8a8a"/><rect x="53" y="96" width="17" height="14" rx="4" fill="#f2f2f2"/></g>
          <g class="b-arm b-arm-l"><rect x="12" y="68" width="13" height="28" rx="4" fill="#8a8a8a"/><circle cx="18.5" cy="98" r="6" fill="#4a4a4a"/></g>
          <g class="b-arm b-arm-r"><rect x="75" y="68" width="13" height="28" rx="4" fill="#8a8a8a"/><circle cx="81.5" cy="98" r="6" fill="#4a4a4a"/></g>
          <rect x="35" y="92" width="30" height="9" rx="3" fill="#3a3a3a"/>
          <rect x="42" y="58" width="16" height="9" rx="2" fill="#3a3a3a"/>
          <rect x="28" y="64" width="44" height="30" rx="7" fill="#f2f2f2"/>
        </g>
        <path d="M29 84h42v3a6 6 0 0 1-6 6H35a6 6 0 0 1-6-6z" fill="#d4d4d4"/>
        <circle cx="18" cy="70" r="6.5" fill="#3a3a3a" stroke="#9B1C24" stroke-width="2.5"/>
        <circle cx="82" cy="70" r="6.5" fill="#3a3a3a" stroke="#9B1C24" stroke-width="2.5"/>
        <circle cx="38" cy="74" r="3" fill="#8a8a8a" stroke="#1a1a1a" stroke-width="1.2"/>
        <rect class="b-led" x="52" y="72" width="14" height="3.5" rx="1.7" fill="#9B1C24"/>
        <g class="b-look"><g transform="translate(10 0) scale(0.8)">
        <rect x="4" y="5" width="92" height="66" rx="13" fill="#f2f2f2"/>
        <path d="M5 56Q5 71 20 71H80Q95 71 95 56Z" fill="#d4d4d4"/>
        <rect x="4" y="5" width="92" height="66" rx="13" fill="none" stroke="#1a1a1a" stroke-width="2.4"/>
        <rect x="56" y="9" width="18" height="3.5" rx="1.7" fill="#bdbdbd"/>
        <rect x="11" y="14" width="58" height="46" rx="9" fill="#2e2e2e" stroke="#1a1a1a" stroke-width="2"/>
        <path d="M17 21Q30 17 50 18" stroke="#575757" stroke-width="2" fill="none" stroke-linecap="round"/>
        <circle cx="17" cy="20" r="2.4" fill="#9B1C24" stroke="#1a1a1a" stroke-width="1"/>
        <circle cx="63" cy="20" r="2.4" fill="#9B1C24" stroke="#1a1a1a" stroke-width="1"/>
        <circle cx="17" cy="54" r="2.4" fill="#9B1C24" stroke="#1a1a1a" stroke-width="1"/>
        <circle cx="63" cy="54" r="2.4" fill="#9B1C24" stroke="#1a1a1a" stroke-width="1"/>
        <g class="b-eyes"><ellipse class="b-eye" cx="31" cy="35" rx="5" ry="6.5" fill="#fff"/><ellipse class="b-eye" cx="49" cy="35" rx="5" ry="6.5" fill="#fff"/></g>
        <path class="b-mouth" d="M37 46q3 3 6 0" stroke="#cfcfcf" stroke-width="1.6" fill="none" stroke-linecap="round"/>
        <circle cx="82" cy="36" r="10" fill="#d4d4d4" stroke="#1a1a1a" stroke-width="2"/>
        <circle cx="82" cy="36" r="7" fill="#f2f2f2" stroke="#9B1C24" stroke-width="3"/>
        <circle class="b-ear" cx="82" cy="36" r="3.4" fill="#9a9a9a" stroke="#1a1a1a" stroke-width="1"/>
      </g></g>
      </g>
    </svg>
  </span>
</button>

<section id="botPanel" class="bot-panel" role="dialog" aria-label="AutoBot, asistente virtual de AutoLab" hidden>
  <header class="bot-head">
    <svg class="bot-avatar" viewBox="0 0 100 80" aria-hidden="true"><use href="#bot-head" width="100" height="80"/></svg>
    <div class="bot-title"><strong>AutoBot</strong><span>Asistente virtual de AutoLab</span></div>
    <button type="button" id="botClose" class="bot-close" aria-label="Cerrar asistente">&times;</button>
  </header>
  <div id="botLog" class="bot-log" aria-live="polite"></div>
  <div id="botChips" class="bot-chips"></div>
  <form id="botForm" class="bot-form" autocomplete="off">
    <input type="text" id="botInput" maxlength="200" placeholder="Escribe tu duda..." aria-label="Escribe tu duda" />
    <button type="submit" class="btn btn-primary btn-sm">Enviar</button>
  </form>
  <p class="bot-note">Respuestas automáticas. El taller confirma las citas, precios y tiempos.</p>
</section>`;

  document.body.insertAdjacentHTML("beforeend", TEMPLATE);

  const launcher = document.getElementById("botLauncher");
  const panel = document.getElementById("botPanel");
  const closeBtn = document.getElementById("botClose");
  const log = document.getElementById("botLog");
  const chips = document.getElementById("botChips");
  const form = document.getElementById("botForm");
  const input = document.getElementById("botInput");

  /* ---------- Base de respuestas ---------- */
  const NO_DATO = "Ese dato lo confirma directamente el taller. Escríbenos o llámanos al " + TEL + ".";

  const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  const T = window.AUTOLAB_TALLER || {};
  const textoHorario = (T.horario || []).some(Boolean)
    ? "Nuestro horario:\n" + DIAS.map((d, i) => d + ": " + (T.horario[i] || "consultar")).join("\n")
    : "No tengo el horario cargado en este asistente. " + NO_DATO;
  const textoUbicacion = (T.direccion ? "Estamos en " + T.direccion + ", " + (T.ciudad || "") + ". " : (T.ciudad ? "Estamos en " + T.ciudad + ". " : ""))
    + "Puedes ver la ubicación exacta y trazar tu ruta en Google Maps.";

  const A_PRE = k => ({ label: { mantenimiento: "Agendar mantenimiento", diagnostico: "Agendar diagnóstico", frenos: "Agendar frenos y suspensión" }[k], href: "#citas", preset: k });

  const KB = [
    { k: ["qr", "etiqueta", "parasol", "escanear", "escaneo", "historial de mi auto", "historial de mi vehiculo"],
      a: "Cada vehículo que atendemos lleva una etiqueta con código QR para el parasol. Al escanearla con la cámara del celular ves los kilómetros, los trabajos realizados y el próximo cambio, sin instalar nada.", acts: [A_CITA] },
    { k: ["proximo cambio", "proximo servicio", "cuando me toca", "cada cuanto"],
      a: "En la etiqueta QR de tu parasol y en “Mi cuenta” aparece tu próximo cambio en kilómetros y fecha. Normalmente es cada 10,000 km o 6 meses, lo que ocurra primero, según tu aceite y tu manual.", acts: [A_CITA] },
    { k: ["probar", "prueba", "demo", "demostracion"],
      a: "Puedes probar el sistema con datos ficticios desde el panel de inicio de sesión de la portada: “Probar como taller” o “Probar como cliente”. Nada de lo que hagas ahí afecta datos reales.", acts: [{ label: "Ir a la portada", href: "#inicio" }] },
    { k: ["datos necesito", "que datos", "que necesito", "requisitos", "como lleno", "llenar"],
      a: "Para pedir tu cita necesitas:\n• Tu nombre y teléfono.\n• Marca, modelo y año del vehículo.\n• El servicio, la fecha y la hora que prefieres.\nPlacas, kilometraje y síntomas son opcionales, pero ayudan al taller a preparar tu servicio.", acts: [A_CITA] },
    { k: ["crear expediente", "nuevo expediente", "expediente nuevo"],
      a: "En “Nuevo expediente” captura cliente, teléfono, vehículo, año y placas, elige el estado y describe el diagnóstico. Pulsa “Guardar expediente” y aparece en la lista, donde puedes buscarlo por cliente, auto o placas.", acts: [{ label: "Ir al panel", href: "#panel" }] },
    { k: ["guardar una cita", "guardar cita", "agenda del taller"],
      a: "Cuando un cliente te mande su solicitud, llena el formulario de “Programa tu cita” con sus datos y pulsa “Guardar en agenda”. La cita aparece en “Agenda de citas”, ordenada por fecha.", acts: [A_CITA] },
    { k: ["cambiar estado", "estado del servicio"],
      a: "En cada expediente hay un selector de estado: En revisión, En reparación, Esperando refacción, Listo para entrega o Entregado. Al cambiarlo se guarda solo.", acts: [{ label: "Ir al panel", href: "#panel" }] },
    { k: ["hola", "buenas", "buenos dias", "buenas tardes", "buenas noches", "que tal"],
      a: "¡Hola! Soy AutoBot, el asistente de AutoLab. Puedo orientarte sobre servicios, citas, ubicación y contacto. ¿Qué necesitas?" },
    { k: ["gracias", "muchas gracias", "excelente", "perfecto"],
      a: "¡Con gusto! Si te surge otra duda, aquí estoy." },
    { k: ["humano", "persona", "asesor", "mecanico", "hablar con", "encargado", "alguien"],
      a: "Claro, puedes hablar directamente con el taller por WhatsApp o llamada al " + TEL + ".", acts: [A_WA, A_TEL] },
    { k: ["cuenta", "registrar", "registro", "contrasena", "login", "sesion", "usuario"],
      a: "Puedes crear tu cuenta de dos formas:\n• Al pedir tu cita, marca “Crear mi cuenta” en el formulario.\n• En el pie de la página, en “Iniciar sesión”, elige “Crear cuenta”.\nCon tu cuenta ves tus citas, y cuando el taller confirme tu cita, también el estado de tu vehículo. La cuenta es opcional: puedes pedir tu cita sin ella.", acts: [A_CITA] },
    { k: ["confirm", "confirmada", "confirmacion", "ya quedo", "quedo mi cita"],
      a: "Tu cita no queda confirmada al enviar el formulario. Queda confirmada hasta que el taller la revise y te mande la confirmación por WhatsApp o correo.", acts: [A_WA] },
    { k: ["cita", "agendar", "agenda", "reservar", "reserva", "apartar", "programar", "turno"],
      a: "Para agendar:\n1. Ve a “Programa tu cita”.\n2. Llena tus datos, el servicio, la fecha y la hora.\n3. Envía la solicitud por WhatsApp o por correo.\nEl taller la revisa y te manda la confirmación.", acts: [A_CITA, A_WA] },
    { k: ["servicio", "servicios", "hacen", "ofrecen", "trabajan", "reparan", "reparacion"],
      a: "Estos son nuestros servicios:\n• Mantenimiento preventivo: afinación mayor y menor, cambio de aceite, filtros y revisión de niveles.\n• Diagnóstico electrónico: escaneo para detectar fallas en motor, sensores y transmisión.\n• Frenos y suspensión: balatas, discos, amortiguadores y alineación.\nTambién puedes pedir una revisión general.", acts: [A_SERV, A_CITA] },
    { k: ["precio", "precios", "costo", "costos", "cuesta", "cuanto", "cotiz", "presupuesto", "tarifa"],
      a: "El costo depende de tu vehículo y del trabajo, así que no puedo darte precios aquí. Pide tu cotización por WhatsApp o llamada al " + TEL + ".", acts: [A_WA, A_TEL] },
    { k: ["horario", "abren", "abierto", "cierran", "atienden", "abierta"],
      a: textoHorario, acts: [A_WA, A_TEL] },
    { k: ["donde", "ubicacion", "direccion", "llegar", "mapa", "encuentran", "localizan", "ubicados"],
      a: textoUbicacion, acts: [A_MAPS] },
    { k: ["foto", "fotos", "instalaciones", "taller por dentro", "conocer"],
      a: "Puedes ver el taller en la sección “Conoce el taller”.", acts: [{ label: "Ver el taller", href: "#taller" }] },
    { k: ["opinion", "opiniones", "resena", "resenas", "recomiendan", "calificacion", "confiable"],
      a: "Puedes leer las reseñas de clientes en Google Maps, y si ya nos visitaste, dejar la tuya.", acts: [{ label: "Ver reseñas", href: MAPS }] },
    { k: ["telefono", "numero", "contacto", "contactar", "llamar", "whatsapp", "whats"],
      a: "Puedes contactarnos al " + TEL + ", por llamada o WhatsApp.", acts: [A_WA, A_TEL] },
    { k: ["correo", "email", "mail", "gmail"],
      a: "El correo del taller es " + MAIL + ". También puedes enviar tu solicitud de cita desde el formulario con el botón “Enviar por correo”.", acts: [A_CITA] },
    { k: ["aceite", "afinacion", "filtro", "filtros", "mantenimiento"],
      a: "El mantenimiento preventivo incluye afinación, cambio de aceite, filtros y revisión de niveles. Cada cuánto hacerlo depende de tu vehículo y del tipo de aceite; el manual del auto lo indica. Si tienes dudas, agenda una revisión.", acts: [A_PRE("mantenimiento"), A_CITA] },
    { k: ["freno", "frenos", "balata", "balatas", "disco", "discos", "suspension", "amortiguador", "amortiguadores", "alineacion", "rechina", "chirri"],
      a: "Revisamos y reemplazamos balatas, discos, amortiguadores y alineación. Si notas rechinidos al frenar, pedal blando, vibración o que el auto se jala, conviene revisarlo pronto. Solo el taller puede confirmar el diagnóstico.", acts: [A_PRE("frenos")] },
    { k: ["testigo", "check engine", "luz", "escaner", "scanner", "diagnostico", "falla", "fallas", "sensor", "computadora", "tablero"],
      a: "Con el escaneo computarizado detectamos fallas en motor, sensores y transmisión. Si se encendió un testigo en el tablero, agenda un diagnóstico y anota en los comentarios cuál es.", acts: [A_PRE("diagnostico")] },
    { k: ["ruido", "vibra", "vibracion", "golpeteo", "tiembla", "humo", "calienta", "sobrecalent"],
      a: "Para un ruido, vibración o humo, lo mejor es que lo revise el taller. Al agendar, descríbelo en “Comentarios adicionales” (cuándo ocurre y de dónde parece venir). Si hay humo o el motor se sobrecalienta, detén el auto con seguridad y llámanos.", acts: [A_CITA, A_TEL] },
    { k: ["expediente", "historial", "estado de mi", "listo mi", "ya esta mi", "mi carro", "mi auto"],
      a: "Cada vehículo tiene un expediente interno con su historial y estado del servicio. Para saber cómo va el tuyo, pregunta directamente al taller.", acts: [A_WA, A_TEL] },
    { k: ["pago", "pagar", "tarjeta", "efectivo", "factura", "garantia"],
      a: NO_DATO, acts: [A_WA, A_TEL] }
  ];

  const FALLBACK = {
    a: "No estoy seguro de haber entendido. Prueba con una de las opciones de abajo, o escribe al taller y te ayudan.",
    acts: [A_WA]
  };

  const QUICK = ["Agendar una cita", "Servicios", "Cotización", "Horario", "Ubicación", "Contacto"];

  function norm(s) {
    return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function findAnswer(text) {
    const t = " " + norm(text) + " ";
    let best = null, bestScore = 0;
    for (const e of KB) {
      let score = 0;
      for (const key of e.k) if (t.includes(key)) score++;
      if (score > bestScore) { best = e; bestScore = score; }
    }
    return best || FALLBACK;
  }

  /* ---------- Interfaz ---------- */
  function addMsg(text, who, acts) {
    const el = document.createElement("div");
    el.className = "bot-msg " + who;
    el.textContent = text;
    if (acts && acts.length) {
      const wrap = document.createElement("div");
      wrap.className = "bot-acts";
      for (const a of acts) {
        const link = document.createElement("a");
        link.textContent = a.label;
        link.href = a.href;
        if (a.preset) {
          link.addEventListener("click", ev => {
            ev.preventDefault();
            setOpen(false);
            if (window.autolabPreset) window.autolabPreset(a.preset);
          });
        } else if (a.href.startsWith("#")) link.addEventListener("click", () => setOpen(false));
        else if (a.href.startsWith("http")) { link.target = "_blank"; link.rel = "noopener noreferrer"; }
        wrap.appendChild(link);
      }
      el.appendChild(wrap);
    }
    log.appendChild(el);
    while (log.children.length > 60) log.removeChild(log.firstChild);
    log.scrollTop = log.scrollHeight;
  }

  let lastSend = 0;
  function ask(text) {
    const q = text.trim().slice(0, 200);
    if (!q) return;
    const now = Date.now();
    if (now - lastSend < 600) return;
    lastSend = now;
    addMsg(q, "user");
    setTimeout(() => {
      const r = findAnswer(q);
      addMsg(r.a, "bot", r.acts);
    }, 350);
  }

  const CTX = {
    inicio: { hint: "¡Hola! Soy AutoBot. Dame clic si necesitas ayuda.",
      saludo: "¿En qué te ayudo? Puedo orientarte sobre servicios, citas, ubicación y contacto.", chips: QUICK },
    servicios: { hint: "¿Buscas un servicio? Te dejo la cita lista.",
      saludo: "Estás viendo los servicios. Dime cuál te interesa y te dejo el formulario de cita prellenado.", chips: ["Mantenimiento", "Diagnóstico", "Frenos", "Precios"] },
    taller: { hint: "Así trabajamos en el taller.",
      saludo: "Estas son nuestras instalaciones. ¿Quieres saber cómo llegar o agendar una visita?", chips: ["Ubicación", "Horario", "Agendar una cita"] },
    citas: { hint: "¿Te ayudo a llenar tu cita?",
      saludo: "Te ayudo con tu cita: llena tus datos, el servicio, la fecha y la hora, y envíala por WhatsApp o correo.", chips: ["¿Qué datos necesito?", "¿Se confirma al enviar?", "Precios", "Hablar con el taller"] },
    opiniones: { hint: "¿Ya nos visitaste? Cuéntanos.",
      saludo: "Puedes leer las reseñas de otros clientes en Google y dejar la tuya.", chips: ["Ver reseñas", "Agendar una cita"] },
    ubicacion: { hint: "¿Cómo llegar? Te ayudo.",
      saludo: "Aquí tienes cómo encontrarnos y contactarnos.", chips: ["Cómo llegar", "Horario", "Llamar", "WhatsApp"] },
    panel: { hint: "Te explico cómo usar el panel.",
      saludo: "Estás en el panel del taller. ¿Qué quieres hacer?", chips: ["Crear expediente", "Etiqueta QR", "Guardar una cita", "Cambiar estado"] }
  };
  let seccion = "inicio";
  let ctxSaludado = null;

  function buildChips(lista) {
    chips.textContent = "";
    for (const label of lista || QUICK) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bot-chip";
      b.textContent = label;
      b.addEventListener("click", () => ask(label));
      chips.appendChild(b);
    }
  }

  let started = false;
  function setOpen(open) {
    panel.hidden = !open;
    launcher.setAttribute("aria-expanded", String(open));
    if (open) {
      if (!started) {
        started = true;
        const hero = document.createElement("div");
        hero.className = "bot-hero";
        hero.innerHTML = '<svg viewBox="0 0 100 140" aria-hidden="true"><use href="#bot-full" width="100" height="140"/></svg>';
        log.appendChild(hero);
        addMsg("¡Hola! Soy AutoBot, el asistente virtual de AutoLab. Respondo dudas sobre servicios, citas, ubicación y contacto.", "bot");
      }
      if (ctxSaludado !== seccion) {
        ctxSaludado = seccion;
        const c = CTX[seccion] || CTX.inicio;
        if (seccion !== "inicio" || log.children.length > 2) addMsg(c.saludo, "bot");
        buildChips(c.chips);
      }
      input.focus();
    }
  }

  launcher.addEventListener("click", () => setOpen(panel.hidden));

  /* ---------- AutoBot compacto: fijo en la esquina, nunca tapa el contenido ----------
     El globo solo aparece al pasar el mouse, al enfocar el botón o al tocar el ícono de ayuda,
     y siempre se puede cerrar con ×. */
  const bubble = document.getElementById("buddyBubble");
  const bubbleTxt = document.getElementById("buddyTexto");
  const fino = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const clamp = (v, a, z) => Math.max(a, Math.min(z, v));
  let silenciado = false, burbujaT = 0;
  requestAnimationFrame(() => launcher.classList.add("listo"));

  function textoSeccion() { return (CTX[seccion] || CTX.inicio).hint; }
  function mostrarGlobo(texto) {
    if (!panel.hidden || silenciado) return;
    bubbleTxt.textContent = texto || textoSeccion();
    bubble.hidden = false;
    requestAnimationFrame(() => bubble.classList.add("show"));
    clearTimeout(burbujaT);
  }
  function ocultarGlobo(demora) {
    clearTimeout(burbujaT);
    burbujaT = setTimeout(() => {
      bubble.classList.remove("show");
      setTimeout(() => { if (!bubble.classList.contains("show")) bubble.hidden = true; }, 350);
    }, demora || 0);
  }
  function gesto(clase, ms) {
    launcher.classList.remove(clase); void launcher.offsetWidth;
    launcher.classList.add(clase);
    setTimeout(() => launcher.classList.remove(clase), ms || 900);
  }
  // Sustituye los avisos automáticos: ahora solo hace un gesto, sin globo encima del contenido
  function decir() { gesto("brinca", 700); }

  if (fino) {
    launcher.addEventListener("mouseenter", () => mostrarGlobo());
    launcher.addEventListener("mouseleave", () => ocultarGlobo(450));
    bubble.addEventListener("mouseenter", () => clearTimeout(burbujaT));
    bubble.addEventListener("mouseleave", () => ocultarGlobo(300));
    // Los ojos miran hacia el cursor
    document.addEventListener("pointermove", ev => {
      const r = launcher.getBoundingClientRect();
      launcher.style.setProperty("--lx", clamp((ev.clientX - (r.left + r.width / 2)) / 260, -1, 1).toFixed(2));
      launcher.style.setProperty("--ly", clamp((ev.clientY - (r.top + r.height * 0.3)) / 260, -1, 1).toFixed(2));
    }, { passive: true });
  }
  launcher.addEventListener("focus", () => { if (launcher.matches(":focus-visible")) mostrarGlobo(); });
  launcher.addEventListener("blur", () => ocultarGlobo(200));
  document.getElementById("buddyCerrar").addEventListener("click", ev => {
    ev.stopPropagation();
    silenciado = true;               // no vuelve a salir en esta visita
    ocultarGlobo(0);
  });

  // Sección en la que está el visitante → ayuda personalizada al abrir el chat
  const zonas = ["servicios", "taller", "citas", "opiniones", "ubicacion", "panel"].map(id => document.getElementById(id)).filter(Boolean);
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(entradas => {
      for (const e of entradas) if (e.isIntersecting) seccion = e.target.id;
    }, { rootMargin: "-45% 0px -50% 0px" });
    zonas.forEach(z => io.observe(z));
    const hero = document.querySelector(".hero");
    if (hero) new IntersectionObserver(([e]) => { if (e.isIntersecting) seccion = "inicio"; }, { threshold: 0.5 }).observe(hero);
  }
  setTimeout(() => gesto("saluda", 1300), 1400);

  addEventListener("autolab:preset", () => gesto("saluda", 1200));
  launcher.addEventListener("click", () => { ocultarGlobo(0); gesto("brinca", 700); });

  // En celular, el botón se oculta mientras el cliente escribe en un formulario de la página
  document.addEventListener("focusin", ev => {
    if (ev.target.matches("input, textarea, select") && !panel.contains(ev.target)) document.body.classList.add("escribiendo");
  });
  document.addEventListener("focusout", () => document.body.classList.remove("escribiendo"));
  closeBtn.addEventListener("click", () => { setOpen(false); launcher.focus(); });
  document.addEventListener("keydown", ev => {
    if (ev.key === "Escape" && !panel.hidden) { setOpen(false); launcher.focus(); }
  });
  form.addEventListener("submit", ev => {
    ev.preventDefault();
    const v = input.value;
    input.value = "";
    ask(v);
  });
})();
