/* =====================================================================
   AutoLab · "El ensamble" — escena 3D guiada por el scroll (Three.js)
   Una rueda se arma pieza por pieza en la oscuridad: rin, llanta, disco,
   caliper, rayos, birlos y tapón. Al final gira a alta velocidad con
   desenfoque y luces de ciudad que pasan.
   Se carga solo cuando la sección está cerca (import dinámico).
   ===================================================================== */
import * as THREE from "./vendor/three/three.module.min.js";
import { RoomEnvironment } from "./vendor/three/RoomEnvironment.js";

const seccion = document.getElementById("ensamble");
const lienzo = document.getElementById("ensambleCanvas");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const movil = () => innerWidth < 760;

/* ---------- utilidades de tiempo ---------- */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const tramo = (p, a, b) => clamp((p - a) / (b - a));
const eOut = t => 1 - Math.pow(1 - t, 4);                 // llega y se asienta
const eInOut = t => (t < 0.5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2);
const eBack = t => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };  // pequeño rebote al encajar
const mezcla = (a, b, t) => a + (b - a) * t;

/* ---------- renderer y escena ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: !movil(), alpha: false, powerPreference: "high-performance", stencil: false });
// Resolución adaptativa: empieza moderada y baja sola si el equipo no alcanza 50 cuadros por segundo
const PR_MAX = Math.min(devicePixelRatio, movil() ? 1.25 : 1.5);
let pr = Math.min(PR_MAX, 1.25);
renderer.setPixelRatio(pr);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x0b0509, 1);   // lienzo opaco: el navegador no tiene que mezclarlo con la página
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.2;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;     // la sombra solo se recalcula cuando las piezas se mueven

const escena = new THREE.Scene();
escena.fog = new THREE.FogExp2(0x130912, 0.075);
const pmrem = new THREE.PMREMGenerator(renderer);
escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
escena.environmentIntensity = 0.55;

const camara = new THREE.PerspectiveCamera(32, 1, 0.1, 80);

/* ---------- luces de estudio ---------- */
const clave = new THREE.SpotLight(0xf6f0f2, 0, 30, 0.42, 0.65, 1.4);   // luz principal, de arriba a la izquierda
clave.position.set(-4.5, 6, 6);
clave.castShadow = true;
clave.shadow.mapSize.set(512, 512);
clave.shadow.bias = -0.0004;
escena.add(clave, clave.target);
const contra = new THREE.PointLight(0xe04843, 0, 14, 1.6);               // contraluz carmesí
contra.position.set(3.2, 1.6, -3.5);
escena.add(contra);
const vino = new THREE.PointLight(0x7e2242, 0, 16, 1.5);                 // relleno vino desde abajo
vino.position.set(-3, -1.2, 2.5);
escena.add(vino);
const barrido = new THREE.SpotLight(0xffffff, 0, 18, 0.16, 0.9, 1.2);    // haz de linterna que revela piezas
barrido.position.set(0, 4, 7);
escena.add(barrido, barrido.target);

