// AutoLab · servidor web con inicio de sesión del taller.
// Sin dependencias: solo Node 18 o superior.
//
// Variables de entorno:
//   PORT            Puerto (Railway lo define solo).
//   ADMIN_USUARIO   Usuario del taller, p. ej. "autolab".
//   ADMIN_PASSWORD  Contraseña inicial (mínimo 10 caracteres). Solo se usa para crear la
//                   cuenta la primera vez; después se cambia desde el panel.
//   ADMIN_RESET     Pon "1" para restablecer la contraseña con ADMIN_PASSWORD al arrancar.
//   DATA_DIR        Carpeta donde se guardan los datos (en Railway: el volumen, p. ej. /data).

"use strict";
const http = require("http");
const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const crypto = require("crypto");
const { promisify } = require("util");
const scrypt = promisify(crypto.scrypt);

const PORT = Number(process.env.PORT) || 3000;
const ROOT = path.join(__dirname, "public");
const DATA_DIR = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "autolab.json");
const SESION_HORAS = 12;
const COOKIE = "autolab_sesion";

/* ---------------- Almacenamiento (archivo JSON con escritura atómica) ---------------- */
let db = { usuarios: [], expedientes: [], citas: [] };
let cola = Promise.resolve();

function cargar() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  try {
    const d = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    db = {
      usuarios: (Array.isArray(d.usuarios) ? d.usuarios : []).map(u => ({ rol: "admin", ...u })),
      expedientes: Array.isArray(d.expedientes) ? d.expedientes : [],
      citas: Array.isArray(d.citas) ? d.citas : []
    };
  } catch (e) {
    if (e.code !== "ENOENT") {
      console.error("No se pudo leer " + DB_FILE + ". Revisa el archivo antes de continuar.", e);
      process.exit(1);
    }
  }
}
function guardar() {
  const datos = JSON.stringify(db);
  cola = cola.then(async () => {
    const tmp = DB_FILE + ".tmp";
    await fsp.writeFile(tmp, datos, { mode: 0o600 });
    await fsp.rename(tmp, DB_FILE);
  });
  return cola;
}

/* ---------------- Contraseñas ---------------- */
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
async function hashPassword(pw) {
  const sal = crypto.randomBytes(16);
  const h = await scrypt(pw, sal, 64, SCRYPT);
  return "scrypt$" + sal.toString("hex") + "$" + h.toString("hex");
}
async function verificarPassword(pw, guardado) {
  const [alg, sal, h] = String(guardado || "").split("$");
  if (alg !== "scrypt" || !sal || !h) return false;
  const calc = await scrypt(pw, Buffer.from(sal, "hex"), 64, SCRYPT);
  const ref = Buffer.from(h, "hex");
  return ref.length === calc.length && crypto.timingSafeEqual(ref, calc);
}
let HASH_SEÑUELO = null; // para que un usuario inexistente tarde lo mismo que uno real

async function asegurarAdmin() {
  const usuario = String(process.env.ADMIN_USUARIO || "").trim().toLowerCase();
  const pw = String(process.env.ADMIN_PASSWORD || "");
  if (!usuario || !pw) {
    if (!db.usuarios.some(u => u.rol === "admin")) console.warn("⚠ No hay cuenta del taller. Define ADMIN_USUARIO y ADMIN_PASSWORD y reinicia.");
    return;
  }
  if (pw.length < 10) { console.warn("⚠ ADMIN_PASSWORD debe tener al menos 10 caracteres. No se creó ni cambió la cuenta."); return; }
  const existe = db.usuarios.find(u => u.usuario === usuario);
  if (!existe) {
    db.usuarios.push({ usuario, rol: "admin", nombre: "Administrador", hash: await hashPassword(pw), creado: new Date().toISOString() });
    await guardar();
    console.log("Cuenta del taller creada: " + usuario);
  } else if (process.env.ADMIN_RESET === "1") {
    existe.hash = await hashPassword(pw);
    existe.cambiado = new Date().toISOString();
    await guardar();
    for (const [t, s] of sesiones) if (s.usuario === usuario) sesiones.delete(t);
    console.log("Contraseña restablecida para " + usuario + ". Quita ADMIN_RESET para que no se repita.");
  }
}

