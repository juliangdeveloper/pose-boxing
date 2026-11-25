import { createPoseEngine, STATUS } from "../vendor/pose-engine/index.js?v=0.6.0";
import { DEFAULT_POSES } from "./defaults.js?v=1.1.0";
import { ACTIVE_ADAPTER_ID, getAdapter, createKeyDispatcher, isHold, PULSE_MS } from "./adapters.js?v=1.1.0";
import { itemsForLibrary, loadMapping, saveMapping, actionsForToken } from "./mapping.js?v=1.1.0";
import { createCameraOverlay } from "./overlay.js?v=1.1.0";

const SPEED_KEY = "pose-boxing.speed";
const COLLAPSE_KEY = "pose-boxing.collapsed";
const CALIBRATION_KEY = "pose-engine.calibration";
const LIBRARY_KEY = "pose-engine.library";
const SPEED_MIN = 0.5;
const SPEED_MAX = 1;
const SPEED_DEFAULT = 1;
const SPEED_STEP = 10;
const SECTION_MAPPING = "mapping";
const SECTION_OPTIONS = "options";
const CLOSE_PROXIMITY = 0.4;
const PERCENT = 100;

const adapter = getAdapter(ACTIVE_ADAPTER_ID);

const video = document.getElementById("video");
const canvas = document.getElementById("skeleton");
const stage = document.getElementById("stage");
const alertEl = document.getElementById("stage-alert");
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

function poseById(id) {
  const found = library.poses.find((p) => p.id === id);
  if (found) return found;
  return library.poses.find((p) => p.id === id) || null;
}

function nameFor(id) {
  const pose = library.poses.find((p) => p.id === id);
  if (pose) return pose.name || pose.id;
  const mov = library.movements.find((m) => m.id === id);
  return mov ? mov.name || mov.id : "";
}

function items() {
  return itemsForLibrary(library);
}

let mapping = loadMapping(adapter, items());
let speed = (function () {
  const v = parseFloat(loadJSON(SPEED_KEY, SPEED_DEFAULT));
  return v >= SPEED_MIN && v <= SPEED_MAX ? Math.round(v * SPEED_STEP) / SPEED_STEP : SPEED_DEFAULT;
})();

const engine = createPoseEngine({
  video,
  poses: library.poses,
  movements: library.movements,
  calibration: loadJSON(CALIBRATION_KEY, null),
});

const dispatcher = createKeyDispatcher({ pulseMs: PULSE_MS });
const active = new Set();

function collapseState() {
  const saved = loadJSON(COLLAPSE_KEY, null);
  const base = { [SECTION_MAPPING]: true, [SECTION_OPTIONS]: true };
  if (!saved || typeof saved !== "object") return base;
  return Object.assign(base, saved);
}