/* ---------- texturas generadas en canvas ---------- */
function canvasTex(w, h, dibujar, repetir) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  dibujar(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repetir) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repetir); }
  t.anisotropy = 8;
  return t;
}
// Dibujo de la llanta (relieve en V)
const texDibujo = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#808080"; g.fillRect(0, 0, w, h);
  g.strokeStyle = "#0a0a0a"; g.lineWidth = 16;
  for (let i = -2; i < 6; i++) {
    g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 64, h * 0.5); g.lineTo(i * 64, h); g.stroke();
  }
  g.fillStyle = "#0a0a0a"; g.fillRect(0, h * 0.47, w, 10);
}, [48, 1]);
// Pulido radial del disco
const texDisco = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = "#9a9a9a"; g.fillRect(0, 0, w, h);
  for (let r = 40; r < 256; r += 1.5) {
    g.strokeStyle = `rgba(${Math.random() < 0.5 ? "40,40,40" : "230,230,230"},${0.05 + Math.random() * 0.12})`;
    g.beginPath(); g.arc(256, 256, r, 0, Math.PI * 2); g.stroke();
  }
});
// Tapón con el logotipo
const texTapon = canvasTex(512, 512, (g, w) => {
  const grd = g.createRadialGradient(w / 2, w / 2, 20, w / 2, w / 2, w / 2);
  grd.addColorStop(0, "#2a1220"); grd.addColorStop(1, "#0d0609");
  g.fillStyle = grd; g.fillRect(0, 0, w, w);
  g.strokeStyle = "#9B1C24"; g.lineWidth = 14; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 22, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = "rgba(245,238,240,.35)"; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 44, 0, Math.PI * 2); g.stroke();
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "#F5EEF0"; g.font = "700 120px Oswald, 'Arial Narrow', sans-serif"; g.fillText("AUTO", w / 2, w / 2 - 52);
  g.fillStyle = "#E04843"; g.fillText("LAB", w / 2, w / 2 + 62);
});
// Halo de desenfoque por velocidad
const texGiro = canvasTex(512, 512, (g, w) => {
  const c = w / 2;
  for (let a = 0; a < 360; a += 2) {
    g.strokeStyle = `rgba(${a % 36 < 10 ? "60,55,60" : "20,18,22"},0.5)`;
    g.lineWidth = 6;
    g.beginPath(); g.arc(c, c, c * 0.48, (a * Math.PI) / 180, ((a + 3) * Math.PI) / 180); g.stroke();
  }
  const r = g.createRadialGradient(c, c, c * 0.18, c, c, c * 0.7);
  r.addColorStop(0, "rgba(30,26,30,0.95)"); r.addColorStop(0.7, "rgba(60,54,60,0.55)"); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r; g.beginPath(); g.arc(c, c, c * 0.7, 0, Math.PI * 2); g.fill();
});
// Estela de luz (luces de ciudad que pasan)
const texEstela = canvasTex(256, 16, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, w, 0);
  grd.addColorStop(0, "rgba(255,255,255,0)"); grd.addColorStop(0.7, "rgba(255,220,210,.9)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, h * 0.35, w, h * 0.3);
});

/* ---------- materiales ---------- */
const M = {
  hule: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.86, metalness: 0, bumpMap: texDibujo, bumpScale: 1.4 }),
  costado: new THREE.MeshStandardMaterial({ color: 0x141113, roughness: 0.7 }),
  rin: new THREE.MeshStandardMaterial({ color: 0x3a373d, metalness: 1, roughness: 0.24 }),
  ceja: new THREE.MeshStandardMaterial({ color: 0xd9d4d6, metalness: 1, roughness: 0.1 }),                    // orilla pulida
  disco: new THREE.MeshStandardMaterial({ color: 0x8f8c8f, metalness: 0.95, roughness: 0.34, map: texDisco }),
  campana: new THREE.MeshStandardMaterial({ color: 0x2a2729, metalness: 0.8, roughness: 0.5 }),
  caliper: new THREE.MeshStandardMaterial({ color: 0x8a1420, metalness: 0.35, roughness: 0.22, emissive: 0x2a0306, emissiveIntensity: 0.25 }),
  birlo: new THREE.MeshStandardMaterial({ color: 0xb8b3b5, metalness: 1, roughness: 0.18 }),
  tapon: new THREE.MeshStandardMaterial({ map: texTapon, metalness: 0.35, roughness: 0.25 }),
  giro: new THREE.MeshBasicMaterial({ map: texGiro, transparent: true, opacity: 0, depthWrite: false }),
};

/* ---------- geometría de la rueda (eje = Y local) ---------- */
const SEG = movil() ? 56 : 88;
const torno = (pts, mat, seg = SEG) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);

