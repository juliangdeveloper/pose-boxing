import { createPoseEngine, STATUS } from "../vendor/pose-engine/index.js?v=0.4.0";
import { ACTIONS, DEFAULT_MAPPING, DEFAULT_POSES } from "./defaults.js?v=1.0.0";

const MAPPING_KEY = "pose-boxing.mapping";
const SPEED_KEY = "pose-boxing.speed";
const CALIBRATION_KEY = "pose-engine.calibration";
const LIBRARY_KEY = "pose-engine.library";
const BONE = "rgba(255,255,255,0.85)";
const BONE_LEFT = "#3ddc97";
const BONE_RIGHT = "#5aa9ff";
const JOINT = "#ffffff";
const JOINT_RADIUS = 4;
const BONE_WIDTH = 4;
const MIN_VIS = 0.4;
const MAX_DPR = 2;
const PULSE_MS = 90;

const video = document.getElementById("video");
const canvas = document.getElementById("skeleton");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("capture-status");
const mappingEl = document.getElementById("mapping");
const speedEl = document.getElementById("speed");
const versionEl = document.getElementById("version");

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function libraryFromStore() {
  const data = loadJSON(LIBRARY_KEY, null);
  if (!data) return { poses: [], movements: [] };
  const poses = (Array.isArray(data) ? data : data.poses || []).filter((p) => p && p.id && p.seg);
  const movements = (Array.isArray(data) ? [] : data.movements || []).filter((m) => m && m.id && Array.isArray(m.sequence));
  return { poses, movements };
}

const stored = libraryFromStore();
const library = {
  poses: DEFAULT_POSES.concat(stored.poses.filter((p) => !DEFAULT_POSES.some((d) => d.id === p.id))),
  movements: stored.movements,
};

function items() {
  const out = library.poses.map((p) => ({ token: "pose:" + p.id, name: p.name || p.id }));
  return out.concat(library.movements.map((m) => ({ token: "movement:" + m.id, name: m.name || m.id })));
}

function defaultMapping() {
  const out = {};
  ACTIONS.forEach((a) => {
    out[a.id] = (DEFAULT_MAPPING[a.id] || []).map((id) => "pose:" + id);
  });
  return out;
}

function loadMapping() {
  const saved = loadJSON(MAPPING_KEY, null);
  const base = defaultMapping();
  if (!saved || typeof saved !== "object") return base;
  const valid = new Set(items().map((i) => i.token));
  ACTIONS.forEach((a) => {
    const list = Array.isArray(saved[a.id]) ? saved[a.id].filter((t) => valid.has(t)) : null;
    if (list) base[a.id] = Array.from(new Set(list));
  });
  return base;
}

let mapping = loadMapping();
let speed = (function () {
  const v = parseFloat(loadJSON(SPEED_KEY, 1));
  return v >= 0.5 && v <= 1 ? Math.round(v * 10) / 10 : 1;
})();

const engine = createPoseEngine({
  video,
  poses: library.poses,
  movements: library.movements,
  calibration: loadJSON(CALIBRATION_KEY, null),
});

function renderMapping() {
  mappingEl.textContent = "";
  const list = items();
  ACTIONS.forEach((a) => {
    const wrap = document.createElement("div");
    wrap.className = "action";
    const name = document.createElement("div");
    name.className = "action-name";
    name.textContent = a.name;
    wrap.appendChild(name);
    const chips = document.createElement("div");
    chips.className = "chips";
    list.forEach((item) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip";
      chip.textContent = item.name;
      const on = mapping[a.id].indexOf(item.token) >= 0;
      chip.setAttribute("aria-pressed", on ? "true" : "false");
      chip.addEventListener("click", () => {
        const i = mapping[a.id].indexOf(item.token);
        if (i >= 0) mapping[a.id].splice(i, 1);
        else mapping[a.id].push(item.token);
        localStorage.setItem(MAPPING_KEY, JSON.stringify(mapping));
        chip.setAttribute("aria-pressed", mapping[a.id].indexOf(item.token) >= 0 ? "true" : "false");
      });
      chips.appendChild(chip);
    });
    wrap.appendChild(chips);
    mappingEl.appendChild(wrap);
  });
}

function applySpeed() {
  localStorage.setItem(SPEED_KEY, JSON.stringify(speed));
  speedEl.value = String(speed);
  document.dispatchEvent(new CustomEvent("pb:speed", { detail: speed }));
}