function applyCollapse() {
  const state = collapseState();
  document.querySelectorAll(".collapse").forEach((node) => {
    const section = node.dataset.section;
    const open = state[section] !== false;
    node.dataset.open = open ? "true" : "false";
    const toggle = node.querySelector(".collapse-toggle");
    if (toggle) toggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
}

document.querySelectorAll(".collapse-toggle").forEach((toggle) => {
  toggle.addEventListener("click", () => {
    const node = toggle.closest(".collapse");
    const section = node.dataset.section;
    const state = collapseState();
    state[section] = node.dataset.open === "false";
    localStorage.setItem(COLLAPSE_KEY, JSON.stringify(state));
    applyCollapse();
  });
});

function renderMapping() {
  mappingEl.textContent = "";
  const list = items();
  adapter.actions.forEach((action) => {
    const wrap = document.createElement("div");
    wrap.className = "action";
    const name = document.createElement("div");
    name.className = "action-name";
    name.textContent = action.name;
    wrap.appendChild(name);
    const chips = document.createElement("div");
    chips.className = "chips";
    list.forEach((item) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip";
      chip.textContent = item.name;
      const on = (mapping[action.id] || []).indexOf(item.token) >= 0;
      chip.setAttribute("aria-pressed", on ? "true" : "false");
      chip.addEventListener("click", () => {
        if (!mapping[action.id]) mapping[action.id] = [];
        const i = mapping[action.id].indexOf(item.token);
        if (i >= 0) mapping[action.id].splice(i, 1);
        else mapping[action.id].push(item.token);
        saveMapping(adapter, mapping);
        chip.setAttribute("aria-pressed", mapping[action.id].indexOf(item.token) >= 0 ? "true" : "false");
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
  speed = parseFloat(speedEl.value) || SPEED_DEFAULT;
  applySpeed();
});

document.getElementById("reset").addEventListener("click", () => {
  mapping = loadMapping(adapter, items());
  const fresh = {};
  adapter.actions.forEach((a) => { fresh[a.id] = (adapter.defaultMapping[a.id] || []).slice(); });
  mapping = fresh;
  speed = SPEED_DEFAULT;
  saveMapping(adapter, mapping);
  renderMapping();
  applySpeed();
});

function syncHolds() {
  adapter.actions.forEach((action) => {
    if (!isHold(action)) return;
    const want = (mapping[action.id] || []).some((t) => active.has(t));
    if (want) dispatcher.keyDown(action);
    else dispatcher.keyUp(action);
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
  actionsForToken(adapter, mapping, token).forEach((action) => {
    if (!isHold(action)) dispatcher.pulse(action);
  });
});

engine.on("rep", (r) => {
  if (!triggerable()) return;
  actionsForToken(adapter, mapping, "movement:" + r.movement).forEach((action) => dispatcher.pulse(action));
});

function ghostTarget(frame) {
  if (!frame || engine.calibrating()) return null;
  const snap = frame.movements || {};
  let bestMove = null;
  Object.keys(snap).forEach((id) => {
    const s = snap[id];
    if (s.step >= 0 && (!bestMove || s.lastAt > bestMove.lastAt)) bestMove = s;
  });
  if (bestMove && bestMove.sequence && bestMove.sequence.length) {
    const idx = bestMove.step >= 0 ? (bestMove.step + 1) % bestMove.sequence.length : 0;
    return bestMove.sequence[idx];
  }
  if (frame.active && frame.active.id) return frame.active.id;
  if (frame.best && frame.best.id) return frame.best.id;
  return null;
}

const overlay = createCameraOverlay({
  canvas,
  stage,
  video,
  alertEl,
  getPoseById: poseById,
  getTargetPoseId: ghostTarget,
  isCalibrating: () => engine.calibrating(),
});

let lastFrame = null;
let running = false;

function resizeCanvas() {
  overlay.resize();
  if (lastFrame) overlay.draw(lastFrame);
}

new ResizeObserver(resizeCanvas).observe(stage);
window.addEventListener("resize", resizeCanvas);

engine.on("frame", (f) => {
  lastFrame = f;
  overlay.draw(f);
  overlay.updateAlert(f, running);
  if (engine.calibrating()) {
    statusEl.textContent = "Calibrando: quieto en la pose T";
    return;
  }
  const best = f.best;
  if (best && best.proximity > CLOSE_PROXIMITY) {
    statusEl.textContent = nameFor(best.id) + " " + Math.round(best.proximity * PERCENT) + "%";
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

function setRunning(on) {
  running = on;
  camBtn.textContent = on ? "Parar" : "Cámara";
  video.classList.toggle("mirrored", on);
  if (!on) overlay.clear();
}

camBtn.addEventListener("click", async () => {
  if (running) {
    engine.stop();
    setRunning(false);
    return;
  }
  statusEl.textContent = "Cargando detector…";
  try {
    await engine.start({ source: "camera" });
    setRunning(true);
    if (!engine.getCalibration()) engine.startCalibration();
  } catch (e) {
    setRunning(false);
  }
});

document.getElementById("calibrate").addEventListener("click", () => {
  if (!running) return;
  engine.startCalibration();
});

window.poseBoxingAudioAway = (away) => {
  if (away && running) {
    engine.stop();
    setRunning(false);
  }
};

window.PoseBoxing = {
  version: GAME_VERSION,
  adapter: adapter.id,
  engine,
  feed: (result, t, w, h) => engine.feed(result, t, w, h),
  mapping: () => JSON.parse(JSON.stringify(mapping)),
  items: () => items().map((i) => i.token),
  speed: () => speed,
};

versionEl.textContent = GAME_VERSION;
applyCollapse();
renderMapping();
applySpeed();
resizeCanvas();