// Llanta: perfil redondeado (banda de rodamiento + costados)
function hacerLlanta() {
  const g = new THREE.Group();
  const perfil = [];
  const W = 0.23, RIn = 0.745, ROut = 1.0;
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; perfil.push([ROut - 0.06 + Math.sin(a) * 0.06, -W + 0.06 - Math.cos(a) * 0.06 + 0.06]); }
  const banda = torno([[ROut - 0.02, -W + 0.03], [ROut, -W + 0.07], [ROut, W - 0.07], [ROut - 0.02, W - 0.03]], M.hule);
  banda.geometry.attributes.uv && banda.material;
  const costadoF = torno([[RIn, W - 0.02], [0.84, W + 0.005], [0.94, W], [ROut - 0.02, W - 0.03]], M.costado);
  const costadoT = torno([[ROut - 0.02, -W + 0.03], [0.94, -W], [0.84, -W - 0.005], [RIn, -W + 0.02]], M.costado);
  [banda, costadoF, costadoT].forEach(m => { m.castShadow = true; m.receiveShadow = true; g.add(m); });
  // Letras en relieve del costado
  const letras = canvasTex(1024, 64, (c, w, h) => {
    c.fillStyle = "rgba(0,0,0,0)"; c.clearRect(0, 0, w, h);
    c.fillStyle = "rgba(200,190,195,.55)"; c.font = "700 40px Oswald, 'Arial Narrow', sans-serif"; c.textBaseline = "middle";
    for (let i = 0; i < 2; i++) c.fillText("AUTOLAB · PERFORMANCE · 245/35 R19", 30 + i * 512, h / 2);
  });
  const anillo = new THREE.Mesh(new THREE.RingGeometry(0.86, 0.92, SEG, 1), new THREE.MeshBasicMaterial({ map: letras, transparent: true, depthWrite: false }));
  // UV de anillo: proyectar el texto alrededor
  const uv = anillo.geometry.attributes.uv, pos = anillo.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), r = Math.hypot(x, y);
    uv.setXY(i, 1 - ((Math.atan2(y, x) / (Math.PI * 2) + 1) % 1), (r - 0.86) / 0.06);
  }
  anillo.rotation.x = -Math.PI / 2; anillo.position.y = 0.236;
  g.add(anillo);
  return g;
}

// Barril del rin con ceja pulida
function hacerBarril() {
  const g = new THREE.Group();
  const barril = torno([[0.765, 0.21], [0.73, 0.19], [0.70, 0.12], [0.70, -0.16], [0.735, -0.2], [0.76, -0.215]], M.rin);
  barril.material = M.rin.clone(); barril.material.side = THREE.DoubleSide;
  const ceja = torno([[0.705, 0.205], [0.74, 0.23], [0.775, 0.235], [0.785, 0.215], [0.765, 0.205]], M.ceja);
  [barril, ceja].forEach(m => { m.castShadow = true; g.add(m); });
  return g;
}

// Cara del rin: 5 rayos dobles cóncavos + maza
function hacerCara() {
  const g = new THREE.Group();
  const forma = new THREE.Shape();
  forma.moveTo(0.17, -0.036); forma.lineTo(0.705, -0.02); forma.quadraticCurveTo(0.72, 0, 0.705, 0.02); forma.lineTo(0.17, 0.036); forma.closePath();
  const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.045, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.012, bevelSegments: 2, steps: 1 });
  geo.rotateX(-Math.PI / 2);   // plano XZ, grosor en Y
  for (let i = 0; i < 5; i++) {
    for (const lado of [-1, 1]) {
      const pivote = new THREE.Group();
      const rayo = new THREE.Mesh(geo, M.rin);
      rayo.rotation.y = lado * 0.11;
      rayo.rotation.z = 0.2;              // concavidad: de la maza hacia la orilla
      rayo.position.y = 0.06;
      rayo.castShadow = true;
      pivote.add(rayo);
      pivote.rotation.y = (i / 5) * Math.PI * 2;
      g.add(pivote);
    }
  }
  const maza = torno([[0.0, 0.17], [0.12, 0.17], [0.19, 0.15], [0.21, 0.08], [0.21, -0.02], [0.0, -0.02]], M.rin, 64);
  maza.castShadow = true;
  g.add(maza);
  return g;
}

