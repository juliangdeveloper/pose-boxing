import { createPoseEngine, STATUS } from "../vendor/pose-engine/index.js?v=0.6.1";
import { DEFAULT_POSES } from "./defaults.js?v=1.3.0";
import { ACTIVE_ADAPTER_ID, WEB_URL_KEY, getAdapter, isWebAdapter, isHoldCombo, createComboDispatcher, normalizeUrl, originOfUrl, adapterIdForUrl, makeWebAdapter, isIframeReachable, TRIGGER, isNativeBridge, nativeRectOf, nativePost } from "./adapters.js?v=1.3.0";
import { itemsForLibrary, loadMapping, saveMapping, comboFor, setCombo, removeCombo, TOKEN_POSE } from "./mapping.js?v=1.3.0";
import { KEY_PRESETS, comboLabel, normalizeCombo, createComboCapture } from "./keys.js?v=1.3.0";
import { readLibrary, writeLibrary, mergeLibrary, customPosesOf, createPoseFromFeatures, nextPoseName } from "./library.js?v=1.3.0";
import { createCameraOverlay } from "./overlay.js?v=1.3.0";
const SPEED_KEY = "pose-boxing.speed";
const COLLAPSE_KEY = "pose-boxing.collapsed";
const CALIBRATION_KEY = "pose-engine.calibration";
const SPEED_MIN = 0.5;
const SPEED_MAX = 1;
const SPEED_DEFAULT = 1;
const SPEED_STEP = 10;
const SECTION_GAME = "game";
const SECTION_POSES = "poses";
const SECTION_MAPPING = "mapping";
const SECTION_OPTIONS = "options";
const CLOSE_PROXIMITY = 0.4;
const PERCENT = 100;
const POSE_NAME_PREFIX = "Mi pose";
const WEB_ALERT_CROSS = "Esta página no acepta eventos de teclado: pertenece a otro sitio.";
const WEB_ALERT_EMPTY = "Escribe una URL válida que empiece por http:// o https://";
const MODE_PRESS_LABEL = "Pulsar";
const MODE_HOLD_LABEL = "Mantener";
const ASSIGN_HINT = "Pulsa la combinación en tu teclado o toca las teclas.";
let stored = readLibrary();
let library = mergeLibrary(DEFAULT_POSES, stored);
let adapter = getAdapter(ACTIVE_ADAPTER_ID);
function readWebUrl() {
  try {
    return localStorage.getItem(WEB_URL_KEY) || "";
  } catch (e) {
    return "";
  }
}
let webUrl = readWebUrl();
function items() {
  return itemsForLibrary(library);
}
let mapping = loadMapping(adapter, items());
let speed = (function () {
  try {
    const raw = localStorage.getItem(SPEED_KEY);
    const v = raw ? parseFloat(JSON.parse(raw)) : SPEED_DEFAULT;
    return v >= SPEED_MIN && v <= SPEED_MAX ? Math.round(v * SPEED_STEP) / SPEED_STEP : SPEED_DEFAULT;
  } catch (e) {
    return SPEED_DEFAULT;
  }
})();
const video = document.getElementById("video");
const canvas = document.getElementById("skeleton");
const stage = document.getElementById("stage");
const alertEl = document.getElementById("stage-alert");
const statusEl = document.getElementById("capture-status");
const mappingEl = document.getElementById("mapping");
const speedEl = document.getElementById("speed");
const versionEl = document.getElementById("version");
const customPosesEl = document.getElementById("custom-poses");
const captureBtn = document.getElementById("capture-pose");
const captureStopBtn = document.getElementById("capture-stop");
const captureHint = document.getElementById("capture-hint");
const captureSeconds = document.getElementById("capture-seconds");
const poseEditor = document.getElementById("pose-editor");
const poseNameInput = document.getElementById("pose-name");
const poseSaveBtn = document.getElementById("pose-save");
const poseRetryBtn = document.getElementById("pose-retry");
const poseDiscardBtn = document.getElementById("pose-discard");
const tabBoxing = document.getElementById("tab-boxing");
const tabWeb = document.getElementById("tab-web");
const webUrlInput = document.getElementById("web-url");
const webGoBtn = document.getElementById("web-go");
const webCloseBtn = document.getElementById("web-close");
const webOriginEl = document.getElementById("web-origin");
const webAlertEl = document.getElementById("web-alert");
const webFrame = document.getElementById("web-frame");
const webWrap = document.getElementById("web-wrap");
const gameContent = document.getElementById("game-content");
const engine = createPoseEngine({
  video,
  poses: library.poses,
  movements: library.movements,
  calibration: (function () {
    try {
      const raw = localStorage.getItem(CALIBRATION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  })(),
});
const dispatcher = createComboDispatcher({
  getFrame: () => webFrame,
  onUnreachable: () => showWebAlert(WEB_ALERT_CROSS),
});
const activeTokens = new Set();
const holdRef = new Map();
let selectedPoseId = null;
let pendingFeatures = null;
let pendingReplaceId = null;
let assignToken = null;
let assignDraftKeys = [];
let assignDraftMode = TRIGGER.PRESS;
let running = false;
let lastFrame = null;
function poseById(id) {
  return library.poses.find((p) => p.id === id) || null;
}
function nameFor(id) {
  const pose = library.poses.find((p) => p.id === id);
  if (pose) return pose.name || pose.id;
  const mov = library.movements.find((m) => m.id === id);
  return mov ? mov.name || mov.id : "";
}
function isCustomPose(id) {
  return customPosesOf(readLibrary(), DEFAULT_POSES).some((p) => p.id === id);
}
function syncLibraryToEngine() {
  engine.setPoses(library.poses);
  engine.setMovements(library.movements);
}
function collapseState() {
  let saved = null;
  try {
    const raw = localStorage.getItem(COLLAPSE_KEY);
    saved = raw ? JSON.parse(raw) : null;
  } catch (e) {
    saved = null;
  }
  const base = { [SECTION_GAME]: true, [SECTION_POSES]: true, [SECTION_MAPPING]: true, [SECTION_OPTIONS]: true };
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
function modeLabel(combo) {
  if (!combo) return "";
  return combo.mode === TRIGGER.HOLD ? MODE_HOLD_LABEL : MODE_PRESS_LABEL;
}
function comboText(token) {
  const combo = comboFor(mapping, token);
  if (!combo) return "Sin asignar";
  return comboLabel(combo.keys) + " · " + modeLabel(combo);
}
const comboCapture = createComboCapture({
  onChange: (keys) => {
    assignDraftKeys = normalizeCombo(keys);
    refreshAssignPanel();
  },
  onDone: (keys) => {
    assignDraftKeys = normalizeCombo(keys);
    refreshAssignPanel();
  },
  onCancel: () => {},
});
function refreshAssignPanel() {
  if (!assignToken) return;
  const row = mappingEl.querySelector('[data-token="' + assignToken + '"]');
  if (!row) return;
  const preview = row.querySelector(".assign-preview");
  if (preview) preview.textContent = assignDraftKeys.length ? comboLabel(assignDraftKeys) : "Elige las teclas";
  const grid = row.querySelector(".key-grid");
  if (grid) {
    grid.querySelectorAll(".key-chip").forEach((chip) => {
      const on = assignDraftKeys.indexOf(chip.dataset.code) >= 0;
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  const pressBtn = row.querySelector('[data-mode="press"]');
  const holdBtn = row.querySelector('[data-mode="hold"]');
  if (pressBtn) pressBtn.setAttribute("aria-pressed", assignDraftMode === TRIGGER.PRESS ? "true" : "false");
  if (holdBtn) holdBtn.setAttribute("aria-pressed", assignDraftMode === TRIGGER.HOLD ? "true" : "false");
}
function closeAssign() {
  comboCapture.stop();
  assignToken = null;
  assignDraftKeys = [];
  renderMapping();
}
function openAssign(token, item) {
  comboCapture.stop();
  if (assignToken === token) {
    closeAssign();
    return;
  }
  assignToken = token;
  const combo = comboFor(mapping, token);
  assignDraftKeys = combo ? combo.keys.slice() : [];
  assignDraftMode = combo && combo.mode === TRIGGER.HOLD ? TRIGGER.HOLD : TRIGGER.PRESS;
  renderMapping();
  comboCapture.start();
}
function saveAssign(token) {
  const keys = normalizeCombo(assignDraftKeys);
  if (!keys.length) return;
  setCombo(mapping, token, { keys, mode: assignDraftMode });
  saveMapping(adapter, mapping);
  const draftMode = assignDraftMode;
  assignDraftMode = draftMode;
  comboCapture.stop();
  assignToken = null;
  renderMapping();
}
function renderMapping() {
  mappingEl.textContent = "";
  const list = items();
  list.forEach((item) => {
    const token = item.token;
    const wrap = document.createElement("div");
    wrap.className = "action";
    wrap.dataset.token = token;
    const head = document.createElement("div");
    head.className = "action-head";
    const name = document.createElement("span");
    name.className = "action-name";
    name.textContent = item.name;
    const comboSpan = document.createElement("span");
    comboSpan.className = "combo-text";
    comboSpan.textContent = comboText(token);
    head.appendChild(name);
    head.appendChild(comboSpan);
    wrap.appendChild(head);
    const btns = document.createElement("div");
    btns.className = "action-btns";
    const assignBtn = document.createElement("button");
    assignBtn.type = "button";
    assignBtn.textContent = assignToken === token ? "Cerrar" : "Asignar";
    assignBtn.setAttribute("aria-pressed", assignToken === token ? "true" : "false");
    assignBtn.addEventListener("click", () => openAssign(token, item));
    btns.appendChild(assignBtn);
    if (comboFor(mapping, token)) {
      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.textContent = "Quitar tecla";
      removeBtn.addEventListener("click", () => {
        removeCombo(mapping, token);
        saveMapping(adapter, mapping);
        if (assignToken === token) comboCapture.stop(), assignToken = null;
        renderMapping();
      });
      btns.appendChild(removeBtn);
    }
    wrap.appendChild(btns);
    if (assignToken === token) {
      const panel = document.createElement("div");
      panel.className = "assign-panel";
      const hint = document.createElement("p");
      hint.className = "hint";
      hint.textContent = ASSIGN_HINT;
      panel.appendChild(hint);
      const modeRow = document.createElement("div");
      modeRow.className = "mode-row";
      const pressBtn = document.createElement("button");
      pressBtn.type = "button";
      pressBtn.textContent = MODE_PRESS_LABEL;
      pressBtn.dataset.mode = TRIGGER.PRESS;
      pressBtn.setAttribute("aria-pressed", assignDraftMode === TRIGGER.PRESS ? "true" : "false");
      pressBtn.addEventListener("click", () => { assignDraftMode = TRIGGER.PRESS; refreshAssignPanel(); });
      const holdBtn = document.createElement("button");
      holdBtn.type = "button";
      holdBtn.textContent = MODE_HOLD_LABEL;
      holdBtn.dataset.mode = TRIGGER.HOLD;
      holdBtn.setAttribute("aria-pressed", assignDraftMode === TRIGGER.HOLD ? "true" : "false");
      holdBtn.addEventListener("click", () => { assignDraftMode = TRIGGER.HOLD; refreshAssignPanel(); });
      modeRow.appendChild(pressBtn);
      modeRow.appendChild(holdBtn);
      panel.appendChild(modeRow);
      const grid = document.createElement("div");
      grid.className = "key-grid";
      KEY_PRESETS.forEach((preset) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "key-chip";
        chip.textContent = preset.label;
        chip.dataset.code = preset.code;
        chip.setAttribute("aria-pressed", assignDraftKeys.indexOf(preset.code) >= 0 ? "true" : "false");
        chip.addEventListener("click", () => {
          const i = assignDraftKeys.indexOf(preset.code);
          if (i >= 0) assignDraftKeys.splice(i, 1);
          else assignDraftKeys = normalizeCombo(assignDraftKeys.concat([preset.code]));
          refreshAssignPanel();
        });
        grid.appendChild(chip);
      });
      panel.appendChild(grid);
      const preview = document.createElement("p");
      preview.className = "assign-preview";
      preview.textContent = assignDraftKeys.length ? comboLabel(assignDraftKeys) : "Elige las teclas";
      panel.appendChild(preview);
      const actionRow = document.createElement("div");
      actionRow.className = "row";
      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.textContent = "Guardar tecla";
      saveBtn.addEventListener("click", () => saveAssign(token));
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.textContent = "Cancelar";
      cancelBtn.addEventListener("click", () => closeAssign());
      actionRow.appendChild(saveBtn);
      actionRow.appendChild(cancelBtn);
      panel.appendChild(actionRow);
      wrap.appendChild(panel);
    }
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
  saveMapping(adapter, mapping);
  assignToken = null;
  comboCapture.stop();
  speed = SPEED_DEFAULT;
  renderMapping();
  applySpeed();
});
function showWebAlert(text) {
  if (!text) {
    webAlertEl.hidden = true;
    webAlertEl.textContent = "";
    return;
  }
  webAlertEl.hidden = false;
  webAlertEl.textContent = text;
}
function updateWebChrome() {
  const web = isWebAdapter(adapter);
  tabBoxing.setAttribute("aria-pressed", web ? "false" : "true");
  tabWeb.setAttribute("aria-pressed", web ? "true" : "false");
  tabBoxing.classList.toggle("active", !web);
  tabWeb.classList.toggle("active", web);
  webWrap.hidden = !web;
  gameContent.hidden = web;
  document.getElementById("game").classList.toggle("web", web);
  webOriginEl.textContent = web ? (adapter.origin || "") : "";
  if (!web) showWebAlert("");
}
function setAdapter(next) {
  dispatcher.releaseAll(adapter);
  adapter = next;
  activeTokens.clear();
  holdRef.clear();
  assignToken = null;
  comboCapture.stop();
  mapping = loadMapping(adapter, items());
  updateWebChrome();
  renderMapping();
}
function isNative() {
  return isNativeBridge();
}
function nativeRect() {
  return nativeRectOf(webWrap);
}
function postNativeOpen(url) {
  return nativePost(undefined, { type: "open", url, rect: nativeRect() });
}
function postNativeRect() {
  if (!isNative()) return false;
  return nativePost(undefined, { type: "rect", rect: nativeRect() });
}
function postNativeClose() {
  return nativePost(undefined, { type: "close" });
}
function openWeb(rawUrl) {
  const normalized = normalizeUrl(rawUrl);
  if (!normalized) {
    showWebAlert(WEB_ALERT_EMPTY);
    statusEl.textContent = WEB_ALERT_EMPTY;
    return false;
  }
  webUrl = normalized;
  localStorage.setItem(WEB_URL_KEY, webUrl);
  webUrlInput.value = webUrl;
  const next = makeWebAdapter(webUrl);
  setAdapter(next);
  if (isNative()) {
    postNativeOpen(webUrl);
    showWebAlert("");
  } else {
    webFrame.src = webUrl;
  }
  return true;
}
function closeWeb() {
  if (isNative() && isWebAdapter(adapter)) postNativeClose();
  if (!isNative()) {
    webFrame.removeAttribute("src");
    webFrame.src = "about:blank";
  }
  setAdapter(getAdapter(ACTIVE_ADAPTER_ID));
}
window.addEventListener("resize", () => {
  if (isNative() && isWebAdapter(adapter)) postNativeRect();
});
window.addEventListener("orientationchange", () => {
  if (isNative() && isWebAdapter(adapter)) postNativeRect();
});
if (typeof ResizeObserver !== "undefined") {
  const nativeObserver = new ResizeObserver(() => {
    if (isNative() && isWebAdapter(adapter)) postNativeRect();
  });
  nativeObserver.observe(webWrap);
}
tabBoxing.addEventListener("click", () => { if (isWebAdapter(adapter)) closeWeb(); });
tabWeb.addEventListener("click", () => {
  const url = webUrlInput.value.trim();
  if (url) openWeb(url);
  else webUrlInput.focus();
});
webGoBtn.addEventListener("click", () => openWeb(webUrlInput.value));
webUrlInput.addEventListener("keydown", (e) => {
  if (e.code === "Enter") openWeb(webUrlInput.value);
});
webCloseBtn.addEventListener("click", () => closeWeb());
webFrame.addEventListener("load", () => {
  if (isNative()) return;
  if (!isWebAdapter(adapter)) return;
  if (!isIframeReachable(webFrame)) showWebAlert(WEB_ALERT_CROSS);
  else showWebAlert("");
});
function syncHolds() {
  const desired = new Map();
  activeTokens.forEach((token) => {
    const combo = comboFor(mapping, token);
    if (!combo || combo.mode !== TRIGGER.HOLD) return;
    combo.keys.forEach((code) => {
      desired.set(code, (desired.get(code) || 0) + 1);
    });
  });
  const codes = new Set();
  desired.forEach((_, code) => codes.add(code));
  holdRef.forEach((_, code) => codes.add(code));
  codes.forEach((code) => {
    const next = desired.get(code) || 0;
    const prev = holdRef.get(code) || 0;
    if (next > 0 && prev === 0) dispatcher.keyDown(adapter, { keys: [code], mode: TRIGGER.HOLD });
    else if (next === 0 && prev > 0) dispatcher.keyUp(adapter, { keys: [code], mode: TRIGGER.HOLD });
    if (next > 0) holdRef.set(code, next);
    else holdRef.delete(code);
  });
}
function triggerable() {
  return !engine.calibrating() && !engine.capturing();
}
engine.on("pose", (p) => {
  const token = TOKEN_POSE + p.id;
  if (p.type === "enter") activeTokens.add(token);
  else activeTokens.delete(token);
  syncHolds();
  if (p.type !== "enter" || !triggerable()) return;
  const combo = comboFor(mapping, token);
  if (combo && combo.mode !== TRIGGER.HOLD) dispatcher.pulse(adapter, combo);
});
engine.on("rep", (r) => {
  if (!triggerable()) return;
  const combo = comboFor(mapping, "movement:" + r.movement);
  if (combo) dispatcher.pulse(adapter, combo);
});
function ghostTarget(frame) {
  if (!frame || engine.calibrating()) return null;
  if (selectedPoseId && poseById(selectedPoseId)) return selectedPoseId;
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
  } else if (!pendingFeatures && !engine.capturing()) {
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
engine.on("capture", (c) => {
  const active = c && c.state !== "idle";
  captureStopBtn.hidden = !active && !pendingFeatures;
  if (c && c.result === "captured" && c.features) {
    pendingFeatures = c.features;
    poseEditor.hidden = false;
    captureSeconds.hidden = true;
    captureStopBtn.hidden = false;
    if (pendingReplaceId) {
      const existing = poseById(pendingReplaceId);
      poseNameInput.value = existing ? existing.name : "";
    } else {
      poseNameInput.value = nextPoseName(library.poses, POSE_NAME_PREFIX);
    }
    captureHint.textContent = "Pose lista. Elige el nombre y guarda.";
    statusEl.textContent = "Pose capturada";
    return;
  }
  if (c && c.result === "no-body") {
    captureHint.textContent = "No se vio el cuerpo. Vuelve a hacer la pose T.";
    statusEl.textContent = "No se vio el cuerpo";
    return;
  }
  if (c && c.state === "countdown") {
    captureSeconds.hidden = false;
    captureSeconds.textContent = String(c.seconds);
    captureHint.textContent = "Ponte en la pose";
    statusEl.textContent = "Capturando " + c.seconds;
  } else if (c && c.state === "holding") {
    captureSeconds.hidden = true;
    captureHint.textContent = "Mantén la pose T";
  } else if (active) {
    captureSeconds.hidden = true;
    captureHint.textContent = "Haz la pose T para capturar";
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
function startCapture(replaceId) {
  if (!running) {
    statusEl.textContent = "Enciende la cámara primero";
    captureHint.textContent = "Enciende la cámara, haz la pose T y luego ponte en la pose.";
    return;
  }
  pendingReplaceId = replaceId || null;
  pendingFeatures = null;
  poseEditor.hidden = true;
  captureSeconds.hidden = true;
  captureStopBtn.hidden = false;
  captureHint.textContent = "Haz la pose T para capturar";
  engine.startCapture();
}
captureBtn.addEventListener("click", () => startCapture(null));
captureStopBtn.addEventListener("click", () => {
  engine.cancelCapture();
  pendingFeatures = null;
  pendingReplaceId = null;
  poseEditor.hidden = true;
  captureSeconds.hidden = true;
  captureStopBtn.hidden = true;
  captureHint.textContent = "Enciende la cámara, haz la pose T, mantén y luego ponte en la pose que quieres guardar.";
});
poseSaveBtn.addEventListener("click", () => {
  if (!pendingFeatures) return;
  const label = poseNameInput.value;
  stored = readLibrary();
  if (pendingReplaceId) {
    const i = stored.poses.findIndex((p) => p.id === pendingReplaceId);
    if (i >= 0) {
      const fresh = createPoseFromFeatures(pendingFeatures, label);
      if (fresh) {
        const keepId = stored.poses[i].id;
        const keepAt = stored.poses[i].createdAt;
        stored.poses[i] = Object.assign(fresh, { id: keepId, createdAt: keepAt });
      }
    }
    writeLibrary(stored);
    library = mergeLibrary(DEFAULT_POSES, stored);
    selectedPoseId = pendingReplaceId;
    statusEl.textContent = "Pose actualizada";
  } else {
    const fresh = createPoseFromFeatures(pendingFeatures, label);
    if (!fresh) return;
    stored.poses.push(fresh);
    writeLibrary(stored);
    library = mergeLibrary(DEFAULT_POSES, stored);
    selectedPoseId = fresh.id;
    statusEl.textContent = "Pose guardada";
  }
  pendingFeatures = null;
  pendingReplaceId = null;
  poseEditor.hidden = true;
  captureStopBtn.hidden = true;
  captureHint.textContent = "Enciende la cámara, haz la pose T, mantén y luego ponte en la pose que quieres guardar.";
  engine.cancelCapture();
  syncLibraryToEngine();
  renderMapping();
  renderCustomPoses();
});
poseRetryBtn.addEventListener("click", () => {
  pendingFeatures = null;
  poseEditor.hidden = true;
  engine.startCapture();
  captureHint.textContent = "Haz la pose T para capturar";
});
poseDiscardBtn.addEventListener("click", () => {
  pendingFeatures = null;
  pendingReplaceId = null;
  poseEditor.hidden = true;
  captureStopBtn.hidden = true;
  engine.cancelCapture();
  captureHint.textContent = "Enciende la cámara, haz la pose T, mantén y luego ponte en la pose que quieres guardar.";
});
function renderCustomPoses() {
  customPosesEl.textContent = "";
  const customs = customPosesOf(stored, DEFAULT_POSES);
  if (!customs.length) {
    const empty = document.createElement("p");
    empty.className = "hint";
    empty.textContent = "Aún no hay poses propias.";
    customPosesEl.appendChild(empty);
    return;
  }
  customs.forEach((pose) => {
    const wrap = document.createElement("div");
    wrap.className = "custom-pose";
    wrap.dataset.id = pose.id;
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = pose.name || "";
    nameInput.maxLength = 40;
    nameInput.setAttribute("aria-label", "Nombre de la pose");
    nameInput.addEventListener("change", () => {
      stored = readLibrary();
      const i = stored.poses.findIndex((p) => p.id === pose.id);
      if (i < 0) return;
      const next = nameInput.value.trim();
      if (!next) {
        nameInput.value = stored.poses[i].name || "";
        return;
      }
      stored.poses[i].name = next;
      writeLibrary(stored);
      library = mergeLibrary(DEFAULT_POSES, stored);
      syncLibraryToEngine();
      renderMapping();
    });
    wrap.appendChild(nameInput);
    const viewBtn = document.createElement("button");
    viewBtn.type = "button";
    viewBtn.textContent = selectedPoseId === pose.id ? "Viendo" : "Ver";
    viewBtn.setAttribute("aria-pressed", selectedPoseId === pose.id ? "true" : "false");
    viewBtn.addEventListener("click", () => {
      selectedPoseId = selectedPoseId === pose.id ? null : pose.id;
      renderCustomPoses();
    });
    wrap.appendChild(viewBtn);
    const recordBtn = document.createElement("button");
    recordBtn.type = "button";
    recordBtn.textContent = "Regrabar";
    recordBtn.addEventListener("click", () => startCapture(pose.id));
    wrap.appendChild(recordBtn);
    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.textContent = "Borrar";
    deleteBtn.addEventListener("click", () => {
      stored = readLibrary();
      stored.poses = stored.poses.filter((p) => p.id !== pose.id);
      writeLibrary(stored);
      library = mergeLibrary(DEFAULT_POSES, stored);
      if (selectedPoseId === pose.id) selectedPoseId = null;
      removeCombo(mapping, TOKEN_POSE + pose.id);
      saveMapping(adapter, mapping);
      syncLibraryToEngine();
      renderMapping();
      renderCustomPoses();
      statusEl.textContent = "Pose borrada";
    });
    wrap.appendChild(deleteBtn);
    customPosesEl.appendChild(wrap);
  });
}
const camBtn = document.getElementById("cam");
function setRunning(on) {
  running = on;
  camBtn.textContent = on ? "Parar" : "Cámara";
  video.classList.toggle("mirrored", on);
  if (!on) {
    overlay.clear();
    activeTokens.clear();
    holdRef.clear();
  }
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
  get adapter() {
    return adapter.id;
  },
  engine,
  feed: (result, t, w, h) => engine.feed(result, t, w, h),
  mapping: () => JSON.parse(JSON.stringify(mapping)),
  items: () => items().map((i) => i.token),
  speed: () => speed,
  customPoses: () => customPosesOf(stored, DEFAULT_POSES).map((p) => p.id),
  selected: () => selectedPoseId,
  webUrl: () => webUrl || "",
  setAdapter: (id) => (id === ACTIVE_ADAPTER_ID ? closeWeb() : openWebSync(id)),
  startCapture,
};
function openWebSync(origin) {
  if (!origin) return false;
  const url = origin.indexOf("http") === 0 ? origin : webUrl;
  return openWeb(url || origin);
}
versionEl.textContent = GAME_VERSION;
webUrlInput.value = webUrl || "";
applyCollapse();
updateWebChrome();
renderMapping();
renderCustomPoses();
applySpeed();
resizeCanvas();