/* ---------------- Sesiones ---------------- */
const sesiones = new Map(); // token → { usuario, expira }
function crearSesion(u) {
  const token = crypto.randomBytes(32).toString("base64url");
  sesiones.set(token, { usuario: u.usuario, rol: u.rol || "admin", expira: Date.now() + SESION_HORAS * 3600e3 });
  return token;
}
function leerCookie(req, nombre) {
  for (const parte of String(req.headers.cookie || "").split(";")) {
    const i = parte.indexOf("=");
    if (i > 0 && parte.slice(0, i).trim() === nombre) return decodeURIComponent(parte.slice(i + 1).trim());
  }
  return null;
}
function sesionDe(req) {
  const t = leerCookie(req, COOKIE);
  const s = t && sesiones.get(t);
  if (!s) return null;
  if (s.expira < Date.now()) { sesiones.delete(t); return null; }
  return { token: t, ...s };
}
function esHttps(req) {
  return req.headers["x-forwarded-proto"] === "https" || !!process.env.RAILWAY_ENVIRONMENT;
}
function cookieSesion(req, token, maxAge) {
  return COOKIE + "=" + token + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + maxAge + (esHttps(req) ? "; Secure" : "");
}
setInterval(() => { const ahora = Date.now(); for (const [t, s] of sesiones) if (s.expira < ahora) sesiones.delete(t); }, 3600e3).unref();

/* ---------------- Límite de intentos de acceso ---------------- */
const intentos = new Map(); // ip → { fallos, bloqueadoHasta }
function ipDe(req) {
  // El proxy de Railway agrega la IP real al final; las primeras las puede inventar el visitante
  const real = String(req.headers["x-real-ip"] || "").trim();
  const xff = String(req.headers["x-forwarded-for"] || "").split(",").map(x => x.trim()).filter(Boolean);
  return real || xff[xff.length - 1] || req.socket.remoteAddress || "?";
}
function bloqueado(ip) {
  const r = intentos.get(ip);
  return r && r.bloqueadoHasta > Date.now() ? Math.ceil((r.bloqueadoHasta - Date.now()) / 60000) : 0;
}
function registrarFallo(ip) {
  const r = intentos.get(ip) || { fallos: 0, bloqueadoHasta: 0 };
  r.fallos++;
  if (r.fallos >= 5) { r.bloqueadoHasta = Date.now() + 15 * 60e3; r.fallos = 0; }
  intentos.set(ip, r);
}

/* ---------------- Límite de registros por conexión (5 por hora) ---------------- */
const registros = new Map();
function contarRegistro(ip) {
  const ahora = Date.now();
  const lista = (registros.get(ip) || []).filter(t => ahora - t < 3600e3);
  lista.push(ahora);
  registros.set(ip, lista);
  if (lista.length >= 5) intentos.set("reg:" + ip, { fallos: 0, bloqueadoHasta: ahora + 3600e3 });
}