speedEl.addEventListener("change", () => {
  speed = parseFloat(speedEl.value) || 1;
  applySpeed();
});

document.getElementById("reset").addEventListener("click", () => {
  mapping = defaultMapping();
  speed = 1;
  localStorage.setItem(MAPPING_KEY, JSON.stringify(mapping));
  renderMapping();
  applySpeed();
});

const held = new Set();
const active = new Set();

function keyDown(code) {
  if (held.has(code)) return;
  held.add(code);
  document.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true }));
}

function keyUp(code) {
  if (!held.delete(code)) return;
  document.dispatchEvent(new KeyboardEvent("keyup", { code, bubbles: true }));
}

function pulse(code) {
  document.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true }));
  setTimeout(() => document.dispatchEvent(new KeyboardEvent("keyup", { code, bubbles: true })), PULSE_MS);
}

function actionFor(token) {
  const out = [];
  ACTIONS.forEach((a) => {
    if (mapping[a.id].indexOf(token) >= 0) out.push(a);
  });
  return out;
}

function syncHolds() {
  ACTIONS.forEach((a) => {
    if (!a.hold) return;
    const want = mapping[a.id].some((t) => active.has(t));
    if (want) keyDown(a.key);
    else keyUp(a.key);
  });
}

function triggerable() {
  return !engine.calibrating() && !engine.capturing();
}

engine.on("pose", (p) => {
  const token = "pose:" + p.id;
  if (p.type === "enter") active.add(token);
  else active.delete(token);
  syncHolds();
  if (p.type !== "enter" || !triggerable()) return;
  actionFor(token).forEach((a) => {
    if (!a.hold) pulse(a.key);
  });
});

engine.on("rep", (r) => {
  if (!triggerable()) return;
  actionFor("movement:" + r.movement).forEach((a) => pulse(a.key));
});

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  const w = Math.round(canvas.clientWidth * dpr);
  const h = Math.round(canvas.clientHeight * dpr);
  if (w === canvas.width && h === canvas.height) return;
  canvas.width = w;
  canvas.height = h;
  if (lastFrame) drawSkeleton(lastFrame);
}
new ResizeObserver(resizeCanvas).observe(canvas);

let lastFrame = null;

function drawSkeleton(frame) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const lm = frame && frame.landmarks;
  if (!lm) return;
  const dpr = canvas.width / Math.max(canvas.clientWidth, 1);
  const pts = lm.map((p) => (p ? { x: frame.mirrored ? 1 - p.x : p.x, y: p.y } : null));
  const seen = pts.filter((p) => p && isFinite(p.x) && isFinite(p.y));
  if (!seen.length) return;
  const xs = seen.map((p) => p.x);
  const ys = seen.map((p) => p.y);
  const xMin = Math.min.apply(null, xs);
  const xMax = Math.max.apply(null, xs);
  const yMin = Math.min.apply(null, ys);
  const yMax = Math.max.apply(null, ys);
  const box = (Math.max(xMax - xMin, yMax - yMin) || 1) * 1.28;
  const cx = (xMin + xMax) / 2;
  const cy = (yMin + yMax) / 2;
  const px = (i) => ({
    x: ((pts[i].x - cx) / box + 0.5) * canvas.width,
    y: ((pts[i].y - cy) / box + 0.5) * canvas.height,
  });
  const pxXY = (x, y) => ({
    x: ((x - cx) / box + 0.5) * canvas.width,
    y: ((y - cy) / box + 0.5) * canvas.height,
  });
  const midShoulder = pxXY((pts[11].x + pts[12].x) / 2, (pts[11].y + pts[12].y) / 2);
  const midShoulderVis = Math.min(lm[11].visibility, lm[12].visibility);
  const bones = [
    [11, 12, BONE], [11, 23, BONE], [12, 24, BONE], [23, 24, BONE],
    [11, 13, BONE_LEFT], [13, 15, BONE_LEFT],
    [12, 14, BONE_RIGHT], [14, 16, BONE_RIGHT],
    [23, 25, BONE], [25, 27, BONE], [24, 26, BONE], [26, 28, BONE],
    [0, 11, BONE], [0, 12, BONE],
  ];
  ctx.lineWidth = BONE_WIDTH * dpr;
  ctx.lineCap = "round";
  bones.forEach(([a, b, color]) => {
    const pa = lm[a];
    const pb = lm[b];
    if (!pa || !pb || pa.visibility < MIN_VIS || pb.visibility < MIN_VIS) return;
    const A = px(a);
    const B = px(b);
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(B.x, B.y);
    ctx.stroke();
  });
  if (midShoulderVis >= MIN_VIS) {
    const nose = lm[0];
    if (nose && nose.visibility >= MIN_VIS) {
      const A = px(0);
      ctx.strokeStyle = BONE;
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.lineTo(midShoulder.x, midShoulder.y);
      ctx.stroke();
    }
  }
  ctx.fillStyle = JOINT;
  pts.forEach((p, i) => {
    if (!p || lm[i].visibility < MIN_VIS) return;
    const q = px(i);
    ctx.beginPath();
    ctx.arc(q.x, q.y, JOINT_RADIUS * dpr, 0, Math.PI * 2);
    ctx.fill();
  });
  const nose = lm[0];
  if (nose && nose.visibility >= MIN_VIS) {
    const q = px(0);
    ctx.beginPath();
    ctx.arc(q.x, q.y, JOINT_RADIUS * 3 * dpr, 0, Math.PI * 2);
    ctx.strokeStyle = BONE;
    ctx.lineWidth = BONE_WIDTH * 0.75 * dpr;
    ctx.stroke();
  }
}

