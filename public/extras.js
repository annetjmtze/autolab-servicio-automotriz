/* AutoLab · funciones del taller y del cliente (cotización, fotos, recibo, finanzas,
   recordatorios, escáner QR, calendario y cupo de agenda).
   Usa las funciones globales de index.html: expedientes, citas, stores, api, llamarApi,
   esc, plural, fmtFecha, showToast, renderExpedientes, renderResumen. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const dinero = n => (Number(n) || 0).toLocaleString("es-MX", { style: "currency", currency: "MXN" });
  const km = v => v ? Number(v).toLocaleString("es-MX") + " km" : "";
  const hoyISO = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const sumarDias = (iso, n) => { const [y, m, d] = iso.split("-").map(Number); const f = new Date(y, m - 1, d + n); return f.getFullYear() + "-" + String(f.getMonth() + 1).padStart(2, "0") + "-" + String(f.getDate()).padStart(2, "0"); };
  const lunesDe = iso => { const [y, m, d] = iso.split("-").map(Number); const f = new Date(y, m - 1, d); return sumarDias(iso, -((f.getDay() + 6) % 7)); };
  const telWA = t => { const d = String(t || "").replace(/\D/g, "").slice(-10); return d.length === 10 ? "52" + d : ""; };
  const GARANTIA = "Garantía: 30 días o 1,000 km en mano de obra. Refacciones según la garantía del fabricante.";
  const hayServidor = () => typeof api !== "undefined" && api;

  function dialogo(id, titulo, cuerpo, ancho) {
    let d = $(id);
    if (!d) { d = document.createElement("dialog"); d.id = id; d.className = "acceso ancho"; document.body.appendChild(d); }
    if (ancho) d.style.width = ancho;
    d.innerHTML = `<h3>${titulo}</h3>${cuerpo}`;
    return d;
  }
  const svgQr = texto => {
    if (typeof qrcode !== "function") return "";
    const q = qrcode(0, "M"); q.addData(texto); q.make();
    return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  };

  /* =================== Tarjeta de expediente (panel) =================== */
  window.extrasTarjeta = function (e) {
    if (!hayServidor()) return "";
    const c = e.cotizacion;
    if (!c || !c.items || !c.items.length) return "";
    const total = c.items.reduce((a, x) => a + (Number(x.precio) || 0), 0);
    const aprob = c.items.filter(x => x.decision === "aprobado").reduce((a, x) => a + (Number(x.precio) || 0), 0);
    const estado = c.estado === "respondida" ? `<b style="color:#4ade80">Cliente respondió</b> · aprobado ${esc(dinero(aprob))} de ${esc(dinero(total))}`
      : c.estado === "enviada" ? `<b style="color:#fbbf24">Esperando respuesta del cliente</b> · ${esc(dinero(total))}`
      : `Cotización en borrador · ${esc(dinero(total))}`;
    const rech = c.items.filter(x => x.decision === "rechazado");
    return `<div class="serv-resumen"><span>${estado}</span>${c.nota ? `<span class="record-meta">Nota del cliente: “${esc(c.nota)}”</span>` : ""}${rech.length ? `<span class="record-meta">Rechazó: ${rech.map(x => esc(x.concepto)).join(", ")}</span>` : ""}</div>`;
  };
  window.extrasBotones = function (e) {
    if (!hayServidor()) return "";
    return `<button type="button" class="btn btn-outline btn-sm" data-action="cotizacion">Cotización</button>
      <button type="button" class="btn btn-outline btn-sm" data-action="recibo">Recibo</button>`;
  };
  window.extrasFotos = function (e, sv) {
    if (!hayServidor()) return "";
    const fotos = (sv.fotos || []).map(f => `<span class="mini-foto"><a href="/fotos/${esc(f)}.jpg" target="_blank" rel="noopener"><img src="/fotos/${esc(f)}.jpg" alt="Foto del servicio" loading="lazy" /></a><button type="button" data-action="borrarFoto" data-sid="${esc(sv.id)}" data-fid="${esc(f)}" aria-label="Quitar foto">×</button></span>`).join("");
    const agregar = (sv.fotos || []).length < 3 ? `<label class="btn btn-outline btn-sm agregar-foto">+ Foto<input type="file" accept="image/*" capture="environment" data-action="subirFoto" data-sid="${esc(sv.id)}" hidden /></label>` : "";
    return `<div class="fotos-serv">${fotos}${agregar}</div>`;
  };

  /* Reducir la foto en el navegador antes de subirla (máx. 1280 px, JPEG) */
  function comprimir(archivo) {
    return new Promise((ok, mal) => {
      const img = new Image();
      img.onload = () => {
        const max = 1280, k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        let q = 0.82, url = c.toDataURL("image/jpeg", q);
        while (url.length > 1.9e6 && q > 0.4) { q -= 0.12; url = c.toDataURL("image/jpeg", q); }
        ok(url);
      };
      img.onerror = () => mal(new Error("No se pudo leer la imagen"));
      img.src = URL.createObjectURL(archivo);
    });
  }

  /* =================== Cotización (editor del taller) =================== */
  function abrirCotizacion(e) {
    const c = e.cotizacion || { items: [] };
    const filas = (c.items.length ? c.items : [{ concepto: "", tipo: "Mano de obra", precio: "" }]);
    const fila = x => `<div class="cot-fila" data-id="${esc(x.id || "")}">
        <input type="text" class="cot-concepto" maxlength="120" placeholder="Concepto (ej. Balatas delanteras)" value="${esc(x.concepto || "")}" aria-label="Concepto" />
        <select class="cot-tipo" aria-label="Tipo"><option${x.tipo === "Mano de obra" ? " selected" : ""}>Mano de obra</option><option${x.tipo === "Refacción" ? " selected" : ""}>Refacción</option></select>
        <input type="text" class="cot-precio" inputmode="decimal" placeholder="$0" value="${esc(x.precio === "" || x.precio == null ? "" : x.precio)}" aria-label="Precio" />
        ${x.decision && x.decision !== "pendiente" ? `<span class="cot-dec ${esc(x.decision)}">${x.decision === "aprobado" ? "✓" : "✕"}</span>` : '<span class="cot-dec"></span>'}
        <button type="button" class="link-btn cot-quitar" aria-label="Quitar concepto">quitar</button>
      </div>`;
    const d = dialogo("dlgCot", "Cotización · " + esc(e.vehiculo) + " " + esc(e.anio), `
      <p>Agrega los conceptos y precios estimados. El cliente aprobará o rechazará cada uno antes de que empiecen el trabajo o compren refacciones.</p>
      <div id="cotFilas" class="cot-filas">${filas.map(fila).join("")}</div>
      <button type="button" class="btn btn-outline btn-sm" id="cotAgregar" style="margin-top: 8px;">+ Agregar concepto</button>
      <div class="cot-total">Total estimado: <b id="cotTotal">$0</b></div>
      <p id="cotError" class="acceso-error" role="alert" hidden></p>
      <div class="btn-group" style="justify-content: flex-end; margin-top: 14px;">
        <button type="button" class="btn btn-outline" id="cotCerrar">Cerrar</button>
        <button type="button" class="btn btn-outline" id="cotGuardar">Guardar borrador</button>
        <a class="btn btn-primary" id="cotEnviar" href="#" target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a>
      </div>
      <p class="record-meta" id="cotNota" style="margin-top: 10px;"></p>`);
    const filasEl = $("cotFilas");
    const leer = () => [...filasEl.querySelectorAll(".cot-fila")].map(f => ({ id: f.dataset.id || undefined, concepto: f.querySelector(".cot-concepto").value.trim(), tipo: f.querySelector(".cot-tipo").value, precio: f.querySelector(".cot-precio").value })).filter(x => x.concepto);
    const total = () => { $("cotTotal").textContent = dinero(leer().reduce((a, x) => a + (Number(String(x.precio).replace(/[^\d.]/g, "")) || 0), 0)); };
    let guardada = !!(c.token && c.items && c.items.length);
    function prepararEnvio(token) {
      const url = location.origin + "/c/" + token;
      const tel = telWA(e.telefono);
      const msg = "Hola " + (e.cliente || "") + ", te saluda AutoLab Servicio Automotriz. Te compartimos la cotización de tu " + [e.vehiculo, e.anio].filter(Boolean).join(" ") + ": " + url + " Ahí puedes aprobar o rechazar cada concepto antes de que empecemos.";
      $("cotEnviar").href = tel ? "https://wa.me/" + tel + "?text=" + encodeURIComponent(msg) : "#";
      $("cotNota").textContent = tel ? "Enlace para el cliente: " + url : "El expediente no tiene teléfono a 10 dígitos; copia el enlace: " + url;
    }
    if (guardada) prepararEnvio(c.token);
    filasEl.addEventListener("input", () => { total(); guardada = false; });
    filasEl.addEventListener("click", ev => { if (ev.target.closest(".cot-quitar")) { ev.target.closest(".cot-fila").remove(); total(); guardada = false; } });
    $("cotAgregar").addEventListener("click", () => { filasEl.insertAdjacentHTML("beforeend", fila({ concepto: "", tipo: "Refacción", precio: "" })); filasEl.lastElementChild.querySelector("input").focus(); });
    $("cotCerrar").addEventListener("click", () => d.close());
    async function guardar() {
      const items = leer();
      if (!items.length) { $("cotError").textContent = "Agrega al menos un concepto."; $("cotError").hidden = false; return null; }
      $("cotError").hidden = true;
      const r = await llamarApi("PUT", "/api/expedientes/" + encodeURIComponent(e.id) + "/cotizacion", { items });
      Object.assign(e, r); guardada = true; prepararEnvio(r.cotizacion.token);
      [...filasEl.querySelectorAll(".cot-fila")].forEach((f, i) => { if (r.cotizacion.items[i]) f.dataset.id = r.cotizacion.items[i].id; });
      return r;
    }
    $("cotGuardar").addEventListener("click", async () => { try { if (await guardar()) { showToast("Cotización guardada"); stores.exp.recargar(); } } catch (er) { showToast(er.message); } });
    $("cotEnviar").addEventListener("click", async ev => {
      if (!guardada || $("cotEnviar").getAttribute("href") === "#") {
        ev.preventDefault();
        try { if (await guardar()) showToast("Listo. Ahora pulsa otra vez “Enviar por WhatsApp”."); } catch (er) { showToast(er.message); }
        return;
      }
      try { await llamarApi("POST", "/api/expedientes/" + encodeURIComponent(e.id) + "/cotizacion/enviar"); d.close(); showToast("Cotización enviada. El vehículo quedó en “Cotización pendiente”."); stores.exp.recargar(); }
      catch (er) { showToast(er.message); }
    });
    total();
    d.showModal();
  }

  /* =================== Recibo / nota de remisión =================== */
  function abrirRecibo(e) {
    const c = e.cotizacion || { items: [] };
    const aprob = (c.items || []).filter(x => x.decision === "aprobado");
    const usar = aprob.length ? aprob : (c.items || []).filter(x => x.decision !== "rechazado");
    const sub = t => usar.filter(x => x.tipo === t).reduce((a, x) => a + (Number(x.precio) || 0), 0);
    const total0 = e.total ? Number(e.total) : usar.reduce((a, x) => a + (Number(x.precio) || 0), 0);
    const folio = "AL-" + String(e.id).slice(-6).toUpperCase();
    const ult = (e.servicios || [])[0];
    const html = (total, garantia) => `<div class="recibo">
        <div class="rc-cab"><div><h4>AUTO<i>LAB</i></h4><p>AutoLab Servicio Automotriz · Uruapan, Mich. · Tel. 452 252 7996</p></div><div class="rc-folio"><b>Nota de servicio</b><span>Folio ${esc(folio)}</span><span>${esc(fmtFecha(hoyISO()))}</span></div></div>
        <div class="rc-datos"><span><b>Cliente:</b> ${esc(e.cliente)}</span><span><b>Teléfono:</b> ${esc(e.telefono)}</span><span><b>Vehículo:</b> ${esc(e.vehiculo)} ${esc(e.anio)}</span><span><b>Placas:</b> ${esc(e.placas)}${e.vin ? " · VIN " + esc(e.vin) : ""}</span><span><b>Kilometraje:</b> ${esc(km(e.km) || "—")}</span>${ult && (ult.proximoKm || ult.proximaFecha) ? `<span><b>Próximo servicio:</b> ${esc([km(ult.proximoKm), ult.proximaFecha ? fmtFecha(ult.proximaFecha) : ""].filter(Boolean).join(" o "))}</span>` : ""}</div>
        <table class="rc-tabla"><thead><tr><th>Concepto</th><th>Tipo</th><th>Importe</th></tr></thead><tbody>
          ${usar.length ? usar.map(x => `<tr><td>${esc(x.concepto)}</td><td>${esc(x.tipo)}</td><td>${esc(dinero(x.precio))}</td></tr>`).join("") : `<tr><td colspan="3">${esc(e.notas || "Servicio realizado")}</td></tr>`}
        </tbody></table>
        <div class="rc-totales">${usar.length ? `<span>Mano de obra: ${esc(dinero(sub("Mano de obra")))}</span><span>Refacciones: ${esc(dinero(sub("Refacción")))}</span>` : ""}<b>Total: ${esc(dinero(total))}</b></div>
        <div class="rc-pie"><p>${esc(garantia)}</p>${e.qr ? `<div class="rc-qr">${svgQr(location.origin + "/v/" + e.qr)}<span>Historial de tu vehículo</span></div>` : ""}</div>
      </div>`;
    const d = dialogo("dlgRecibo", "Recibo de servicio", `
      <div class="form-row"><div><label for="rcTotal">Total cobrado</label><input type="text" id="rcTotal" inputmode="decimal" value="${esc(total0 || "")}" /></div>
      <div><label for="rcGarantia">Garantía</label><input type="text" id="rcGarantia" maxlength="200" value="${esc(e.garantia || GARANTIA)}" /></div></div>
      <div id="rcVista" class="rc-vista"></div>
      <div class="btn-group" style="justify-content: flex-end; margin-top: 14px;">
        <button type="button" class="btn btn-outline" id="rcCerrar">Cerrar</button>
        <button type="button" class="btn btn-primary" id="rcImprimir">Imprimir o guardar PDF</button>
      </div>`, "min(760px, calc(100vw - 24px))");
    const pintar = () => { $("rcVista").innerHTML = html(Number(String($("rcTotal").value).replace(/[^\d.]/g, "")) || 0, $("rcGarantia").value); };
    $("rcTotal").addEventListener("input", pintar); $("rcGarantia").addEventListener("input", pintar);
    $("rcCerrar").addEventListener("click", () => d.close());
    $("rcImprimir").addEventListener("click", async () => {
      try { await stores.exp.patch(e.id, { total: $("rcTotal").value, garantia: $("rcGarantia").value }); } catch (er) {}
      $("zonaImpresion").innerHTML = $("rcVista").innerHTML;
      d.close();
      setTimeout(() => window.print(), 60);
    });
    pintar();
    d.showModal();
  }

  /* =================== Acciones en la lista de expedientes =================== */
  document.addEventListener("click", ev => {
    const lista = ev.target.closest("#listaExpedientes");
    if (!lista) return;
    const item = ev.target.closest(".record-item");
    const e = item && expedientes.find(x => x.id === item.dataset.id);
    if (!e) return;
    if (ev.target.closest('[data-action="cotizacion"]')) abrirCotizacion(e);
    if (ev.target.closest('[data-action="recibo"]')) abrirRecibo(e);
    const bf = ev.target.closest('[data-action="borrarFoto"]');
    if (bf) {
      ev.preventDefault();
      if (!confirm("¿Quitar esta foto?")) return;
      llamarApi("DELETE", `/api/expedientes/${encodeURIComponent(e.id)}/servicios/${encodeURIComponent(bf.dataset.sid)}/fotos/${encodeURIComponent(bf.dataset.fid)}`)
        .then(() => stores.exp.recargar()).catch(er => showToast(er.message));
    }
  });
  document.addEventListener("change", async ev => {
    const inp = ev.target.closest('[data-action="subirFoto"]');
    if (!inp || !inp.files[0]) return;
    const item = inp.closest(".record-item");
    const e = item && expedientes.find(x => x.id === item.dataset.id);
    if (!e) return;
    showToast("Subiendo foto…");
    try {
      const imagen = await comprimir(inp.files[0]);
      await llamarApi("POST", `/api/expedientes/${encodeURIComponent(e.id)}/servicios/${encodeURIComponent(inp.dataset.sid)}/fotos`, { imagen });
      await stores.exp.recargar();
      showToast("Foto agregada al servicio");
    } catch (er) { showToast(er.message); }
    inp.value = "";
  });

  /* =================== Escáner QR interno (cámara) =================== */
  let flujo = null, buscando = false;
  function detenerCamara() { buscando = false; if (flujo) { flujo.getTracks().forEach(t => t.stop()); flujo = null; } }
  function abrirExpedientePorQr(texto) {
    const m = String(texto).match(/\/v\/([A-Za-z0-9_-]{16,40})/);
    const e = m && expedientes.find(x => x.qr === m[1]);
    if (!e) { showToast(m ? "Ese QR no corresponde a ningún expediente de este taller." : "No es una etiqueta de AutoLab."); return false; }
    $("buscarExpediente").value = e.placas || e.vehiculo || "";
    renderExpedientes();
    const tarjeta = document.querySelector(`#listaExpedientes .record-item[data-id="${CSS.escape(e.id)}"]`);
    if (tarjeta) { tarjeta.scrollIntoView({ behavior: "smooth", block: "center" }); tarjeta.classList.remove("toca"); void tarjeta.offsetWidth; tarjeta.classList.add("toca"); }
    setTimeout(() => { const b = tarjeta && tarjeta.querySelector('[data-action="servicio"]'); if (b) b.click(); }, 500);
    showToast("Expediente encontrado: " + e.vehiculo + " " + (e.placas || ""));
    return true;
  }
  async function abrirEscaner() {
    const d = dialogo("dlgEscaner", "Escanear etiqueta QR", `
      <p>Apunta la cámara al QR del parasol. Se abrirá el expediente para registrar el servicio.</p>
      <div class="escaner"><video id="escVideo" playsinline muted></video><div class="escaner-marco"></div></div>
      <p id="escEstado" class="record-meta" style="margin-top: 8px;">Activando la cámara…</p>
      <div class="btn-group" style="justify-content: flex-end; margin-top: 12px;">
        <label class="btn btn-outline" style="margin: 0; text-transform: none; letter-spacing: normal; font-size: 0.9rem; color: var(--text);">Usar una foto<input type="file" accept="image/*" capture="environment" id="escFoto" hidden /></label>
        <button type="button" class="btn btn-primary" id="escCerrar">Cerrar</button>
      </div>`);
    d.addEventListener("close", detenerCamara, { once: true });
    $("escCerrar").addEventListener("click", () => d.close());
    const leerCanvas = (fuente, w, h) => {
      const c = document.createElement("canvas"); const k = Math.min(1, 900 / Math.max(w, h));
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(fuente, 0, 0, c.width, c.height);
      const img = x.getImageData(0, 0, c.width, c.height);
      return typeof jsQR === "function" ? jsQR(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" }) : null;
    };
    $("escFoto").addEventListener("change", ev => {
      const f = ev.target.files[0]; if (!f) return;
      const img = new Image();
      img.onload = () => { const r = leerCanvas(img, img.naturalWidth, img.naturalHeight); URL.revokeObjectURL(img.src); if (r && abrirExpedientePorQr(r.data)) d.close(); else if (!r) $("escEstado").textContent = "No se encontró un QR en la foto. Intenta más cerca y con buena luz."; };
      img.src = URL.createObjectURL(f);
    });
    d.showModal();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $("escEstado").textContent = "Este navegador no permite usar la cámara aquí. Usa “Usar una foto”."; return; }
    try {
      flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      const v = $("escVideo"); v.srcObject = flujo; await v.play();
      $("escEstado").textContent = "Buscando un código QR…";
      buscando = true;
      const paso = () => {
        if (!buscando) return;
        if (v.readyState >= 2) {
          const r = leerCanvas(v, v.videoWidth, v.videoHeight);
          if (r && r.data) { if (abrirExpedientePorQr(r.data)) { d.close(); return; } }
        }
        setTimeout(() => requestAnimationFrame(paso), 120);
      };
      paso();
    } catch (er) { $("escEstado").textContent = "No se pudo usar la cámara (" + (er.name === "NotAllowedError" ? "permiso denegado" : er.message) + "). Usa “Usar una foto”."; }
  }
  function ponerBotonEscaner() {
    const busc = $("buscarExpediente");
    if (!busc || $("btnEscanear")) return;
    busc.placeholder = "Buscar por cliente, auto, placas o VIN...";
    const b = document.createElement("button");
    b.type = "button"; b.id = "btnEscanear"; b.className = "btn btn-outline btn-sm"; b.textContent = "Escanear QR";
    b.addEventListener("click", abrirEscaner);
    busc.insertAdjacentElement("afterend", b);
  }

  /* =================== Resumen: finanzas, recordatorios, cupo, respaldo =================== */
  let estadoNube = null;
  window.extrasResumen = function () {
    if (!hayServidor()) return;
    ponerBotonEscaner();
    let caja = $("extrasResumen");
    if (!caja) {
      const ancla = $("barrasEstados") && $("barrasEstados").closest(".grid-2");
      if (!ancla) return;
      caja = document.createElement("div"); caja.id = "extrasResumen"; caja.className = "extras-resumen";
      ancla.insertAdjacentElement("afterend", caja);
      cargarNube();
    }
    const hoy = hoyISO(), mes = hoy.slice(0, 7);
    const entregados = expedientes.filter(e => e.estado === "Entregado" && e.entregadoEn);
    const delMes = entregados.filter(e => String(e.entregadoEn).slice(0, 7) === mes);
    const ingresos = delMes.reduce((a, e) => a + (Number(e.total) || 0), 0);
    const conTotal = delMes.filter(e => Number(e.total) > 0);
    const ticket = conTotal.length ? ingresos / conTotal.length : 0;
    // Ingresos de las últimas 6 semanas
    const semanas = [];
    for (let k = 5; k >= 0; k--) { const l = lunesDe(sumarDias(hoy, -7 * k)); semanas.push({ l, n: entregados.filter(e => lunesDe(String(e.entregadoEn).slice(0, 10)) === l).reduce((a, e) => a + (Number(e.total) || 0), 0) }); }
    const maxS = Math.max(1, ...semanas.map(x => x.n));
    // Servicios más solicitados
    const cuenta = {};
    for (const c of citas) { const k = c.servicio || "Otro"; cuenta[k] = (cuenta[k] || 0) + 1; }
    const top = Object.entries(cuenta).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxT = Math.max(1, ...top.map(x => x[1]));
    // Recordatorios: próximo servicio en los próximos 30 días o vencido
    const lim = sumarDias(hoy, 30);
    const porVencer = expedientes.map(e => ({ e, u: (e.servicios || [])[0] })).filter(x => x.u && x.u.proximaFecha && x.u.proximaFecha <= lim && x.e.estado === "Entregado" || (x.u && x.u.proximaFecha && x.u.proximaFecha <= lim && !["En revisión", "Cotización pendiente", "En reparación", "Esperando refacción"].includes(x.e.estado)))
      .sort((a, b) => a.u.proximaFecha.localeCompare(b.u.proximaFecha));
    const msgRec = x => "Hola " + (x.e.cliente || "") + ", te saluda AutoLab Servicio Automotriz. A tu " + [x.e.vehiculo, x.e.anio].filter(Boolean).join(" ") + " le toca su próximo servicio" + (x.u.proximaFecha ? " el " + fmtFecha(x.u.proximaFecha) : "") + (x.u.proximoKm ? " o a los " + km(x.u.proximoKm) : "") + ". ¿Te agendamos una cita? Atendemos de 2:00 a 10:00 pm.";
    // Cupo de la agenda
    const lunesHoy = lunesDe(hoy), lunesSig = sumarDias(lunesHoy, 7);
    const activasSemana = l => citas.filter(c => ["Agendada", "Confirmada"].includes(c.estado || "Agendada") && c.fecha && lunesDe(c.fecha) === l).length;
    const CUPO = (window.autolabAgenda && window.autolabAgenda.cupoSemanal) || 5;

    caja.innerHTML = `
      <div class="card">
        <h3 style="margin-bottom: 12px;">Ingresos del mes</h3>
        <div class="stats" style="margin-bottom: 14px;">
          <div class="stat acento"><b>${esc(dinero(ingresos))}</b><span>Cobrado en ${esc(new Date().toLocaleDateString("es-MX", { month: "long" }))}</span></div>
          <div class="stat"><b>${esc(dinero(ticket))}</b><span>Ticket promedio</span></div>
          <div class="stat"><b>${delMes.length}</b><span>Vehículos entregados</span></div>
        </div>
        <p class="record-meta" style="margin-bottom: 8px;">Ingresos por semana</p>
        <div class="barras">${semanas.map(x => `<div class="barra"><span>${esc(fmtFecha(x.l).replace(/^\w+,\s*/, "").replace(/ de \d{4}$/, ""))}</span><div class="barra-pista"><i style="width:${(x.n / maxS * 100).toFixed(0)}%"></i></div><em style="width:auto">${esc(dinero(x.n).replace(".00", ""))}</em></div>`).join("")}</div>
      </div>
      <div class="card">
        <h3 style="margin-bottom: 12px;">Servicios más solicitados</h3>
        ${top.length ? `<div class="barras">${top.map(([k, n]) => `<div class="barra"><span>${esc(k)}</span><div class="barra-pista"><i style="width:${(n / maxT * 100).toFixed(0)}%"></i></div><em>${n}</em></div>`).join("")}</div>` : '<p class="record-meta">Aún no hay citas.</p>'}
        <h3 style="margin: 20px 0 8px;">Cupo de la agenda</h3>
        <p class="record-meta">Esta semana: <b style="color:var(--text)">${Math.max(0, CUPO - activasSemana(lunesHoy))} de ${CUPO}</b> lugares libres · Próxima semana: <b style="color:var(--text)">${Math.max(0, CUPO - activasSemana(lunesSig))} de ${CUPO}</b></p>
        <p class="record-meta">Horario para citas: ${esc((window.autolabAgenda && window.autolabAgenda.abre) || "14:00")} a ${esc((window.autolabAgenda && window.autolabAgenda.cierra) || "22:00")} h.</p>
      </div>
      <div class="card">
        <h3 style="margin-bottom: 6px;">Clientes por vencer su servicio</h3>
        <p class="record-meta" style="margin-bottom: 10px;">Próximo servicio en los siguientes 30 días o ya vencido.</p>
        ${porVencer.length ? porVencer.slice(0, 8).map(x => `<div class="proxima" data-id="${esc(x.e.id)}">
            <span><strong>${esc(x.e.cliente)}</strong> · ${esc(x.e.vehiculo)} ${esc(x.e.anio)}<br><span class="record-meta">${x.u.proximaFecha < hoy ? '<b style="color:#f87171">Vencido</b> el ' : "Vence el "}${esc(fmtFecha(x.u.proximaFecha))}${x.e.recordado ? " · avisado " + esc(fmtFecha(String(x.e.recordado).slice(0, 10))) : ""}</span></span>
            ${telWA(x.e.telefono) ? `<a class="btn btn-ok btn-sm" data-action="recordar" href="https://wa.me/${telWA(x.e.telefono)}?text=${encodeURIComponent(msgRec(x))}" target="_blank" rel="noopener noreferrer">Avisar</a>` : ""}
          </div>`).join("") : '<p class="record-meta">Nadie por vencer este mes.</p>'}
      </div>
      <div class="card" id="cajaNube">
        <h3 style="margin-bottom: 6px;">Respaldo en la nube</h3>
        <div id="nubeTexto" class="record-meta">${nubeHtml()}</div>
        <button type="button" class="btn btn-outline btn-sm" id="btnNube" style="margin-top: 10px;">Respaldar ahora</button>
      </div>`;
    $("btnNube").addEventListener("click", async () => {
      $("btnNube").disabled = true; $("btnNube").textContent = "Respaldando…";
      try { const r = await llamarApi("POST", "/api/respaldo/nube"); showToast(r.ok ? "Respaldo guardado en Supabase" : r.error); await cargarNube(); }
      catch (er) { showToast(er.message); }
      finally { if ($("btnNube")) { $("btnNube").disabled = false; $("btnNube").textContent = "Respaldar ahora"; } }
    });
  };
  function nubeHtml() {
    const n = estadoNube;
    if (!n) return "Revisando…";
    if (n.demo) return "En la prueba no se hacen respaldos reales.";
    if (!n.configurado) return "Aún no está configurado: faltan las variables SUPABASE_URL y SUPABASE_SERVICE_KEY en Railway. Mientras, usa “Descargar respaldo”.";
    return "Copia automática cada semana en Supabase (" + esc(n.bucket) + "). " + (n.ultimo ? "Último: " + esc(new Date(n.ultimo).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })) + "." : "Todavía no hay respaldos.") + (n.error ? ' <span style="color:#f87171">Último error: ' + esc(n.error) + "</span>" : "");
  }
  async function cargarNube() {
    try { estadoNube = await llamarApi("GET", "/api/respaldo/nube"); } catch (e) { estadoNube = null; }
    if ($("nubeTexto")) $("nubeTexto").innerHTML = nubeHtml();
  }
  document.addEventListener("click", ev => {
    const a = ev.target.closest('[data-action="recordar"]');
    if (!a) return;
    const id = a.closest(".proxima").dataset.id;
    stores.exp.patch(id, { recordado: new Date().toISOString() }).catch(() => {});
  });

  /* =================== Mi cuenta (cliente) =================== */
  window.extrasCuentaVehiculo = function (e) {
    const c = e.cotizacion;
    let cot = "";
    if (c && c.items && c.items.length) {
      const abierta = c.abierta && c.estado !== "respondida";
      cot = `<div class="cot-cliente" data-token="${esc(c.token)}">
        <b>Cotización del taller</b>
        ${c.items.map(x => `<div class="cot-item" data-id="${esc(x.id)}" data-precio="${esc(x.precio)}">
            <span>${esc(x.concepto)}<small>${esc(x.tipo)}</small></span><b>${esc(dinero(x.precio))}</b>
            ${abierta ? `<div class="cot-elegir"><button type="button" class="${x.decision === "aprobado" ? "on ok" : ""}" data-dec="aprobado">Aprobar</button><button type="button" class="${x.decision === "rechazado" ? "on no" : ""}" data-dec="rechazado">Rechazar</button></div>`
              : `<span class="cot-dec ${esc(x.decision)}">${x.decision === "aprobado" ? "Aprobado" : x.decision === "rechazado" ? "Rechazado" : "Pendiente"}</span>`}
          </div>`).join("")}
        <div class="cot-total">Total aprobado: <b class="cot-aprobado">${esc(dinero(c.aprobado))}</b> de ${esc(dinero(c.total))}</div>
        ${abierta ? '<button type="button" class="btn btn-primary btn-sm" data-action="responderCot">Enviar mi respuesta</button>' : c.estado === "respondida" ? '<span class="record-meta">Ya enviaste tu respuesta. ¡Gracias!</span>' : ""}
      </div>`;
    }
    return cot;
  };
  window.extrasFotosCliente = function (sv) {
    return (sv.fotos || []).length ? `<span class="fotos-serv">${sv.fotos.map(f => `<a class="mini-foto" href="/fotos/${esc(f)}.jpg" target="_blank" rel="noopener"><img src="/fotos/${esc(f)}.jpg" alt="Foto del servicio" loading="lazy" /></a>`).join("")}</span>` : "";
  };
  const fechaCal = (f, h, mas) => { const [y, m, d] = f.split("-").map(Number); const [hh, mm] = h.split(":").map(Number); const t = new Date(y, m - 1, d, hh + (mas || 0), mm); return t.getFullYear() + String(t.getMonth() + 1).padStart(2, "0") + String(t.getDate()).padStart(2, "0") + "T" + String(t.getHours()).padStart(2, "0") + String(t.getMinutes()).padStart(2, "0") + "00"; };
  window.extrasCuentaCita = function (c) {
    let html = "";
    if (c.estado === "Confirmada" && c.fecha && c.hora) {
      const titulo = "Cita en AutoLab: " + (c.servicio || "servicio");
      const g = "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(titulo) + "&dates=" + fechaCal(c.fecha, c.hora) + "/" + fechaCal(c.fecha, c.hora, 1) + "&ctz=America/Mexico_City&location=" + encodeURIComponent("AutoLab Servicio Automotriz, Uruapan, Mich.") + "&details=" + encodeURIComponent((c.auto || "") + " · Tel. 452 252 7996");
      html += `<div class="btn-group" style="justify-content: flex-start;"><a class="btn btn-outline btn-sm" href="${esc(g)}" target="_blank" rel="noopener noreferrer">Agregar a Google Calendar</a><button type="button" class="btn btn-outline btn-sm" data-action="ics" data-id="${esc(c.id)}">Apple / Outlook (.ics)</button></div>`;
    }
    if (c.puedeCambiar) {
      html += `<div class="btn-group" style="justify-content: flex-start;"><button type="button" class="btn btn-outline btn-sm" data-action="reagendar" data-id="${esc(c.id)}">Reagendar</button><button type="button" class="btn btn-outline btn-sm" data-action="cancelarMia" data-id="${esc(c.id)}">Cancelar cita</button></div>`;
    } else if (["Agendada", "Confirmada"].includes(c.estado)) {
      html += `<p class="record-meta">Para cambiar esta cita llámanos al 452 252 7996 (cambios en línea hasta ${esc((window.autolabAgenda && window.autolabAgenda.horasCambio) || 6)} horas antes).</p>`;
    }
    return html;
  };
  let citasCliente = [];
  window.extrasGuardarCitas = lista => { citasCliente = lista || []; };
  document.addEventListener("click", async ev => {
    // Cotización: elegir aprobar/rechazar
    const bdec = ev.target.closest(".cot-elegir button");
    if (bdec) {
      const fila = bdec.closest(".cot-item");
      fila.querySelectorAll("button").forEach(b => b.classList.remove("on", "ok", "no"));
      bdec.classList.add("on", bdec.dataset.dec === "aprobado" ? "ok" : "no");
      fila.dataset.dec = bdec.dataset.dec;
      const caja = bdec.closest(".cot-cliente");
      const sum = [...caja.querySelectorAll(".cot-item")].filter(f => f.dataset.dec === "aprobado").reduce((a, f) => a + Number(f.dataset.precio || 0), 0);
      caja.querySelector(".cot-aprobado").textContent = dinero(sum);
      return;
    }
    const bresp = ev.target.closest('[data-action="responderCot"]');
    if (bresp) {
      const caja = bresp.closest(".cot-cliente");
      const decisiones = {};
      let faltan = 0;
      caja.querySelectorAll(".cot-item").forEach(f => { const d = f.dataset.dec || (f.querySelector(".on") && f.querySelector(".on").dataset.dec); if (d) decisiones[f.dataset.id] = d; else faltan++; });
      if (faltan) return showToast("Elige Aprobar o Rechazar en cada concepto.");
      try { await llamarApi("POST", "/api/publico/cotizacion/" + encodeURIComponent(caja.dataset.token), { decisiones }); showToast("Respuesta enviada al taller"); if (window.recargarMiCuenta) window.recargarMiCuenta(); }
      catch (er) { showToast(er.message); }
      return;
    }
    // Citas del cliente
    const bc = ev.target.closest('[data-action="cancelarMia"]');
    if (bc) {
      if (!confirm("¿Cancelar esta cita? Se liberará tu lugar.")) return;
      try { await llamarApi("POST", "/api/mis-citas/" + encodeURIComponent(bc.dataset.id) + "/cancelar"); showToast("Cita cancelada"); window.recargarMiCuenta && window.recargarMiCuenta(); }
      catch (er) { showToast(er.message); }
      return;
    }
    const br = ev.target.closest('[data-action="reagendar"]');
    if (br) {
      const c = citasCliente.find(x => x.id === br.dataset.id) || {};
      const a = window.autolabAgenda || { abre: "14:00", cierra: "22:00" };
      const ultima = String(Number(a.cierra.slice(0, 2)) - 1).padStart(2, "0") + a.cierra.slice(2);
      const d = dialogo("dlgReagendar", "Reagendar cita", `
        <p>${esc(c.servicio || "")} · actualmente el ${esc(fmtFecha(c.fecha))} a las ${esc(c.hora)} h. El taller deberá confirmar la nueva fecha.</p>
        <div class="form-row"><div><label for="rgFecha">Nueva fecha</label><input type="date" id="rgFecha" min="${esc(hoyISO())}" value="${esc(c.fecha || "")}" /></div>
        <div><label for="rgHora">Hora (${esc(a.abre)} a ${esc(ultima)})</label><input type="time" id="rgHora" min="${esc(a.abre)}" max="${esc(ultima)}" step="1800" value="${esc(c.hora || a.abre)}" /></div></div>
        <p id="rgInfo" class="record-meta"></p><p id="rgError" class="acceso-error" role="alert" hidden></p>
        <div class="btn-group" style="justify-content: flex-end; margin-top: 14px;"><button type="button" class="btn btn-outline" id="rgCerrar">Cancelar</button><button type="button" class="btn btn-primary" id="rgGuardar">Guardar nueva fecha</button></div>`);
      $("rgCerrar").addEventListener("click", () => d.close());
      $("rgFecha").addEventListener("change", () => { const m = mensajeCupo($("rgFecha").value); $("rgInfo").textContent = m || ""; });
      $("rgGuardar").addEventListener("click", async () => {
        try { await llamarApi("POST", "/api/mis-citas/" + encodeURIComponent(c.id) + "/reagendar", { fecha: $("rgFecha").value, hora: $("rgHora").value }); d.close(); showToast("Cita reagendada. El taller te confirmará."); window.recargarMiCuenta && window.recargarMiCuenta(); cargarAgenda(); }
        catch (er) { $("rgError").textContent = er.message; $("rgError").hidden = false; }
      });
      d.showModal();
      return;
    }
    const bi = ev.target.closest('[data-action="ics"]');
    if (bi) {
      const c = citasCliente.find(x => x.id === bi.dataset.id); if (!c) return;
      const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AutoLab//Citas//ES", "BEGIN:VEVENT", "UID:" + c.id + "@autolab", "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z",
        "DTSTART;TZID=America/Mexico_City:" + fechaCal(c.fecha, c.hora), "DTEND;TZID=America/Mexico_City:" + fechaCal(c.fecha, c.hora, 1),
        "SUMMARY:Cita en AutoLab: " + (c.servicio || "servicio"), "LOCATION:AutoLab Servicio Automotriz\\, Uruapan\\, Mich.", "DESCRIPTION:" + (c.auto || "") + " · Tel. 452 252 7996",
        "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", "DESCRIPTION:Cita en AutoLab", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
      const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
      const a = document.createElement("a"); a.href = url; a.download = "cita-autolab.ics"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  });

  /* =================== Cupo y horario en el formulario de cita =================== */
  let agenda = null;
  async function cargarAgenda() {
    try {
      const r = await fetch("/api/disponibilidad", { credentials: "same-origin" });
      if (!r.ok || !(r.headers.get("content-type") || "").includes("json")) return;
      agenda = await r.json(); window.autolabAgenda = agenda;
      const f = $("citaFecha"), h = $("citaHora");
      if (f) f.min = hoyISO();
      if (h) {
        const ultima = String(Number(agenda.cierra.slice(0, 2)) - 1).padStart(2, "0") + agenda.cierra.slice(2);
        h.min = agenda.abre; h.max = ultima; h.step = 1800;
        const lab = document.querySelector('label[for="citaHora"]');
        if (lab && !lab.dataset.listo) { lab.dataset.listo = "1"; lab.textContent += " (" + agenda.abre + " a " + ultima + " h)"; }
      }
      revisarCupo();
    } catch (e) {}
  }
  function mensajeCupo(fecha) {
    if (!agenda || !fecha) return "";
    const [y, m, d] = fecha.split("-").map(Number);
    if (!agenda.dias.includes(new Date(y, m - 1, d).getDay())) return "Ese día el taller no abre.";
    const libres = agenda.semanas[lunesDe(fecha)];
    if (libres === undefined) return "";
    return libres <= 0 ? "Esa semana ya no hay lugar disponible. Elige otra semana." : "Quedan " + libres + " de " + agenda.cupoSemanal + " lugares esa semana.";
  }
  function revisarCupo() {
    const f = $("citaFecha"); if (!f) return;
    let info = $("cupoInfo");
    if (!info) { info = document.createElement("p"); info.id = "cupoInfo"; info.className = "record-meta"; info.style.marginTop = "6px"; f.insertAdjacentElement("afterend", info); }
    const m = mensajeCupo(f.value);
    info.textContent = m;
    info.style.color = /no hay|no abre/.test(m) ? "#f87171" : "";
  }
  // Antes de enviar la solicitud por WhatsApp o correo
  window.autolabRevisarAgenda = function () {
    if (!agenda) return true;
    const f = $("citaFecha").value, h = $("citaHora").value;
    const ultima = String(Number(agenda.cierra.slice(0, 2)) - 1).padStart(2, "0") + agenda.cierra.slice(2);
    let err = mensajeCupo(f);
    if (!/no hay|no abre/.test(err)) err = "";
    if (!err && h && (h < agenda.abre || h > ultima)) err = "El taller atiende de " + agenda.abre + " a " + agenda.cierra + " h. Elige una hora entre " + agenda.abre + " y " + ultima + ".";
    if (err) { showToast(err); $(err.includes("hora") ? "citaHora" : "citaFecha").focus(); revisarCupo(); return false; }
    return true;
  };
  document.addEventListener("change", ev => { if (ev.target.id === "citaFecha") revisarCupo(); });
  cargarAgenda();
  setInterval(() => { if (!document.hidden) cargarAgenda(); }, 60000);
})();