/* ---------------- Validación de datos ---------------- */
const ESTADOS = ["En revisión", "En reparación", "Esperando refacción", "Listo para entrega", "Entregado"];
const ESTADOS_CITA = ["Agendada", "Confirmada", "Rechazada", "Atendida", "Cancelada", "No asistió"];
const txt = max => v => (v == null ? "" : String(v).slice(0, max).trim());
const CAMPOS = {
  expedientes: {
    cliente: txt(80), telefono: txt(20), vehiculo: txt(80), anio: txt(4), placas: v => txt(12)(v).toUpperCase(),
    km: txt(7), estado: v => (ESTADOS.includes(v) ? v : "En revisión"), notas: txt(2000), creado: txt(30)
  },
  citas: {
    nombre: txt(80), telefono: txt(20), auto: txt(80), servicio: txt(60), fecha: v => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ""),
    hora: v => (/^\d{2}:\d{2}$/.test(v) ? v : ""), placas: v => txt(12)(v).toUpperCase(), km: txt(7),
    sintomas: v => (Array.isArray(v) ? v.slice(0, 10).map(txt(60)).filter(Boolean) : []),
    desde: txt(40), notas: txt(500), creado: txt(30), origen: v => (v === "cliente" ? "cliente" : ""),
    estado: v => (ESTADOS_CITA.includes(v) ? v : "Agendada"),
    respuesta: txt(500), respondida: txt(30)
  }
};
function limpiar(col, cuerpo, parcial) {
  const out = {};
  for (const [k, f] of Object.entries(CAMPOS[col])) {
    if (parcial && !(k in cuerpo)) continue;
    out[k] = f(cuerpo[k]);
  }
  return out;
}
const digitos = t => String(t || "").replace(/\D/g, "").slice(-10);
async function validarCliente(b) {
  const usuario = String(b.usuario || "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) return { error: "El usuario debe tener de 3 a 40 letras, números, punto, guion o guion bajo" };
  if (db.usuarios.some(u => u.usuario === usuario)) return { error: "Ese usuario ya existe, elige otro", status: 409 };
  const nombre = String(b.nombre || "").slice(0, 80).trim();
  if (nombre.length < 2) return { error: "Escribe tu nombre" };
  const telefono = String(b.telefono || "").slice(0, 20).trim();
  if (digitos(telefono).length !== 10) return { error: "Escribe el teléfono a 10 dígitos" };
  if (db.usuarios.some(u => u.rol === "cliente" && digitos(u.telefono) === digitos(telefono)))
    return { error: "Ya existe una cuenta con ese teléfono. Inicia sesión o pide al taller que te ayude.", status: 409 };
  const pw = String(b.password || "");
  if (pw.length < 8 || pw.length > 200) return { error: "La contraseña debe tener al menos 8 caracteres" };
  return { usuario, nombre, telefono, hash: await hashPassword(pw) };
}
const idValido = id => typeof id === "string" && /^[a-z0-9]{6,40}$/i.test(id);
const nuevoId = () => Date.now().toString(36) + crypto.randomBytes(5).toString("hex");

/* ---------------- Utilidades HTTP ---------------- */
const SEGURIDAD = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https:",
    "frame-src https://maps.google.com https://www.google.com",
    "connect-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'"
  ].join("; ")
};
function json(res, status, datos, extra) {
  res.writeHead(status, { ...SEGURIDAD, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra });
  res.end(JSON.stringify(datos));
}
function leerCuerpo(req, limite = 200 * 1024) {
  return new Promise((ok, mal) => {
    let tam = 0; const partes = [];
    req.on("data", c => { tam += c.length; if (tam > limite) { mal(Object.assign(new Error("muy grande"), { status: 413 })); req.destroy(); } else partes.push(c); });
    req.on("end", () => {
      if (!tam) return ok({});
      try { ok(JSON.parse(Buffer.concat(partes).toString("utf8"))); }
      catch { mal(Object.assign(new Error("JSON inválido"), { status: 400 })); }
    });
    req.on("error", mal);
  });
}