function nameFor(id) {
  const pose = library.poses.find((p) => p.id === id);
  if (pose) return pose.name || pose.id;
  const mov = library.movements.find((m) => m.id === id);
  return mov ? mov.name || mov.id : "";
}

engine.on("frame", (f) => {
  lastFrame = f;
  drawSkeleton(f);
  if (engine.calibrating()) {
    statusEl.textContent = "Calibrando: quieto en la pose T";
    return;
  }
  const best = f.best;
  if (best && best.proximity > 0.4) {
    statusEl.textContent = nameFor(best.id) + " " + Math.round(best.proximity * 100) + "%";
  } else {
    statusEl.textContent = "Sin pose";
  }
});

engine.on("status", (s) => {
  if (s.state === STATUS.LOADING_MODEL) statusEl.textContent = "Cargando detector…";
  else if (s.state === STATUS.OPENING_CAMERA) statusEl.textContent = "Abriendo cámara…";
  else if (s.state === STATUS.RUNNING) statusEl.textContent = "Cámara activa";
  else if (s.state === STATUS.STOPPED) statusEl.textContent = "Cámara apagada";
});

engine.on("calibration", (c) => {
  if (c.result === "calibrated" && c.calibration) {
    localStorage.setItem(CALIBRATION_KEY, JSON.stringify(c.calibration));
    statusEl.textContent = "Calibración guardada";
  } else if (c.state === "waiting") {
    statusEl.textContent = "Calibrando: muestra la pose T";
  }
});

engine.on("error", (e) => {
  const messages = {
    "camera-denied": "Permiso de cámara denegado",
    "camera-not-found": "Sin cámara",
    "camera-in-use": "Cámara ocupada",
    "model-failed": "No se pudo cargar el detector",
    "detect-failed": "Fallo de detección",
    "no-video": "Sin video",
  };
  statusEl.textContent = messages[e.code] || "Error de cámara";
});

const camBtn = document.getElementById("cam");
let running = false;

camBtn.addEventListener("click", async () => {
  if (running) {
    engine.stop();
    running = false;
    camBtn.textContent = "Cámara";
    return;
  }
  statusEl.textContent = "Cargando detector…";
  try {
    await engine.start({ source: "camera" });
    running = true;
    camBtn.textContent = "Parar";
    if (!engine.getCalibration()) engine.startCalibration();
  } catch (e) {
    running = false;
  }
});

document.getElementById("calibrate").addEventListener("click", () => {
  if (!running) return;
  engine.startCalibration();
});

window.poseBoxingAudioAway = (away) => {
  if (away && running) {
    engine.stop();
    running = false;
    camBtn.textContent = "Cámara";
  }
};

window.PoseBoxing = {
  version: GAME_VERSION,
  engine,
  feed: (result, t, w, h) => engine.feed(result, t, w, h),
  mapping: () => JSON.parse(JSON.stringify(mapping)),
  items: () => items().map((i) => i.token),
  speed: () => speed,
};

versionEl.textContent = GAME_VERSION;
renderMapping();
applySpeed();
resizeCanvas();