function hacerBirlos() {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.026, 0.03, 0.07, 6);
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(geo, M.birlo);
    const a = (i / 5) * Math.PI * 2 + Math.PI / 5;
    b.position.set(Math.cos(a) * 0.145, 0.19, Math.sin(a) * 0.145);
    b.castShadow = true;
    g.add(b);
  }
  return g;
}

function hacerTapon() {
  const geo = new THREE.CylinderGeometry(0.085, 0.09, 0.035, 40);
  const t = new THREE.Mesh(geo, [M.birlo, M.tapon, M.birlo]);
  t.position.y = 0.19;
  return t;
}

// Disco perforado y ventilado
function hacerDisco() {
  const g = new THREE.Group();
  const forma = new THREE.Shape(); forma.absarc(0, 0, 0.62, 0, Math.PI * 2, false);
  const centro = new THREE.Path(); centro.absarc(0, 0, 0.24, 0, Math.PI * 2, true); forma.holes.push(centro);
  for (let anillo = 0; anillo < 3; anillo++) {
    const r = 0.36 + anillo * 0.08, n = 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + anillo * 0.12;
      const h = new THREE.Path(); h.absarc(Math.cos(a) * r, Math.sin(a) * r, 0.015, 0, Math.PI * 2, true); forma.holes.push(h);
    }
  }
  const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.06, bevelEnabled: false, curveSegments: 10 });
  geo.rotateX(-Math.PI / 2);
  // UV planas para el pulido radial
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 1.24 + 0.5, p.getZ(i) / 1.24 + 0.5);
  const disco = new THREE.Mesh(geo, M.disco); disco.castShadow = disco.receiveShadow = true;
  const campana = torno([[0.0, 0.1], [0.2, 0.1], [0.24, 0.06], [0.25, 0.0], [0.0, 0.0]], M.campana, 48);
  g.add(disco, campana);
  return g;
}

// Caliper: arco que abraza el disco (no gira con la rueda)
function hacerCaliper() {
  const forma = new THREE.Shape();
  const a0 = THREE.MathUtils.degToRad(108), a1 = THREE.MathUtils.degToRad(168);
  forma.absarc(0, 0, 0.645, a0, a1, false);
  forma.absarc(0, 0, 0.5, a1, a0, true);
  forma.closePath();
  const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.17, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.035, bevelSegments: 2, curveSegments: 16 });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, M.caliper);
  m.castShadow = true;
  return m;
}

/* ---------- montaje ---------- */
const eje = new THREE.Group();            // convierte el eje Y local en el eje Z del mundo
eje.rotation.x = Math.PI / 2;
const raiz = new THREE.Group();           // orientación y altura de la rueda
raiz.add(eje);
escena.add(raiz);

const piezas = {
  barril: hacerBarril(),
  llanta: hacerLlanta(),
  disco: hacerDisco(),
  cara: hacerCara(),
  birlos: hacerBirlos(),
  tapon: hacerTapon(),
};
piezas.disco.position.y = -0.18;
// Cada pieza va en un soporte que la trae desde lejos; la pieza gira dentro de él
const soportes = {};
for (const [n, pieza] of Object.entries(piezas)) { const s = new THREE.Group(); s.add(pieza); eje.add(s); soportes[n] = s; }
const caliper = hacerCaliper();
caliper.position.y = -0.235;
eje.add(caliper);
const halo = new THREE.Mesh(new THREE.CircleGeometry(0.72, 64), M.giro);
halo.geometry.rotateX(-Math.PI / 2); halo.position.y = 0.245;
soportes.cara.add(halo);