/* ---------------- API ---------------- */
async function api(req, res, ruta) {
  const metodo = req.method;
  // Protección CSRF: las peticiones que cambian datos deben traer este encabezado (un sitio ajeno no puede enviarlo)
  if (metodo !== "GET" && req.headers["x-autolab"] !== "1") return json(res, 403, { error: "Petición no permitida" });

  if (ruta === "/api/login" && metodo === "POST") {
    const ip = ipDe(req);
    const b = await leerCuerpo(req, 4096);
    const usuario = String(b.usuario || "").trim().toLowerCase().slice(0, 60);
    const min = Math.max(bloqueado("ip:" + ip), bloqueado("u:" + usuario));
    if (min) return json(res, 429, { error: "Demasiados intentos. Intenta de nuevo en " + min + " min." });
    const pw = String(b.password || "").slice(0, 200);
    const u = db.usuarios.find(x => x.usuario === usuario);
    HASH_SEÑUELO = HASH_SEÑUELO || await hashPassword(crypto.randomBytes(12).toString("hex"));
    const ok = await verificarPassword(pw, u ? u.hash : HASH_SEÑUELO);
    if (!u || !ok) { registrarFallo("ip:" + ip); registrarFallo("u:" + usuario); return json(res, 401, { error: "Usuario o contraseña incorrectos" }); }
    intentos.delete("ip:" + ip); intentos.delete("u:" + usuario);
    const token = crearSesion(u);
    return json(res, 200, { usuario: u.usuario, rol: u.rol || "admin", nombre: u.nombre || "" }, { "Set-Cookie": cookieSesion(req, token, SESION_HORAS * 3600) });
  }

  /* ----- Registro de clientes (público) ----- */
  if (ruta === "/api/registro" && metodo === "POST") {
    const ip = ipDe(req);
    const min = bloqueado("reg:" + ip);
    if (min) return json(res, 429, { error: "Se crearon demasiadas cuentas desde esta conexión. Intenta en " + min + " min." });
    const b = await leerCuerpo(req, 16 * 1024);
    const datos = await validarCliente(b);
    if (datos.error) return json(res, datos.status || 400, { error: datos.error });
    const u = { ...datos, rol: "cliente", verificado: false, origen: "registro", creado: new Date().toISOString() };
    db.usuarios.push(u);
    if (b.cita && typeof b.cita === "object") {
      const cita = { ...limpiar("citas", b.cita, false), id: nuevoId() };
      if (cita.fecha && cita.hora) {
        Object.assign(cita, { nombre: u.nombre, telefono: u.telefono, usuario: u.usuario, estado: "Agendada", origen: "cliente", respuesta: "", respondida: "", creado: new Date().toISOString() });
        db.citas.unshift(cita);
      }
    }
    await guardar();
    contarRegistro(ip);
    const token = crearSesion(u);
    return json(res, 201, { usuario: u.usuario, rol: "cliente", nombre: u.nombre }, { "Set-Cookie": cookieSesion(req, token, SESION_HORAS * 3600) });
  }

  const s = sesionDe(req);
  if (ruta === "/api/sesion" && metodo === "GET") {
    if (!s) return json(res, 200, { usuario: null });
    const u = db.usuarios.find(x => x.usuario === s.usuario);
    return json(res, 200, { usuario: s.usuario, rol: s.rol, nombre: (u && u.nombre) || "" });
  }
  if (ruta === "/api/logout" && metodo === "POST") {
    if (s) sesiones.delete(s.token);
    return json(res, 200, { ok: true }, { "Set-Cookie": cookieSesion(req, "", 0) });
  }
  if (!s) return json(res, 401, { error: "Inicia sesión" });

  if (ruta === "/api/password" && metodo === "POST") {
    const b = await leerCuerpo(req, 4096);
    const u = db.usuarios.find(x => x.usuario === s.usuario);
    if (!u || !(await verificarPassword(String(b.actual || ""), u.hash))) return json(res, 400, { error: "La contraseña actual no es correcta" });
    const nueva = String(b.nueva || "");
    const minimo = s.rol === "admin" ? 10 : 8;
    if (nueva.length < minimo || nueva.length > 200) return json(res, 400, { error: "La nueva contraseña debe tener al menos " + minimo + " caracteres" });
    u.hash = await hashPassword(nueva);
    u.cambiado = new Date().toISOString();
    await guardar();
    for (const [t, x] of sesiones) if (x.usuario === u.usuario && t !== s.token) sesiones.delete(t); // cierra otras sesiones
    return json(res, 200, { ok: true });
  }

  /* ----- Cuenta de cliente: solo ve lo que coincide con su teléfono ----- */
  if (ruta === "/api/mi-cuenta" && metodo === "GET") {
    const u = db.usuarios.find(x => x.usuario === s.usuario);
    const tel = digitos(u && u.telefono);
    // Una cuenta creada por el propio cliente se verifica cuando el taller confirma su cita;
    // antes de eso solo ve las citas que él mismo creó (nadie puede ver datos ajenos registrándose con otro teléfono).
    const verificado = !!u && u.verificado !== false;
    const mios = arr => verificado && tel.length === 10 ? arr.filter(x => digitos(x.telefono) === tel || x.usuario === s.usuario) : arr.filter(x => x.usuario === s.usuario);
    return json(res, 200, {
      nombre: (u && u.nombre) || "", telefono: (u && u.telefono) || "", verificado,
      expedientes: (verificado ? mios(db.expedientes) : []).map(({ id, vehiculo, anio, placas, km, estado, notas, creado }) => ({ id, vehiculo, anio, placas, km, estado, notas, creado })),
      citas: mios(db.citas).map(({ id, servicio, fecha, hora, auto, estado, notas, respuesta }) => ({ id, servicio, fecha, hora, auto, estado: estado || "Agendada", notas, respuesta: respuesta || "" }))
    });
  }
  if (ruta === "/api/mis-citas" && metodo === "POST") {
    if (s.rol !== "cliente") return json(res, 403, { error: "Solo para clientes" });
    const u = db.usuarios.find(x => x.usuario === s.usuario);
    const cita = { ...limpiar("citas", await leerCuerpo(req), false), id: nuevoId() };
    cita.nombre = (u && u.nombre) || cita.nombre;
    cita.telefono = (u && u.telefono) || cita.telefono;
    cita.estado = "Agendada";
    cita.origen = "cliente";
    cita.usuario = s.usuario;
    cita.respuesta = ""; cita.respondida = "";   // solo el taller puede responder
    cita.creado = new Date().toISOString();
    if (!cita.fecha || !cita.hora) return json(res, 400, { error: "Indica la fecha y la hora" });
    db.citas.unshift(cita);
    await guardar();
    return json(res, 201, { ok: true });
  }

  /* ----- A partir de aquí, solo administrador ----- */
  if (s.rol !== "admin") return json(res, 403, { error: "No tienes permiso para esto" });

  if (ruta === "/api/usuarios" && metodo === "GET") {
    return json(res, 200, db.usuarios.filter(u => u.rol === "cliente").map(({ usuario, nombre, telefono, creado, verificado, origen }) => ({ usuario, nombre, telefono, creado, verificado: verificado !== false, origen: origen || "taller" })));
  }
  if (ruta === "/api/usuarios" && metodo === "POST") {
    const datos = await validarCliente(await leerCuerpo(req, 4096));
    if (datos.error) return json(res, datos.status || 400, { error: datos.error });
    db.usuarios.push({ ...datos, rol: "cliente", verificado: true, origen: "taller", creado: new Date().toISOString() });
    await guardar();
    return json(res, 201, { usuario: datos.usuario });
  }
  const mu = ruta.match(/^\/api\/usuarios\/([a-z0-9._-]{3,40})$/);
  if (mu) {
    const u = db.usuarios.find(x => x.usuario === mu[1] && x.rol === "cliente");
    if (!u) return json(res, 404, { error: "No existe ese cliente" });
    if (metodo === "PATCH") {
      const b = await leerCuerpo(req, 4096);
      if ("nombre" in b) u.nombre = txt(80)(b.nombre);
      if (b.verificado === true) u.verificado = true;
      if ("telefono" in b) {
        if (digitos(b.telefono).length !== 10) return json(res, 400, { error: "Escribe el teléfono del cliente a 10 dígitos" });
        u.telefono = txt(20)(b.telefono);
      }
      if ("password" in b) {
        const pw = String(b.password || "");
        if (pw.length < 8 || pw.length > 200) return json(res, 400, { error: "La contraseña del cliente debe tener al menos 8 caracteres" });
        u.hash = await hashPassword(pw);
        for (const [t, x] of sesiones) if (x.usuario === u.usuario) sesiones.delete(t);
      }
      await guardar();
      return json(res, 200, { ok: true });
    }
    if (metodo === "DELETE") {
      db.usuarios = db.usuarios.filter(x => x !== u);
      for (const [t, x] of sesiones) if (x.usuario === u.usuario) sesiones.delete(t);
      await guardar();
      return json(res, 200, { ok: true });
    }
  }

  if (ruta === "/api/respaldo") {
    if (metodo === "GET") {
      return json(res, 200, { tipo: "autolab-respaldo", fecha: new Date().toISOString(), expedientes: db.expedientes, citas: db.citas },
        { "Content-Disposition": 'attachment; filename="autolab-respaldo-' + new Date().toISOString().slice(0, 10) + '.json"' });
    }
    if (metodo === "POST") {
      const b = await leerCuerpo(req, 5 * 1024 * 1024);
      if (b.tipo !== "autolab-respaldo" || !Array.isArray(b.expedientes) || !Array.isArray(b.citas)) return json(res, 400, { error: "Respaldo no válido" });
      const conId = (col, arr) => arr.slice(0, 20000).map(x => ({ ...limpiar(col, x || {}, false), id: idValido(x && x.id) ? x.id : nuevoId() }));
      db.expedientes = conId("expedientes", b.expedientes);
      db.citas = conId("citas", b.citas);
      await guardar();
      return json(res, 200, { expedientes: db.expedientes.length, citas: db.citas.length });
    }
  }

  const m = ruta.match(/^\/api\/(expedientes|citas)(?:\/([^/]+))?$/);
  if (m) {
    const col = m[1], id = m[2];
    if (!id && metodo === "GET") return json(res, 200, db[col]);
    if (!id && metodo === "POST") {
      const item = { ...limpiar(col, await leerCuerpo(req), false), id: nuevoId() };
      if (!item.creado) item.creado = new Date().toISOString();
      db[col].unshift(item);
      await guardar();
      return json(res, 201, item);
    }
    if (id && idValido(id)) {
      const i = db[col].findIndex(x => x.id === id);
      if (i < 0) return json(res, 404, { error: "No existe" });
      if (metodo === "PATCH") {
        db[col][i] = { ...db[col][i], ...limpiar(col, await leerCuerpo(req), true) };
        const it = db[col][i];
        if (col === "citas" && it.usuario && ["Confirmada", "Atendida"].includes(it.estado)) {
          const cli = db.usuarios.find(x => x.usuario === it.usuario && x.rol === "cliente");
          if (cli && cli.verificado === false) { cli.verificado = true; cli.verificadoPor = "cita " + it.id; }
        }
        await guardar();
        return json(res, 200, db[col][i]);
      }
      if (metodo === "DELETE") {
        db[col].splice(i, 1);
        await guardar();
        return json(res, 200, { ok: true });
      }
    }
  }
  return json(res, 404, { error: "Ruta no encontrada" });
}

