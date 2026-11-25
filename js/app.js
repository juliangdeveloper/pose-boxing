import { createPoseEngine, STATUS } from "../vendor/pose-engine/index.js?v=0.8.1";
import { createPoseOverlay } from "../vendor/pose-engine/overlay-ui.js?v=0.8.1";
import { mountCapture, mountPoseEditor } from "../vendor/pose-engine/capture-ui.js?v=0.8.1";
import { mountLibrary } from "../vendor/pose-engine/library-ui.js?v=0.8.1";
import { mountReset } from "../vendor/pose-engine/reset-ui.js?v=0.8.1";
import { DEFAULT_POSES } from "./defaults.js?v=1.5.1";
import { SHEET_ADAPTER_ID, URL_DEST_PREFIX, getAdapter, isWebAdapter, isHoldCombo, createComboDispatcher, normalizeUrl, originOfUrl, hostnameOfUrl, makeWebAdapter, isIframeReachable, isModifierCode, MODIFIER_ORDER, TRIGGER, isNativeBridge, nativeRectOf, nativePost } from "./adapters.js?v=1.5.1";
import { itemsForLibrary, comboFor, actionFor, setAction, removeAction, setCombo, removeCombo, TOKEN_POSE, migrateLegacy, loadProfiles, saveProfiles, loadSavedUrls, saveSavedUrls, loadDestProfiles, saveDestProfiles, activeProfileFor, setActiveProfileFor, loadDestination, saveDestination, validateMapping, profileById, savedUrlById } from "./mapping.js?v=1.5.1";
import { isTouchAction, normalizeTouch, pointInRect } from "./touch.js?v=1.5.1";
import { KEY_PRESETS, comboLabel, normalizeCombo, createComboCapture } from "./keys.js?v=1.5.1";
import { readLibrary, writeLibrary, mergeLibrary, customPosesOf, createPoseFromFeatures, nextPoseName } from "./library.js?v=1.5.1";
import { createSheet } from "./sheet.js?v=1.5.1";
const DETAIL_KEY = "pose-boxing.detail";
const DETAIL_ON = "1";
const DETAIL_OFF = "0";
const SPEED_KEY = "pose-boxing.speed";
const COLLAPSE_KEY = "pose-boxing.collapsed";
const LAYOUT_KEY = "pose-boxing.layout";
const CALIBRATION_KEY = "pose-engine.calibration";
const LAYOUT_MIN = 18;
const LAYOUT_MAX = 78;
const LAYOUT_LEFT_DEFAULT = 34;
const LAYOUT_CAP_DEFAULT = 30;
const LAYOUT_LEFT_NARROW_DEFAULT = 46;
const LAYOUT_CAP_NARROW_DEFAULT = 45;
const LAYOUT_PANELS = ["controls", "capture", "game"];
const LAYOUT_SLOTS = ["top", "bottom", "focus"];
const LAYOUT_SLOTS_DEFAULT = { top: "controls", bottom: "capture", focus: "game" };
const NARROW_QUERY = "(max-width: 639px)";
const SPEED_MIN = 0.5;
const SPEED_MAX = 1;
const SPEED_DEFAULT = 1;
const SPEED_STEP = 10;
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
const ASSIGN_HINT = "Pulsa la combinación en tu teclado o toca las teclas. Para un toque, colócalo tocando el área de juego.";
const TOUCH_PICK_HINT = "Toca el área de juego para colocar el toque";
const TOUCH_PICK_CANCEL = "Cancelar toque";
const KIND_KEYS_LABEL = "Tecla";
const KIND_TOUCH_LABEL = "Toque";
const PLACE_TOUCH_LABEL = "Colocar toque";
const SAVE_KEYS_LABEL = "Guardar tecla";
const SAVE_TOUCH_LABEL = "Guardar toque";
const TOUCH_NO_POINT = "Sin colocar";
const REMOVE_LABEL = "Quitar";
let stored = readLibrary();
let library = mergeLibrary(DEFAULT_POSES, stored);
const migrated = migrateLegacy();
let profiles = migrated.profiles;
let savedUrls = migrated.urls;
let destProfiles = migrated.destProfiles;
let destinationId = loadDestination() || SHEET_ADAPTER_ID;
function validateDestination(id) {
  if (id === SHEET_ADAPTER_ID) return id;
  if (typeof id === "string" && id.indexOf(URL_DEST_PREFIX) === 0) {
    const entry = savedUrlById(savedUrls, id.slice(URL_DEST_PREFIX.length));
    if (entry) return id;
  }
  return SHEET_ADAPTER_ID;
}
destinationId = validateDestination(destinationId);
function adapterForDestination(id) {
  if (id === SHEET_ADAPTER_ID) return getAdapter(id);
  if (typeof id === "string" && id.indexOf(URL_DEST_PREFIX) === 0) {
    const entry = savedUrlById(savedUrls, id.slice(URL_DEST_PREFIX.length));
    if (entry) return makeWebAdapter(entry.url, id);
  }
  return getAdapter(SHEET_ADAPTER_ID);
}
let adapter = adapterForDestination(destinationId);
let activeProfile = activeProfileFor(destinationId, profiles, destProfiles);
function items() {
  return itemsForLibrary(library);
}
function loadActiveMapping() {
  const valid = new Set(items().map((i) => i.token));
  const prof = activeProfileFor(destinationId, profiles, destProfiles);
  activeProfile = prof;
  return validateMapping(prof ? prof.mapping : null, adapter, valid);
}
let mapping = loadActiveMapping();
function persistMapping() {
  if (!activeProfile) return;
  activeProfile.mapping = JSON.parse(JSON.stringify(mapping));
  saveProfiles(profiles);
}
function syncUrls() {
  saveSavedUrls(savedUrls);
}
function syncDestProfiles() {
  saveDestProfiles(destProfiles);
  profiles = loadProfiles();
  destProfiles = loadDestProfiles();
}
let speed = (function () {
  try {
    const raw = localStorage.getItem(SPEED_KEY);
    const v = raw ? parseFloat(JSON.parse(raw)) : SPEED_DEFAULT;
    return v >= SPEED_MIN && v <= SPEED_MAX ? Math.round(v * SPEED_STEP) / SPEED_STEP : SPEED_DEFAULT;
  } catch (e) {
    return SPEED_DEFAULT;
  }
})();
let detailOn = (function () {
  try {
    return localStorage.getItem(DETAIL_KEY) === DETAIL_ON;
  } catch (e) {
    return false;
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
const destSelect = document.getElementById("dest-select");
const profileSelect = document.getElementById("profile-select");
const profileSelectTop = document.getElementById("profile-select-top");
const profileNameInput = document.getElementById("profile-name");
const urlNameInput = document.getElementById("url-name");
const urlInput = document.getElementById("url-input");
const urlListEl = document.getElementById("url-list");
const sheetWrap = document.getElementById("sheet-wrap");
const sheetText = document.getElementById("sheet-text");
const sheetHeld = document.getElementById("sheet-held");
const sheetClear = document.getElementById("sheet-clear");
const webFrame = document.getElementById("web-frame");
const webWrap = document.getElementById("web-wrap");
const webAlertEl = document.getElementById("web-alert");
const gameContent = null;
const detailBtn = document.getElementById("detail");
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
const gameStage = document.getElementById("game-stage");
const dispatcher = createComboDispatcher({
  getFrame: () => webFrame,
  getAreaEl: () => gameStage,
  onUnreachable: () => showWebAlert(WEB_ALERT_CROSS),
});
const activeTokens = new Set();
const holdRef = new Map();
const heldTouch = new Set();
let selectedPoseId = null;
let pendingFeatures = null;
let pendingReplaceId = null;
let assignToken = null;
let assignDraft = { kind: "keys", keys: [], mode: TRIGGER.PRESS, x: null, y: null };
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
  const base = { [SECTION_POSES]: true, [SECTION_MAPPING]: true, [SECTION_OPTIONS]: true };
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
  const action = actionFor(mapping, token);
  if (!action) return "Sin asignar";
  if (isTouchAction(action)) return "Toque " + Math.round(action.x * 100) + "% " + Math.round(action.y * 100) + "% · " + modeLabel(action);
  return comboLabel(action.keys) + " · " + modeLabel(action);
}
function touchPreviewText() {
  if (assignDraft.x === null || assignDraft.y === null) return TOUCH_NO_POINT;
  return "Toque " + Math.round(assignDraft.x * 100) + "% " + Math.round(assignDraft.y * 100) + "%";
}
const comboCapture = createComboCapture({
  onChange: (keys) => {
    assignDraft.keys = normalizeCombo(keys);
    refreshAssignPanel();
  },
  onDone: (keys) => {
    assignDraft.keys = normalizeCombo(keys);
    refreshAssignPanel();
  },
  onCancel: () => {},
});
function refreshAssignPanel() {
  if (!assignToken) return;
  const row = mappingEl.querySelector('[data-token="' + assignToken + '"]');
  if (!row) return;
  const preview = row.querySelector(".assign-preview");
  if (preview) preview.textContent = assignDraft.kind === "touch" ? touchPreviewText() : (assignDraft.keys.length ? comboLabel(assignDraft.keys) : "Elige las teclas");
  const grid = row.querySelector(".key-grid");
  if (grid) {
    grid.querySelectorAll(".key-chip").forEach((chip) => {
      const on = assignDraft.keys.indexOf(chip.dataset.code) >= 0;
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  const pressBtn = row.querySelector('[data-mode="press"]');
  const holdBtn = row.querySelector('[data-mode="hold"]');
  if (pressBtn) pressBtn.setAttribute("aria-pressed", assignDraft.mode === TRIGGER.PRESS ? "true" : "false");
  if (holdBtn) holdBtn.setAttribute("aria-pressed", assignDraft.mode === TRIGGER.HOLD ? "true" : "false");
  const keysBtn = row.querySelector('[data-kind="keys"]');
  const touchBtn = row.querySelector('[data-kind="touch"]');
  if (keysBtn) keysBtn.setAttribute("aria-pressed", assignDraft.kind === "keys" ? "true" : "false");
  if (touchBtn) touchBtn.setAttribute("aria-pressed", assignDraft.kind === "touch" ? "true" : "false");
}
function closeAssign() {
  comboCapture.stop();
  closeTouchPick();
  assignToken = null;
  assignDraft = { kind: "keys", keys: [], mode: TRIGGER.PRESS, x: null, y: null };
  renderMapping();
}
function openAssign(token, item) {
  comboCapture.stop();
  closeTouchPick();
  if (assignToken === token) {
    closeAssign();
    return;
  }
  assignToken = token;
  const action = actionFor(mapping, token);
  if (action && isTouchAction(action)) {
    assignDraft = { kind: "touch", keys: [], mode: action.mode === TRIGGER.HOLD ? TRIGGER.HOLD : TRIGGER.PRESS, x: action.x, y: action.y };
  } else {
    assignDraft = { kind: "keys", keys: action ? action.keys.slice() : [], mode: action && action.mode === TRIGGER.HOLD ? TRIGGER.HOLD : TRIGGER.PRESS, x: null, y: null };
  }
  renderMapping();
  comboCapture.start();
}
function saveAssign(token) {
  if (assignDraft.kind === "touch") {
    if (assignDraft.x === null || assignDraft.y === null) return;
    setAction(mapping, token, { touch: true, x: assignDraft.x, y: assignDraft.y, mode: assignDraft.mode });
  } else {
    const keys = normalizeCombo(assignDraft.keys);
    if (!keys.length) return;
    setAction(mapping, token, { keys, mode: assignDraft.mode });
  }
  persistMapping();
  comboCapture.stop();
  assignToken = null;
  renderMapping();
  syncSheetTouchMarkers();
}
function renderMapping() {
  mappingEl.textContent = "";
  const list = items();
  if (!activeProfile || !profiles.length) {
    const empty = document.createElement("div");
    const msg = document.createElement("p");
    msg.className = "hint";
    msg.textContent = "Aún no hay perfiles. Crea uno para asignar teclas y toques.";
    empty.appendChild(msg);
    mappingEl.appendChild(empty);
    syncSheetTouchMarkers();
    return;
  }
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
    if (actionFor(mapping, token)) {
      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.textContent = REMOVE_LABEL;
      removeBtn.addEventListener("click", () => {
        removeAction(mapping, token);
        persistMapping();
        if (assignToken === token) { comboCapture.stop(); closeTouchPick(); assignToken = null; }
        renderMapping();
        syncSheetTouchMarkers();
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
      const kindRow = document.createElement("div");
      kindRow.className = "mode-row";
      const keysBtn = document.createElement("button");
      keysBtn.type = "button";
      keysBtn.textContent = KIND_KEYS_LABEL;
      keysBtn.dataset.kind = "keys";
      keysBtn.setAttribute("aria-pressed", assignDraft.kind === "keys" ? "true" : "false");
      keysBtn.addEventListener("click", () => { assignDraft.kind = "keys"; renderMapping(); });
      const touchBtn = document.createElement("button");
      touchBtn.type = "button";
      touchBtn.textContent = KIND_TOUCH_LABEL;
      touchBtn.dataset.kind = "touch";
      touchBtn.setAttribute("aria-pressed", assignDraft.kind === "touch" ? "true" : "false");
      touchBtn.addEventListener("click", () => { assignDraft.kind = "touch"; comboCapture.stop(); renderMapping(); });
      kindRow.appendChild(keysBtn);
      kindRow.appendChild(touchBtn);
      panel.appendChild(kindRow);
      const modeRow = document.createElement("div");
      modeRow.className = "mode-row";
      const pressBtn = document.createElement("button");
      pressBtn.type = "button";
      pressBtn.textContent = MODE_PRESS_LABEL;
      pressBtn.dataset.mode = TRIGGER.PRESS;
      pressBtn.setAttribute("aria-pressed", assignDraft.mode === TRIGGER.PRESS ? "true" : "false");
      pressBtn.addEventListener("click", () => { assignDraft.mode = TRIGGER.PRESS; refreshAssignPanel(); });
      const holdBtn = document.createElement("button");
      holdBtn.type = "button";
      holdBtn.textContent = MODE_HOLD_LABEL;
      holdBtn.dataset.mode = TRIGGER.HOLD;
      holdBtn.setAttribute("aria-pressed", assignDraft.mode === TRIGGER.HOLD ? "true" : "false");
      holdBtn.addEventListener("click", () => { assignDraft.mode = TRIGGER.HOLD; refreshAssignPanel(); });
      modeRow.appendChild(pressBtn);
      modeRow.appendChild(holdBtn);
      panel.appendChild(modeRow);
      if (assignDraft.kind === "touch") {
        const touchRow = document.createElement("div");
        touchRow.className = "row";
        const placeBtn = document.createElement("button");
        placeBtn.type = "button";
        placeBtn.textContent = PLACE_TOUCH_LABEL;
        placeBtn.addEventListener("click", () => openTouchPick());
        touchRow.appendChild(placeBtn);
        panel.appendChild(touchRow);
      } else {
        const grid = document.createElement("div");
        grid.className = "key-grid";
        KEY_PRESETS.forEach((preset) => {
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = "key-chip";
          chip.textContent = preset.label;
          chip.dataset.code = preset.code;
          chip.setAttribute("aria-pressed", assignDraft.keys.indexOf(preset.code) >= 0 ? "true" : "false");
          chip.addEventListener("click", () => {
            const i = assignDraft.keys.indexOf(preset.code);
            if (i >= 0) assignDraft.keys.splice(i, 1);
            else assignDraft.keys = normalizeCombo(assignDraft.keys.concat([preset.code]));
            refreshAssignPanel();
          });
          grid.appendChild(chip);
        });
        panel.appendChild(grid);
      }
      const preview = document.createElement("p");
      preview.className = "assign-preview";
      preview.textContent = assignDraft.kind === "touch" ? touchPreviewText() : (assignDraft.keys.length ? comboLabel(assignDraft.keys) : "Elige las teclas");
      panel.appendChild(preview);
      const actionRow = document.createElement("div");
      actionRow.className = "row";
      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.textContent = assignDraft.kind === "touch" ? SAVE_TOUCH_LABEL : SAVE_KEYS_LABEL;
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
  syncSheetTouchMarkers();
}
function openTouchPick() {
  closeTouchPick();
  const overlay = document.createElement("div");
  overlay.className = "touch-pick";
  overlay.setAttribute("role", "button");
  overlay.setAttribute("aria-label", TOUCH_PICK_HINT);
  const hint = document.createElement("p");
  hint.className = "touch-pick-hint";
  hint.textContent = TOUCH_PICK_HINT;
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = TOUCH_PICK_CANCEL;
  cancel.addEventListener("click", (e) => { e.stopPropagation(); closeTouchPick(); });
  overlay.appendChild(hint);
  overlay.appendChild(cancel);
  overlay.addEventListener("click", (e) => {
    if (e.target === cancel) return;
    const rect = gameStage.getBoundingClientRect();
    const point = pointInRect(rect, e.clientX, e.clientY);
    if (!point) return;
    assignDraft.x = point.x;
    assignDraft.y = point.y;
    closeTouchPick();
    refreshAssignPanel();
  });
  gameStage.appendChild(overlay);
}
function closeTouchPick() {
  const existing = document.querySelector(".touch-pick");
  if (existing) existing.remove();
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
mountReset(document.body, {
  button: document.getElementById("reset"),
  confirm: false,
  onConfirm: () => {
    mapping = validateMapping(null, adapter, new Set(items().map((i) => i.token)));
    persistMapping();
    assignToken = null;
    comboCapture.stop();
    speed = SPEED_DEFAULT;
    renderMapping();
    applySpeed();
  },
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
function destinationLabel(id) {
  if (id === SHEET_ADAPTER_ID) return "Hoja de texto";
  if (typeof id === "string" && id.indexOf(URL_DEST_PREFIX) === 0) {
    const entry = savedUrlById(savedUrls, id.slice(URL_DEST_PREFIX.length));
    if (entry) return entry.name || hostnameOfUrl(entry.url) || entry.url;
  }
  return id;
}
function renderDestSelect() {
  destSelect.textContent = "";
  const sheetOpt = document.createElement("option");
  sheetOpt.value = SHEET_ADAPTER_ID;
  sheetOpt.textContent = "Hoja de texto";
  destSelect.appendChild(sheetOpt);
  savedUrls.forEach((entry) => {
    const opt = document.createElement("option");
    opt.value = URL_DEST_PREFIX + entry.id;
    opt.textContent = entry.name || hostnameOfUrl(entry.url) || entry.url;
    destSelect.appendChild(opt);
  });
  destSelect.value = destinationId;
}
function renderProfileSelects() {
  profiles = loadProfiles();
  destProfiles = loadDestProfiles();
  activeProfile = activeProfileFor(destinationId, profiles, destProfiles);
  const activeId = activeProfile ? activeProfile.id : "";
  [profileSelect, profileSelectTop].forEach((sel) => {
    sel.textContent = "";
    profiles.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.name;
      sel.appendChild(opt);
    });
    if (activeId) sel.value = activeId;
  });
  profileNameInput.value = activeProfile ? activeProfile.name : "";
  const delBtn = document.getElementById("profile-delete");
  if (delBtn) delBtn.disabled = profiles.length === 0;
  const dupBtn = document.getElementById("profile-duplicate");
  if (dupBtn) dupBtn.disabled = !activeProfile;
  const renBtn = document.getElementById("profile-rename");
  if (renBtn) renBtn.disabled = !activeProfile;
}
function renderSavedUrls() {
  urlListEl.textContent = "";
  savedUrls.forEach((entry) => {
    const row = document.createElement("div");
    row.className = "saved-url";
    row.dataset.id = entry.id;
    const label = document.createElement("span");
    label.className = "saved-url-label";
    label.textContent = (entry.name || hostnameOfUrl(entry.url) || entry.url) + " — " + entry.url;
    row.appendChild(label);
    const del = document.createElement("button");
    del.type = "button";
    del.textContent = "Eliminar";
    del.addEventListener("click", () => removeSavedUrl(entry.id));
    row.appendChild(del);
    urlListEl.appendChild(row);
  });
}
function updateChrome() {
  const web = isWebAdapter(adapter);
  const sheet = destinationId === SHEET_ADAPTER_ID;
  sheetWrap.hidden = !sheet;
  webWrap.hidden = !web;
  if (gameContent) gameContent.hidden = web || sheet;
  document.getElementById("game").classList.toggle("web", web);
  if (!web) showWebAlert("");
  destSelect.value = destinationId;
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
function setDestination(nextId) {
  const next = validateDestination(nextId);
  if (next === destinationId) {
    updateChrome();
    return true;
  }
  const wasWeb = isWebAdapter(adapter);
  dispatcher.releaseAll(adapter);
  if (wasWeb && isNative()) postNativeClose();
  if (!isNative() && wasWeb) {
    webFrame.removeAttribute("src");
    webFrame.src = "about:blank";
  }
  destinationId = next;
  saveDestination(destinationId);
  adapter = adapterForDestination(destinationId);
  activeTokens.clear();
  holdRef.clear();
  assignToken = null;
  comboCapture.stop();
  mapping = loadActiveMapping();
  updateChrome();
  renderProfileSelects();
  renderMapping();
  if (isWebAdapter(adapter)) {
    const entry = savedUrlById(savedUrls, adapter.id.slice(URL_DEST_PREFIX.length));
    const url = entry ? entry.url : adapter.url;
    if (isNative()) {
      postNativeOpen(url);
      showWebAlert("");
    } else {
      showWebAlert("");
      webFrame.src = url;
    }
  } else {
    showWebAlert("");
  }
  return true;
}
function addSavedUrl() {
  const rawName = (urlNameInput.value || "").trim().slice(0, 40);
  const normalized = normalizeUrl(urlInput.value);
  if (!normalized) {
    statusEl.textContent = WEB_ALERT_EMPTY;
    showWebAlert(WEB_ALERT_EMPTY);
    return false;
  }
  let existing = savedUrls.find((u) => u.url === normalized);
  if (existing) {
    urlNameInput.value = "";
    urlInput.value = "";
    setDestination(URL_DEST_PREFIX + existing.id);
    return true;
  }
  const name = rawName || hostnameOfUrl(normalized) || normalized;
  const entry = { id: "u-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name, url: normalized };
  savedUrls.push(entry);
  const first = profiles[0] || null;
  if (first) destProfiles[URL_DEST_PREFIX + entry.id] = first.id;
  saveSavedUrls(savedUrls);
  saveDestProfiles(destProfiles);
  urlNameInput.value = "";
  urlInput.value = "";
  renderSavedUrls();
  renderDestSelect();
  setDestination(URL_DEST_PREFIX + entry.id);
  statusEl.textContent = "URL guardada";
  return true;
}
function removeSavedUrl(id) {
  const destId = URL_DEST_PREFIX + id;
  savedUrls = savedUrls.filter((u) => u.id !== id);
  delete destProfiles[destId];
  saveSavedUrls(savedUrls);
  saveDestProfiles(destProfiles);
  renderSavedUrls();
  renderDestSelect();
  if (destinationId === destId) setDestination(SHEET_ADAPTER_ID);
  statusEl.textContent = "URL eliminada";
}
document.getElementById("url-add").addEventListener("click", addSavedUrl);
urlInput.addEventListener("keydown", (e) => {
  if (e.code === "Enter") addSavedUrl();
});
destSelect.addEventListener("change", () => setDestination(destSelect.value));
function chooseProfile(selectedId) {
  if (!selectedId) return;
  setActiveProfileFor(destinationId, selectedId);
  destProfiles = loadDestProfiles();
  profiles = loadProfiles();
  mapping = loadActiveMapping();
  renderProfileSelects();
  renderMapping();
}
profileSelect.addEventListener("change", () => chooseProfile(profileSelect.value));
profileSelectTop.addEventListener("change", () => chooseProfile(profileSelectTop.value));
document.getElementById("profile-new").addEventListener("click", () => {
  profiles = loadProfiles();
  destProfiles = loadDestProfiles();
  let n = profiles.length + 1;
  let name = "Perfil " + n;
  while (profiles.some((p) => p.name === name)) {
    n += 1;
    name = "Perfil " + n;
  }
  const base = activeProfile ? activeProfile.mapping : mapping;
  const entry = { id: "pf-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name, mapping: JSON.parse(JSON.stringify(base || {})) };
  profiles.push(entry);
  destProfiles[destinationId] = entry.id;
  saveProfiles(profiles);
  saveDestProfiles(destProfiles);
  mapping = loadActiveMapping();
  renderProfileSelects();
  renderMapping();
});
document.getElementById("profile-duplicate").addEventListener("click", () => {
  if (!activeProfile) return;
  profiles = loadProfiles();
  destProfiles = loadDestProfiles();
  let name = activeProfile.name + " copia";
  let n = 2;
  while (profiles.some((p) => p.name === name)) {
    name = activeProfile.name + " copia " + n;
    n += 1;
  }
  const entry = { id: "pf-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name, mapping: JSON.parse(JSON.stringify(activeProfile.mapping || {})) };
  profiles.push(entry);
  destProfiles[destinationId] = entry.id;
  saveProfiles(profiles);
  saveDestProfiles(destProfiles);
  mapping = loadActiveMapping();
  renderProfileSelects();
  renderMapping();
});
document.getElementById("profile-rename").addEventListener("click", () => {
  const name = (profileNameInput.value || "").trim().slice(0, 40);
  if (!name || !activeProfile) return;
  profiles = loadProfiles();
  const found = profileById(profiles, activeProfile.id);
  if (!found) return;
  found.name = name;
  saveProfiles(profiles);
  renderProfileSelects();
  renderMapping();
});
profileNameInput.addEventListener("keydown", (e) => {
  if (e.code === "Enter") document.getElementById("profile-rename").click();
});
document.getElementById("profile-delete").addEventListener("click", () => {
  profiles = loadProfiles();
  if (!activeProfile) return;
  const removeId = activeProfile.id;
  profiles = profiles.filter((p) => p.id !== removeId);
  destProfiles = loadDestProfiles();
  const fallback = profiles[0];
  Object.keys(destProfiles).forEach((k) => {
    if (destProfiles[k] === removeId) {
      if (fallback) destProfiles[k] = fallback.id;
      else delete destProfiles[k];
    }
  });
  saveProfiles(profiles);
  saveDestProfiles(destProfiles);
  mapping = loadActiveMapping();
  renderProfileSelects();
  renderMapping();
});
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
  nativeObserver.observe(document.getElementById("dest-bar"));
  nativeObserver.observe(document.getElementById("game"));
}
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
  const toDown = [];
  const toUp = [];
  codes.forEach((code) => {
    const next = desired.get(code) || 0;
    const prev = holdRef.get(code) || 0;
    if (next > 0 && prev === 0) toDown.push(code);
    else if (next === 0 && prev > 0) toUp.push(code);
  });
  const orderOf = (code) => {
    const i = MODIFIER_ORDER.indexOf(code);
    return i >= 0 ? i : MODIFIER_ORDER.length;
  };
  toDown.sort((a, b) => {
    const am = isModifierCode(a) ? 0 : 1;
    const bm = isModifierCode(b) ? 0 : 1;
    if (am !== bm) return am - bm;
    if (am === 0) return orderOf(a) - orderOf(b);
    return 0;
  });
  toUp.sort((a, b) => {
    const am = isModifierCode(a) ? 1 : 0;
    const bm = isModifierCode(b) ? 1 : 0;
    if (am !== bm) return am - bm;
    if (am === 1) return orderOf(b) - orderOf(a);
    return 0;
  });
  toDown.forEach((code) => {
    dispatcher.keyDown(adapter, { keys: [code], mode: TRIGGER.HOLD });
    holdRef.set(code, desired.get(code) || 1);
  });
  holdRef.forEach((_, code) => {
    if (toDown.indexOf(code) < 0 && desired.has(code)) holdRef.set(code, desired.get(code));
  });
  toUp.forEach((code) => {
    dispatcher.keyUp(adapter, { keys: [code], mode: TRIGGER.HOLD });
    holdRef.delete(code);
  });
}
function syncTouchHolds() {
  const desired = new Map();
  activeTokens.forEach((token) => {
    const action = actionFor(mapping, token);
    if (action && isTouchAction(action) && action.mode === TRIGGER.HOLD) desired.set(token, action);
  });
  Array.from(desired.keys()).forEach((token) => {
    if (heldTouch.has(token)) return;
    const action = desired.get(token);
    dispatcher.touchDown(adapter, action);
    heldTouch.add(token);
    sheet.setTouchHeld(token, true);
  });
  Array.from(heldTouch).forEach((token) => {
    if (desired.has(token)) return;
    heldTouch.delete(token);
    const action = actionFor(mapping, token);
    if (action && isTouchAction(action)) dispatcher.touchUp(adapter, action);
    sheet.setTouchHeld(token, false);
  });
}
function syncSheetTouchMarkers() {
  const list = [];
  Object.keys(mapping || {}).forEach((token) => {
    const action = actionFor(mapping, token);
    if (action && isTouchAction(action)) list.push({ token, x: action.x, y: action.y });
  });
  sheet.setTouchMarkers(list);
}
function triggerable() {
  return !engine.calibrating() && !engine.capturing();
}
engine.on("pose", (p) => {
  const token = TOKEN_POSE + p.id;
  if (p.type === "enter") activeTokens.add(token);
  else activeTokens.delete(token);
  syncHolds();
  syncTouchHolds();
  if (p.type !== "enter" || !triggerable()) return;
  const action = actionFor(mapping, token);
  if (!action || action.mode === TRIGGER.HOLD) return;
  if (isTouchAction(action)) dispatcher.touchPulse(adapter, action);
  else dispatcher.pulse(adapter, action);
});
engine.on("rep", (r) => {
  if (!triggerable()) return;
  const action = actionFor(mapping, "movement:" + r.movement);
  if (!action) return;
  if (isTouchAction(action)) dispatcher.touchPulse(adapter, action);
  else dispatcher.pulse(adapter, action);
});
const sheet = createSheet({
  wrap: sheetWrap,
  textEl: sheetText,
  heldEl: sheetHeld,
  clearBtn: sheetClear,
  isActive: () => destinationId === SHEET_ADAPTER_ID && !sheetWrap.hidden,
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
function renderDetail() {
  detailBtn.setAttribute("aria-pressed", detailOn ? "true" : "false");
}
detailBtn.addEventListener("click", () => {
  detailOn = !detailOn;
  try {
    localStorage.setItem(DETAIL_KEY, detailOn ? DETAIL_ON : DETAIL_OFF);
  } catch (e) {}
  renderDetail();
  if (lastFrame) overlay.draw(lastFrame);
});
const overlay = createPoseOverlay({
  canvas,
  stage,
  video,
  alertEl,
  getPoseById: poseById,
  getTargetPoseId: ghostTarget,
  isCalibrating: () => engine.calibrating(),
  isDetail: () => detailOn,
  style: "line",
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
function savePoseEditor(label) {
  if (!pendingFeatures) return;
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
  mapping = validateMapping(activeProfile ? activeProfile.mapping : null, adapter, new Set(items().map((i) => i.token)));
  renderMapping();
  libraryUI.refresh();
}
function retryPoseEditor() {
  pendingFeatures = null;
  poseEditor.hidden = true;
  engine.startCapture();
  captureHint.textContent = "Haz la pose T para capturar";
}
function discardPoseEditor() {
  pendingFeatures = null;
  pendingReplaceId = null;
  poseEditor.hidden = true;
  captureStopBtn.hidden = true;
  engine.cancelCapture();
  captureHint.textContent = "Enciende la cámara, haz la pose T, mantén y luego ponte en la pose que quieres guardar.";
}
const poseEditorMount = mountPoseEditor(document.getElementById("body-poses"), {
  editor: poseEditor,
  nameInput: poseNameInput,
  saveButton: poseSaveBtn,
  retryButton: poseRetryBtn,
  discardButton: poseDiscardBtn,
  onSave: savePoseEditor,
  onRetry: retryPoseEditor,
  onDiscard: discardPoseEditor,
});
const captureUI = mountCapture(document.getElementById("body-poses"), {
  variant: "inline",
  cancelButton: captureStopBtn,
  hintEl: captureHint,
  secondsEl: captureSeconds,
  texts: {
    captureFailed: "No se vio el cuerpo. Vuelve a hacer la pose T.",
    countdownHint: "Ponte en la pose",
    countdownStatus: (s) => "Capturando " + s,
    holdingHint: "Mantén la pose T",
    waitingHint: "Haz la pose T para capturar",
  },
  onCaptured: (features) => {
    pendingFeatures = features;
    captureSeconds.hidden = true;
    captureStopBtn.hidden = false;
    if (pendingReplaceId) {
      const existing = poseById(pendingReplaceId);
      poseEditorMount.show(existing ? existing.name : "");
    } else {
      poseEditorMount.show(nextPoseName(library.poses, POSE_NAME_PREFIX));
    }
    captureHint.textContent = "Pose lista. Elige el nombre y guarda.";
    statusEl.textContent = "Pose capturada";
  },
  onNoBody: () => {
    statusEl.textContent = "No se vio el cuerpo";
  },
  onStatus: (text) => { statusEl.textContent = text; },
});
engine.on("capture", (c) => {
  captureUI.render({ snapshot: c, pendingFeatures });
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
const libraryUI = mountLibrary(customPosesEl, {
  layout: "inline",
  getCustomPoses: () => customPosesOf(stored, DEFAULT_POSES),
  getSelectedId: () => selectedPoseId,
  texts: {
    emptyCustom: "Aún no hay poses propias.",
    poseNameLabel: "Nombre de la pose",
    view: "Ver",
    viewing: "Viendo",
    record: "Regrabar",
    remove: "Borrar",
  },
  onRename: (id, value) => {
    stored = readLibrary();
    const i = stored.poses.findIndex((p) => p.id === id);
    if (i < 0) return;
    const next = value.trim();
    if (!next) {
      libraryUI.refresh();
      return;
    }
    stored.poses[i].name = next;
    writeLibrary(stored);
    library = mergeLibrary(DEFAULT_POSES, stored);
    syncLibraryToEngine();
    renderMapping();
  },
  onSelect: (id) => {
    selectedPoseId = selectedPoseId === id ? null : id;
    libraryUI.refresh();
  },
  onRecord: (id) => startCapture(id),
  onDelete: (id) => {
    stored = readLibrary();
    stored.poses = stored.poses.filter((p) => p.id !== id);
    writeLibrary(stored);
    library = mergeLibrary(DEFAULT_POSES, stored);
    if (selectedPoseId === id) selectedPoseId = null;
    removeAction(mapping, TOKEN_POSE + id);
    persistMapping();
    syncLibraryToEngine();
    renderMapping();
    syncSheetTouchMarkers();
    libraryUI.refresh();
    statusEl.textContent = "Pose borrada";
  },
});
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
  destination: () => destinationId,
  setDestination: (id) => setDestination(id),
  destinations: () => {
    const list = [SHEET_ADAPTER_ID];
    savedUrls.forEach((u) => list.push(URL_DEST_PREFIX + u.id));
    return list;
  },
  activeProfile: () => activeProfile ? activeProfile.id : null,
  profiles: () => profiles.map((p) => p.id),
  profileName: () => activeProfile ? activeProfile.name : "",
  savedUrls: () => JSON.parse(JSON.stringify(savedUrls)),
  engine,
  feed: (result, t, w, h) => engine.feed(result, t, w, h),
  mapping: () => JSON.parse(JSON.stringify(mapping)),
  items: () => items().map((i) => i.token),
  speed: () => speed,
  detail: () => detailOn,
  customPoses: () => customPosesOf(stored, DEFAULT_POSES).map((p) => p.id),
  selected: () => selectedPoseId,
  webUrl: () => {
    if (!isWebAdapter(adapter)) return "";
    const entry = savedUrlById(savedUrls, adapter.id.slice(URL_DEST_PREFIX.length));
    return entry ? entry.url : adapter.url || "";
  },
  setAdapter: (id) => {
    if (typeof id === "string" && id.indexOf(URL_DEST_PREFIX) === 0) return setDestination(id);
    if (typeof id === "string" && id.indexOf("http") === 0) {
      const origin = originOfUrl(id);
      const found = savedUrls.find((u) => originOfUrl(u.url) === origin);
      if (found) return setDestination(URL_DEST_PREFIX + found.id);
    }
    return false;
  },
  startCapture,
  sheetText: () => (sheetText ? sheetText.textContent : ""),
  sheetHeld: () => (sheetHeld ? sheetHeld.textContent : ""),
  clearSheet: () => sheet.clear(),
};
versionEl.textContent = GAME_VERSION;
function clampLayout(v, d) {
  return typeof v === "number" && isFinite(v) ? Math.min(LAYOUT_MAX, Math.max(LAYOUT_MIN, v)) : d;
}
function validSlots(raw) {
  if (!raw || typeof raw !== "object") return null;
  const slots = {};
  const used = new Set();
  for (const slot of LAYOUT_SLOTS) {
    const id = raw[slot];
    if (LAYOUT_PANELS.indexOf(id) === -1 || used.has(id)) return null;
    used.add(id);
    slots[slot] = id;
  }
  return slots;
}
function readLayout() {
  const fallback = { slots: { ...LAYOUT_SLOTS_DEFAULT }, left: LAYOUT_LEFT_DEFAULT, capture: LAYOUT_CAP_DEFAULT, leftNarrow: LAYOUT_LEFT_NARROW_DEFAULT, captureNarrow: LAYOUT_CAP_NARROW_DEFAULT };
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(LAYOUT_KEY)); } catch (e) { raw = null; }
  if (!raw || typeof raw !== "object") return fallback;
  let slots = validSlots(raw.slots);
  let left = clampLayout(raw.left, LAYOUT_LEFT_DEFAULT);
  const capture = clampLayout(raw.capture, LAYOUT_CAP_DEFAULT);
  if (!slots) {
    if (raw.big === "camera") {
      slots = { top: "controls", bottom: "game", focus: "capture" };
      left = clampLayout(PERCENT - left, LAYOUT_LEFT_DEFAULT);
    } else {
      slots = { ...LAYOUT_SLOTS_DEFAULT };
    }
  }
  return { slots, left, capture, leftNarrow: clampLayout(raw.leftNarrow, LAYOUT_LEFT_NARROW_DEFAULT), captureNarrow: clampLayout(raw.captureNarrow, LAYOUT_CAP_NARROW_DEFAULT) };
}
let layout = readLayout();
function saveLayout() {
  try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout)); } catch (e) {}
}
function applyLayout() {
  const rootEl = document.documentElement;
  rootEl.style.setProperty("--left-pct", layout.left + "%");
  rootEl.style.setProperty("--cap-pct", layout.capture + "%");
  rootEl.style.setProperty("--left-n", layout.leftNarrow + "%");
  rootEl.style.setProperty("--cap-n", layout.captureNarrow + "%");
  for (const slot of LAYOUT_SLOTS) {
    const el = document.getElementById(layout.slots[slot]);
    if (el && el.dataset.slot !== slot) el.dataset.slot = slot;
  }
}
function postRectSoon() {
  if (isNative() && isWebAdapter(adapter)) postNativeRect();
  resizeCanvas();
}
function focusSlot(slot) {
  if (slot !== "top" && slot !== "bottom") return;
  const id = layout.slots[slot];
  layout.slots[slot] = layout.slots.focus;
  layout.slots.focus = id;
  saveLayout();
  applyLayout();
  postRectSoon();
}
function isNarrowLayout() {
  return typeof window.matchMedia === "function" && window.matchMedia(NARROW_QUERY).matches;
}
function setupDivider(el, outer) {
  if (!el) return;
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const narrow = isNarrowLayout();
    const startX = e.clientX;
    const startY = e.clientY;
    const start = { ...layout };
    const appEl = document.getElementById("app");
    const appW = appEl ? appEl.clientWidth || 1 : 1;
    const appH = appEl ? appEl.clientHeight || 1 : 1;
    const bottomEl = document.getElementById(layout.slots.bottom);
    if (!outer && !narrow && bottomEl) start.capture = clampLayout((bottomEl.getBoundingClientRect().height / appH) * PERCENT, start.capture);
    function onMove(ev) {
      const dx = ((ev.clientX - startX) / appW) * PERCENT;
      const dy = ((ev.clientY - startY) / appH) * PERCENT;
      if (outer && narrow) layout.leftNarrow = clampLayout(start.leftNarrow + dy, start.leftNarrow);
      else if (outer) layout.left = clampLayout(start.left + dx, start.left);
      else if (narrow) layout.captureNarrow = clampLayout(start.captureNarrow - dx, start.captureNarrow);
      else layout.capture = clampLayout(start.capture - dy, start.capture);
      applyLayout();
      if (isNative() && isWebAdapter(adapter)) postNativeRect();
    }
    function onUp() {
      saveLayout();
      postRectSoon();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
    }
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
  });
}
for (const btn of document.querySelectorAll(".focus-btn")) {
  btn.addEventListener("click", () => focusSlot(btn.dataset.target));
}
setupDivider(document.getElementById("divider-h"), true);
setupDivider(document.getElementById("divider-v"), false);
applyLayout();
applyCollapse();
renderDestSelect();
renderProfileSelects();
renderSavedUrls();
updateChrome();
if (isWebAdapter(adapter)) {
  const entry = savedUrlById(savedUrls, adapter.id.slice(URL_DEST_PREFIX.length));
  const url = entry ? entry.url : adapter.url;
  if (url) {
    if (isNative()) postNativeOpen(url);
    else webFrame.src = url;
  }
}
renderMapping();
syncSheetTouchMarkers();
libraryUI.refresh();
renderDetail();
applySpeed();
resizeCanvas();