// Piso que recibe la sombra y un reflejo suave
const piso = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.55, color: 0x050203 }));
piso.rotation.x = -Math.PI / 2; piso.position.y = -1.0; piso.receiveShadow = true;
escena.add(piso);
const brillo = new THREE.Mesh(new THREE.CircleGeometry(3.2, 64), new THREE.MeshBasicMaterial({
  map: canvasTex(256, 256, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, "rgba(224,72,67,.35)"); r.addColorStop(0.5, "rgba(126,34,66,.12)"); r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
brillo.rotation.x = -Math.PI / 2; brillo.position.y = -0.995;
escena.add(brillo);

// Polvo suspendido en el aire (misterio)
const nPolvo = movil() ? 140 : 260;
const polvoGeo = new THREE.BufferGeometry();
const pp = new Float32Array(nPolvo * 3);
for (let i = 0; i < nPolvo; i++) { pp[i * 3] = (Math.random() - 0.5) * 12; pp[i * 3 + 1] = Math.random() * 6 - 1.5; pp[i * 3 + 2] = (Math.random() - 0.5) * 10; }
polvoGeo.setAttribute("position", new THREE.BufferAttribute(pp, 3));
const polvo = new THREE.Points(polvoGeo, new THREE.PointsMaterial({ color: 0xf5c8c4, size: 0.018, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
escena.add(polvo);

// Estelas de luces de ciudad
const estelas = [];
for (let i = 0; i < 9; i++) {
  const e = new THREE.Mesh(new THREE.PlaneGeometry(3 + Math.random() * 3, 0.05 + Math.random() * 0.05), new THREE.MeshBasicMaterial({
    map: texEstela, color: i % 3 === 0 ? 0xe04843 : 0xffe6dc, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  e.position.set((Math.random() - 0.5) * 16, Math.random() * 3 - 0.4, -3 - Math.random() * 5);
  e.userData.v = 8 + Math.random() * 14;
  escena.add(e); estelas.push(e);
}

/* ---------- coreografía: dónde está cada pieza según el scroll ----------
   Cada pieza llega desde su posición "explotada" (dx, dy, dz en el mundo y giros)
   durante su tramo [a, b] del scroll. */
const LLEGADAS = {
  barril: { a: 0.0, b: 0.2, desde: [0.6, 0.5, -6], giro: [0.0, 1.2, 0] },
  llanta: { a: 0.16, b: 0.34, desde: [-5.5, 1.2, 1.5], giro: [0.4, -2.2, 0.6] },
  disco:  { a: 0.3, b: 0.46, desde: [5.2, -0.6, -2.5], giro: [1.4, 0, 3] },
  cara:   { a: 0.42, b: 0.58, desde: [0, 0, 6.5], giro: [0, 0, -2.4] },
  birlos: { a: 0.56, b: 0.64, desde: [0, 0, 2.2], giro: [0, 0, 4] },
  tapon:  { a: 0.62, b: 0.7, desde: [0, 0.3, 2.8], giro: [0, 0, 9] },
};
const CALIPER = { a: 0.36, b: 0.5, desde: [0, 4.5, -1.2] };

// Cada pieza vive dentro de "rueda" (eje local): convertimos el desplazamiento del mundo a local
const aLocal = (v) => new THREE.Vector3(v[0], v[2], -v[1]);   // mundo (x, y, z) → local del eje girado 90°

function colocar(nombre, p) {
  const obj = soportes[nombre];
  const L = LLEGADAS[nombre];
  const t = tramo(p, L.a, L.b);
  const k = eBack(eOut(t) * 0.999 + 0.001 * t);
  const d = aLocal(L.desde);
  obj.position.set(d.x * (1 - k), d.y * (1 - k), d.z * (1 - k));
  obj.rotation.set(L.giro[0] * (1 - eOut(t)), L.giro[1] * (1 - eOut(t)), L.giro[2] * (1 - eOut(t)));
  obj.visible = t > 0.001;
  obj.scale.setScalar(mezcla(0.85, 1, eOut(t)));
}

/* ---------- HUD y capítulos (HTML encima del lienzo) ---------- */
const capitulos = [...seccion.querySelectorAll(".ens-cap")];
const hud = {
  rpm: document.getElementById("hudRpm"),
  torque: document.getElementById("hudTorque"),
  piezas: document.getElementById("hudPiezas"),
  barra: document.getElementById("hudBarra"),
};
const TRAMOS_CAP = [[0, 0.17], [0.17, 0.36], [0.36, 0.56], [0.56, 0.76], [0.76, 1.01]];

/* ---------- bucle ---------- */
let quieto = 0, muestras = 0, sumaDt = 0;
let objetivo = 0, actual = 0, visible = false, ancho = 0, alto = 0, angulo = 0, ultimo = performance.now();

function medir() {
  const r = lienzo.getBoundingClientRect();
  if (r.width === ancho && r.height === alto) return;
  ancho = r.width; alto = r.height;
  renderer.setSize(ancho, alto, false);
  camara.aspect = ancho / alto;
  camara.fov = camara.aspect < 0.8 ? 44 : 32;     // en celular se abre un poco el lente
  camara.updateProjectionMatrix();
}
let secTop = 0, recorrido = 1;
function medirSeccion() {
  secTop = seccion.getBoundingClientRect().top + scrollY;
  recorrido = Math.max(1, seccion.offsetHeight - innerHeight);
}
medirSeccion();
addEventListener("resize", medirSeccion);
new ResizeObserver(medirSeccion).observe(document.body);
const progresoScroll = () => clamp((scrollY - secTop) / recorrido);

function cuadro(ahora) {
  const dt = Math.min(0.05, (ahora - ultimo) / 1000); ultimo = ahora;
  if (!visible) { requestAnimationFrame(cuadro); return; }
  medir();
  objetivo = progresoScroll();
  const antes = actual;
  actual += (objetivo - actual) * (1 - Math.exp(-dt * (reduce ? 60 : 6.5)));   // inercia: el scroll se siente con peso
  if (Math.abs(objetivo - actual) < 0.00005) actual = objetivo;
  const p = reduce ? 1 : actual;
  const moviendo = Math.abs(actual - antes) > 0.00002;
  // Sin scroll y sin giro rápido, basta con 30 cuadros por segundo (ahorra batería y GPU)
  quieto = moviendo ? 0 : quieto + 1;
  const rapido = p > 0.72;
  if (!moviendo && !rapido && (quieto % 2 === 1)) { requestAnimationFrame(cuadro); return; }
  if (moviendo && p < 0.75) renderer.shadowMap.needsUpdate = true;

  // Piezas
  for (const n in LLEGADAS) colocar(n, p);
  const tc = eBack(eOut(tramo(p, CALIPER.a, CALIPER.b)));
  const dc = aLocal(CALIPER.desde);
  caliper.position.set(dc.x * (1 - tc), -0.235 + dc.y * (1 - tc), dc.z * (1 - tc));
  caliper.visible = p > CALIPER.a;

  // Giro: lento al armar, acelera al final (con desenfoque)
  const vel = mezcla(0.25, 0, tramo(p, 0.02, 0.7)) + eInOut(tramo(p, 0.74, 0.92)) * 38;
  angulo += vel * dt;
  for (const n in piezas) piezas[n].rotation.y = -angulo;
  halo.rotation.y = -angulo * 0.15;
  M.giro.opacity = clamp((vel - 6) / 20) * 0.9;
  piezas.cara.children.forEach(c => { if (c.isGroup) c.visible = M.giro.opacity < 0.85; });

  // Cámara: de un primer plano oscuro a un 3/4 bajo, como toma de comercial
  const orb = mezcla(0.55, -0.6, eInOut(tramo(p, 0.0, 0.72))) + eInOut(tramo(p, 0.72, 1)) * 0.25;
  const dist = mezcla(3.4, movil() ? 6.2 : 5.1, eInOut(tramo(p, 0.0, 0.5))) - eInOut(tramo(p, 0.86, 1)) * (movil() ? 0.8 : 1.1);
  const alturaCam = mezcla(0.9, -0.25, eInOut(tramo(p, 0.3, 0.9)));
  const vibra = M.giro.opacity * 0.012;
  const tv = ahora / 1000;
  camara.position.set(Math.sin(orb) * dist + Math.sin(tv * 53) * vibra, alturaCam + Math.sin(tv * 71) * vibra, Math.cos(orb) * dist);
  camara.lookAt(0, mezcla(0.05, -0.05, p), 0);
  const corrido = camara.aspect > 1.1 ? mezcla(0.0, 0.85, eInOut(tramo(p, 0.08, 0.3))) : 0;
  raiz.position.set(corrido, camara.aspect > 1.1 ? 0 : 0.35, 0);
  raiz.rotation.y = mezcla(-0.35, 0.2, eInOut(tramo(p, 0.2, 0.8)));

  // Luz: de la oscuridad total a estudio
  const enciende = eInOut(tramo(p, 0.0, 0.3));
  renderer.toneMappingExposure = mezcla(0.25, 1.05, enciende);
  clave.intensity = mezcla(0, 260, enciende);
  contra.intensity = mezcla(4, 34, eOut(tramo(p, 0.1, 0.5))) * (1 + M.giro.opacity * 0.6);
  vino.intensity = mezcla(0, 14, enciende);
  barrido.intensity = mezcla(140, 0, tramo(p, 0.15, 0.35));
  const s = ahora / 1000;
  barrido.target.position.set(Math.sin(s * 0.7) * 1.4, Math.cos(s * 0.5) * 0.6, 0);
  brillo.material.opacity = enciende * 0.9 + M.giro.opacity * 0.5;
  polvo.material.opacity = 0.55 - enciende * 0.25;
  polvo.rotation.y += dt * 0.02;
  polvo.position.x = -M.giro.opacity * ((s * 3) % 4);

  // Estelas: solo cuando la rueda va "rodando"
  const viaje = eInOut(tramo(p, 0.8, 0.95));
  estelas.forEach(e => {
    e.position.x -= e.userData.v * dt * (0.2 + viaje * 2.4);
    if (e.position.x < -10) e.position.x = 10;
    e.material.opacity = viaje * 0.85;
  });

  // HUD
  const pzs = Object.values(LLEGADAS).filter(L => p >= L.b - 0.01).length + (p >= CALIPER.b - 0.01 ? 1 : 0);
  if (hud.rpm) hud.rpm.textContent = String(Math.round(vel * 95)).padStart(4, "0");
  if (hud.torque) hud.torque.textContent = (eOut(tramo(p, 0.56, 0.7)) * 120).toFixed(0);
  if (hud.piezas) hud.piezas.textContent = pzs + "/7";
  if (hud.barra) hud.barra.style.transform = `scaleX(${p.toFixed(3)})`;
  capitulos.forEach((c, i) => {
    const [a, b] = TRAMOS_CAP[i];
    c.classList.toggle("on", p >= a && p < b);
  });

  renderer.render(escena, camara);
  // Calidad adaptativa: cada 40 cuadros revisa el promedio y ajusta la resolución
  if (moviendo || rapido) {
    sumaDt += dt; muestras++;
    if (muestras >= 40) {
      const prom = sumaDt / muestras; sumaDt = 0; muestras = 0;
      const nuevo = prom > 0.022 ? Math.max(0.6, pr - 0.2) : prom < 0.0135 ? Math.min(PR_MAX, pr + 0.1) : pr;
      if (Math.abs(nuevo - pr) > 0.01) { pr = nuevo; renderer.setPixelRatio(pr); ancho = 0; renderer.shadowMap.needsUpdate = true; }
    }
  }
  requestAnimationFrame(cuadro);
}

new IntersectionObserver(([e]) => {
  visible = e.isIntersecting;
  document.documentElement.classList.toggle("en-ensamble", visible);
  if (visible) { renderer.shadowMap.needsUpdate = true; ultimo = performance.now(); }
}, { rootMargin: "0px" }).observe(seccion);
renderer.shadowMap.needsUpdate = true;
addEventListener("resize", () => { ancho = 0; });
seccion.classList.add("ens-listo");
requestAnimationFrame(cuadro);