/* ---------------- Archivos del sitio ---------------- */
const TIPOS = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon"
};
function estatico(req, res, ruta) {
  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405, { Allow: "GET, HEAD" }); return res.end(); }
  if (ruta.endsWith("/")) ruta += "index.html";
  const archivo = path.normalize(path.join(ROOT, ruta));
  if (!archivo.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(archivo, (err, st) => {
    const servir = (f, status) => {
      const ext = path.extname(f).toLowerCase();
      res.writeHead(status, { ...SEGURIDAD, "Content-Type": TIPOS[ext] || "application/octet-stream", "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600" });
      if (req.method === "HEAD") return res.end();
      fs.createReadStream(f).pipe(res);
    };
    if (!err && st.isFile()) return servir(archivo, 200);
    servir(path.join(ROOT, "index.html"), path.extname(ruta) ? 404 : 200);
  });
}

/* ---------------- Arranque ---------------- */
const servidor = http.createServer(async (req, res) => {
  let ruta;
  try { ruta = decodeURIComponent(new URL(req.url, "http://x").pathname); }
  catch { res.writeHead(400); return res.end("Solicitud inválida"); }
  if (ruta === "/salud") { res.writeHead(200, { "Content-Type": "text/plain" }); return res.end("ok"); }
  if (ruta.startsWith("/api/")) {
    try { await api(req, res, ruta); }
    catch (e) {
      if (!e.status) console.error(e);
      if (!res.headersSent) json(res, e.status || 500, { error: e.status ? e.message : "Error del servidor" });
    }
    return;
  }
  estatico(req, res, ruta);
});

(async () => {
  cargar();
  await asegurarAdmin();
  servidor.listen(PORT, () => console.log("AutoLab escuchando en el puerto " + PORT + " · datos en " + DATA_DIR));
})().catch(e => { console.error(e); process.exit(1); });
