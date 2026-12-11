import { createPoseEngine, SOURCE, STATUS, FACING, LENS, CAPTURE_STATE, CAPTURE_RESULT, CALIBRATION_RESULT, PREVIEW_JOINTS, HAND_PREVIEW_COUNT, HAND_BONES, normalizeSequence, validCalibration, isStaleFeatures, jointAngles, targetJointAngles } from "../vendor/pose-engine/engine/v2/index.js?v=0.16.0";
import { createPoseOverlay } from "../vendor/pose-engine/engine/v2/overlay-ui.js?v=0.16.0";
import { mountCapture } from "../vendor/pose-engine/engine/v2/capture-ui.js?v=0.16.0";
import { mountLibrary } from "../vendor/pose-engine/engine/v2/library-ui.js?v=0.16.0";
import { mountHands } from "../vendor/pose-engine/engine/v2/hands-ui.js?v=0.16.0";
import { mountReset } from "../vendor/pose-engine/engine/v2/reset-ui.js?v=0.16.0";
import { CAMERA_KEY, LENS_KEY, CALIBRATION_KEY, DETAIL_KEY, DETAIL_ON, DETAIL_OFF, CALIBRATION_MAX, MAX_DPR, COLOR, TEXT, NAME_MAX, DESCRIPTION_MAX } from "../vendor/pose-engine/js/config.js?v=0.16.0";
import { loadLibrary, saveLibrary, exportLibrary, parseImport, mergeLibrary, newId, nextName, playable, resetLibrary } from "../vendor/pose-engine/js/library.js?v=0.16.0";
import { SHEET_ADAPTER_ID, URL_DEST_PREFIX, getAdapter, isWebAdapter, isHoldCombo, createComboDispatcher, normalizeUrl, originOfUrl, hostnameOfUrl, makeWebAdapter, isIframeReachable, isModifierCode, MODIFIER_ORDER, TRIGGER, isNativeBridge, nativeRectOf, nativePost } from "./adapters.js?v=1.8.0";
import { itemsForLibrary, comboFor, actionFor, setAction, removeAction, setCombo, removeCombo, TOKEN_POSE, TOKEN_HAND, parseToken, migrateLegacy, loadProfiles, saveProfiles, loadSavedUrls, saveSavedUrls, loadDestProfiles, saveDestProfiles, activeProfileFor, setActiveProfileFor, loadDestination, saveDestination, validateMapping, profileById, savedUrlById } from "./mapping.js?v=1.8.0";
import { isAnalogAction, isTouchAction, analogPoint, analogJointLabel, normalizeTouch, pointInRect, ANALOG_JOINTS, ANALOG_RADIUS_DEFAULT, ANALOG_DEADZONE_DEFAULT, ANALOG_RANGE_DEFAULT } from "./touch.js?v=1.8.0";
import { KEY_PRESETS, comboLabel, normalizeCombo, createComboCapture } from "./keys.js?v=1.8.0";
import { createSheet } from "./sheet.js?v=1.8.0";
const SPEED_KEY = "pose-boxing.speed";
const COLLAPSE_KEY = "pose-boxing.collapsed";
const LAYOUT_KEY = "pose-boxing.layout";
const LAYOUT_MIN = 18;
const LAYOUT_MAX = 78;
const LAYOUT_LEFT_DEFAULT = 34;
const LAYOUT_CAP_DEFAULT = 30;
const LAYOUT_PANELS = ["controls", "capture", "game"];
const LAYOUT_SLOTS = ["top", "bottom", "focus"];
const LAYOUT_SLOTS_DEFAULT = { top: "controls", bottom: "capture", focus: "game" };
const SPEED_MIN = 0.5;
const SPEED_MAX = 1;
const SPEED_DEFAULT = 1;
const SPEED_STEP = 10;
const SECTION_POSES = "poses";
const SECTION_MAPPING = "mapping";
const SECTION_OPTIONS = "options";
const PERCENT = 100;
const WEB_ALERT_CROSS = "Esta página no acepta eventos de teclado: pertenece a otro sitio.";
const WEB_ALERT_EMPTY = "Escribe una URL válida que empiece por http:// o https://";
const MODE_PRESS_LABEL = "Pulsar";
const MODE_HOLD_LABEL = "Mantener";
const ASSIGN_HINT = "Pulsa la combinación en tu teclado o toca las teclas. Para un toque, colócalo tocando el área de juego.";
const TOUCH_PICK_HINT = "Toca el área de juego para colocar el toque";
const TOUCH_PICK_CANCEL = "Cancelar toque";
const KIND_KEYS_LABEL = "Tecla";
const KIND_TOUCH_LABEL = "Toque";
const KIND_ANALOG_LABEL = "Analógico";
const SAVE_ANALOG_LABEL = "Guardar analógico";
const ANALOG_AXIS_X = "Eje X";
const ANALOG_AXIS_Y = "Eje Y";
const ANALOG_NO_AXIS = "Sin eje";
const ANALOG_INVERT = "Invertir";
const ANALOG_DEADZONE = "Zona muerta";
const ANALOG_RANGE = "Rango";
const ANALOG_RADIUS = "Radio";
const ANALOG_DEG = "°";
const ANALOG_CENTER = "Centro";
const PLACE_TOUCH_LABEL = "Colocar toque";
const SAVE_KEYS_LABEL = "Guardar tecla";
const SAVE_TOUCH_LABEL = "Guardar toque";
const TOUCH_NO_POINT = "Sin colocar";
const REMOVE_LABEL = "Quitar";
let library = loadLibrary();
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
const mappingEl = document.getElementById("mapping");
const speedEl = document.getElementById("speed");
const versionEl = document.getElementById("version");
const captureBtn = document.getElementById("capture-pose");
const captureHandBtn = document.getElementById("capture-hand");
const posesBtn = document.getElementById("lib-poses");
const handsBtn = document.getElementById("lib-hands");
const movesBtn = document.getElementById("lib-moves");
const posesCount = document.getElementById("poses-count");
const handsCount = document.getElementById("hands-count");
const movesCount = document.getElementById("moves-count");
const maxBtn = document.getElementById("btn-max");
const stageMsg = document.getElementById("stage-msg");
const stageText = document.getElementById("stage-text");
const stageHint = document.getElementById("stage-hint");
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
const detailBtn = document.getElementById("detail");
function readKey(key, allowed, fallback) {
  try {
    const saved = localStorage.getItem(key);
    if (allowed.indexOf(saved) !== -1) return saved;
  } catch (e) {
    return fallback;
  }
  return fallback;
}
function writeKey(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    return false;
  }
}
const engine = createPoseEngine({
  video,
  facingMode: readKey(CAMERA_KEY, [FACING.USER, FACING.ENVIRONMENT], FACING.USER),
  lens: readKey(LENS_KEY, [LENS.WIDE, LENS.NORMAL], LENS.NORMAL),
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
const analogState = new Map();
let assignToken = null;
function defaultAssignDraft() {
  return { kind: "keys", keys: [], mode: TRIGGER.PRESS, x: null, y: null, radius: ANALOG_RADIUS_DEFAULT, axisXJoint: "", axisXInvert: false, axisXDeadzone: ANALOG_DEADZONE_DEFAULT, axisXRange: ANALOG_RANGE_DEFAULT, axisYJoint: "", axisYInvert: false, axisYDeadzone: ANALOG_DEADZONE_DEFAULT, axisYRange: ANALOG_RANGE_DEFAULT };
}
let assignDraft = defaultAssignDraft();
let running = false;
let source = null;
let lastFrame = null;
let busy = false;
let focusId = null;
let capturedNote = null;
let calibrationNote = null;
let pendingCapture = false;
function poseById(id) {
  return library.poses.find((p) => p.id === id) || null;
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
function analogAxisText(axisName, axis) {
  if (!axis) return "";
  const label = analogJointLabel(axis.joint);
  if (!label) return "";
  return axisName + " " + label + (axis.invert ? " · " + ANALOG_INVERT : "");
}
function analogActionText(action) {
  const parts = [];
  if (action.axisX) parts.push(analogAxisText(ANALOG_AXIS_X, action.axisX));
  if (action.axisY) parts.push(analogAxisText(ANALOG_AXIS_Y, action.axisY));
  return KIND_ANALOG_LABEL + (parts.length ? " · " + parts.join(" · ") : "");
}
function analogDraftText() {
  const parts = [];
  if (assignDraft.axisXJoint) parts.push(ANALOG_AXIS_X + " " + analogJointLabel(assignDraft.axisXJoint) + (assignDraft.axisXInvert ? " · " + ANALOG_INVERT : ""));
  if (assignDraft.axisYJoint) parts.push(ANALOG_AXIS_Y + " " + analogJointLabel(assignDraft.axisYJoint) + (assignDraft.axisYInvert ? " · " + ANALOG_INVERT : ""));
  const center = assignDraft.x === null || assignDraft.y === null ? TOUCH_NO_POINT : ANALOG_CENTER + " " + Math.round(assignDraft.x * 100) + "% " + Math.round(assignDraft.y * 100) + "%";
  return KIND_ANALOG_LABEL + " · " + center + (parts.length ? " · " + parts.join(" · ") : "");
}
function comboText(token) {
  const action = actionFor(mapping, token);
  if (!action) return "Sin asignar";
  if (isAnalogAction(action)) return analogActionText(action);
  if (isTouchAction(action)) return "Toque " + Math.round(action.x * 100) + "% " + Math.round(action.y * 100) + "% · " + modeLabel(action);
  return comboLabel(action.keys) + " · " + modeLabel(action);
}
function touchPreviewText() {
  if (assignDraft.x === null || assignDraft.y === null) return TOUCH_NO_POINT;
  return "Toque " + Math.round(assignDraft.x * 100) + "% " + Math.round(assignDraft.y * 100) + "%";
}
function assignPreviewText() {
  if (assignDraft.kind === "analog") return analogDraftText();
  const base = assignDraft.kind === "touch" ? touchPreviewText() : (assignDraft.keys.length ? comboLabel(assignDraft.keys) : "Elige las teclas");
  if (assignDraft.kind !== "touch" && !assignDraft.keys.length) return base;
  return base + " · " + modeLabel(assignDraft);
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
  if (preview) preview.textContent = assignPreviewText();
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
  const analogBtn = row.querySelector('[data-kind="analog"]');
  if (keysBtn) keysBtn.setAttribute("aria-pressed", assignDraft.kind === "keys" ? "true" : "false");
  if (touchBtn) touchBtn.setAttribute("aria-pressed", assignDraft.kind === "touch" ? "true" : "false");
  if (analogBtn) analogBtn.setAttribute("aria-pressed", assignDraft.kind === "analog" ? "true" : "false");
}
function closeAssign() {
  comboCapture.stop();
  closeTouchPick();
  assignToken = null;
  assignDraft = defaultAssignDraft();
  renderMapping();
}
function axisDraftFrom(action, axis) {
  if (!action || !axis) return { joint: "", invert: false, deadzone: ANALOG_DEADZONE_DEFAULT, range: ANALOG_RANGE_DEFAULT };
  return { joint: axis.joint, invert: axis.invert === true, deadzone: axis.deadzone, range: axis.range };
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
  if (action && isAnalogAction(action)) {
    const dx = axisDraftFrom(action, action.axisX);
    const dy = axisDraftFrom(action, action.axisY);
    assignDraft = {
      kind: "analog",
      keys: [],
      mode: TRIGGER.PRESS,
      x: action.x,
      y: action.y,
      radius: action.radius,
      axisXJoint: dx.joint,
      axisXInvert: dx.invert,
      axisXDeadzone: dx.deadzone,
      axisXRange: dx.range,
      axisYJoint: dy.joint,
      axisYInvert: dy.invert,
      axisYDeadzone: dy.deadzone,
      axisYRange: dy.range,
    };
  } else if (action && isTouchAction(action)) {
    assignDraft = Object.assign(defaultAssignDraft(), { kind: "touch", keys: [], mode: action.mode === TRIGGER.HOLD ? TRIGGER.HOLD : TRIGGER.PRESS, x: action.x, y: action.y });
  } else {
    assignDraft = Object.assign(defaultAssignDraft(), { kind: "keys", keys: action ? action.keys.slice() : [], mode: action && action.mode === TRIGGER.HOLD ? TRIGGER.HOLD : TRIGGER.PRESS, x: null, y: null });
  }
  renderMapping();
  comboCapture.start();
}
function neutralAnglesFor(token) {
  const parsed = parseToken(token);
  if (!parsed) return {};
  const pose = poseById(parsed.id);
  if (!pose || !pose.pts || !pose.pts.length) return {};
  return targetJointAngles(pose.pts) || {};
}
function buildAnalogAxis(joint, invert, deadzone, range, neutrals) {
  if (!joint) return null;
  const neutral = neutrals[joint];
  if (typeof neutral !== "number" || !Number.isFinite(neutral)) return null;
  const d = typeof deadzone === "number" && Number.isFinite(deadzone) ? deadzone : ANALOG_DEADZONE_DEFAULT;
  const r = typeof range === "number" && Number.isFinite(range) ? range : ANALOG_RANGE_DEFAULT;
  if (!(r > d)) return null;
  return { joint, invert: invert === true, deadzone: d, range: r, neutral };
}
function saveAssign(token) {
  if (assignDraft.kind === "analog") {
    if (assignDraft.x === null || assignDraft.y === null) return;
    if (!assignDraft.axisXJoint && !assignDraft.axisYJoint) return;
    const neutrals = neutralAnglesFor(token);
    const axisX = buildAnalogAxis(assignDraft.axisXJoint, assignDraft.axisXInvert, assignDraft.axisXDeadzone, assignDraft.axisXRange, neutrals);
    const axisY = buildAnalogAxis(assignDraft.axisYJoint, assignDraft.axisYInvert, assignDraft.axisYDeadzone, assignDraft.axisYRange, neutrals);
    if (!axisX && !axisY) return;
    setAction(mapping, token, { analog: true, x: assignDraft.x, y: assignDraft.y, radius: assignDraft.radius, axisX, axisY });
  } else if (assignDraft.kind === "touch") {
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
function staleForToken(token) {
  const parsed = parseToken(token);
  if (!parsed) return false;
  if (parsed.kind === "movement") {
    const move = library.movements.find((m) => m.id === parsed.id);
    if (!move) return false;
    return (move.sequence || []).some((id) => {
      const p = library.poses.find((q) => q.id === id);
      return p && isStaleFeatures(p);
    });
  }
  const pose = library.poses.find((p) => p.id === parsed.id);
  return !!pose && isStaleFeatures(pose);
}
function buildAnalogControls(token) {
  const wrap = document.createElement("div");
  const axes = [
    { title: ANALOG_AXIS_X, joint: assignDraft.axisXJoint, invert: assignDraft.axisXInvert, deadzone: assignDraft.axisXDeadzone, range: assignDraft.axisXRange, key: "X" },
    { title: ANALOG_AXIS_Y, joint: assignDraft.axisYJoint, invert: assignDraft.axisYInvert, deadzone: assignDraft.axisYDeadzone, range: assignDraft.axisYRange, key: "Y" },
  ];
  axes.forEach((axisCfg) => {
    const box = document.createElement("div");
    box.className = "analog-axis";
    const title = document.createElement("div");
    title.className = "analog-title";
    title.textContent = axisCfg.title;
    box.appendChild(title);
    const selectRow = document.createElement("div");
    selectRow.className = "analog-row";
    const select = document.createElement("select");
    select.dataset.axis = axisCfg.key;
    const none = document.createElement("option");
    none.value = "";
    none.textContent = ANALOG_NO_AXIS;
    select.appendChild(none);
    ANALOG_JOINTS.forEach((joint) => {
      const opt = document.createElement("option");
      opt.value = joint.id;
      opt.textContent = joint.label;
      select.appendChild(opt);
    });
    select.value = axisCfg.joint || "";
    select.setAttribute("aria-label", axisCfg.title);
    select.addEventListener("change", () => {
      if (axisCfg.key === "X") assignDraft.axisXJoint = select.value;
      else assignDraft.axisYJoint = select.value;
      renderMapping();
    });
    selectRow.appendChild(select);
    box.appendChild(selectRow);
    if (axisCfg.joint) {
      const params = document.createElement("div");
      params.className = "analog-row";
      const dzLabel = document.createElement("label");
      dzLabel.textContent = ANALOG_DEADZONE;
      const dzInput = document.createElement("input");
      dzInput.type = "number";
      dzInput.dataset.axis = axisCfg.key;
      dzInput.dataset.field = "deadzone";
      dzInput.min = "0";
      dzInput.max = "60";
      dzInput.step = "1";
      dzInput.value = String(axisCfg.deadzone);
      dzInput.setAttribute("aria-label", ANALOG_DEADZONE);
      const dzUnit = document.createElement("span");
      dzUnit.className = "analog-unit";
      dzUnit.textContent = ANALOG_DEG;
      const dzPair = document.createElement("span");
      dzPair.className = "analog-pair";
      const rgPair = document.createElement("span");
      rgPair.className = "analog-pair";
      const rgLabel = document.createElement("label");
      rgLabel.textContent = ANALOG_RANGE;
      const rgInput = document.createElement("input");
      rgInput.type = "number";
      rgInput.dataset.axis = axisCfg.key;
      rgInput.dataset.field = "range";
      rgInput.min = "1";
      rgInput.max = "180";
      rgInput.step = "1";
      rgInput.value = String(axisCfg.range);
      rgInput.setAttribute("aria-label", ANALOG_RANGE);
      const rgUnit = document.createElement("span");
      rgUnit.className = "analog-unit";
      rgUnit.textContent = ANALOG_DEG;
      const check = document.createElement("label");
      check.className = "analog-check";
      const checkInput = document.createElement("input");
      checkInput.type = "checkbox";
      checkInput.checked = !!axisCfg.invert;
      checkInput.setAttribute("aria-label", ANALOG_INVERT);
      checkInput.addEventListener("change", () => {
        if (axisCfg.key === "X") assignDraft.axisXInvert = checkInput.checked;
        else assignDraft.axisYInvert = checkInput.checked;
        refreshAssignPanel();
      });
      check.appendChild(checkInput);
      check.appendChild(document.createTextNode(ANALOG_INVERT));
      const applyNumber = (input, isDeadzone) => {
        const value = parseFloat(input.value);
        if (!Number.isFinite(value)) return;
        if (axisCfg.key === "X") {
          if (isDeadzone) assignDraft.axisXDeadzone = value;
          else assignDraft.axisXRange = value;
        } else {
          if (isDeadzone) assignDraft.axisYDeadzone = value;
          else assignDraft.axisYRange = value;
        }
        refreshAssignPanel();
      };
      dzInput.addEventListener("input", () => applyNumber(dzInput, true));
      rgInput.addEventListener("input", () => applyNumber(rgInput, false));
      params.appendChild(dzPair);
      dzPair.appendChild(dzLabel);
      dzPair.appendChild(dzInput);
      dzPair.appendChild(dzUnit);
      params.appendChild(rgPair);
      rgPair.appendChild(rgLabel);
      rgPair.appendChild(rgInput);
      rgPair.appendChild(rgUnit);
      params.appendChild(check);
      box.appendChild(params);
    }
    wrap.appendChild(box);
  });
  const centerRow = document.createElement("div");
  centerRow.className = "analog-row";
  const placeBtn = document.createElement("button");
  placeBtn.type = "button";
  placeBtn.textContent = PLACE_TOUCH_LABEL;
  placeBtn.addEventListener("click", () => openTouchPick());
  const radiusLabel = document.createElement("label");
  radiusLabel.textContent = ANALOG_RADIUS;
  const radiusInput = document.createElement("input");
  radiusInput.type = "number";
  radiusInput.min = "3";
  radiusInput.max = "25";
  radiusInput.step = "1";
  radiusInput.value = String(Math.round(assignDraft.radius * 100));
  radiusInput.setAttribute("aria-label", ANALOG_RADIUS);
  radiusInput.addEventListener("input", () => {
    const value = parseFloat(radiusInput.value);
    if (!Number.isFinite(value)) return;
    assignDraft.radius = Math.min(0.25, Math.max(0.03, value / 100));
    refreshAssignPanel();
  });
  const radiusUnit = document.createElement("span");
  radiusUnit.className = "analog-unit";
  radiusUnit.textContent = "%";
  centerRow.appendChild(placeBtn);
  centerRow.appendChild(radiusLabel);
  centerRow.appendChild(radiusInput);
  centerRow.appendChild(radiusUnit);
  wrap.appendChild(centerRow);
  return wrap;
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
  const groupLabels = { pose: "Poses", hand: "Gestos", movement: "Movimientos" };
  let currentKind = null;
  if (!list.length) {
    const empty = document.createElement("p");
    empty.className = "hint";
    empty.textContent = "Aún no hay poses, gestos ni movimientos. Captura algunos para mapearlos.";
    mappingEl.appendChild(empty);
  }
  list.forEach((item) => {
    const token = item.token;
    const parsed = parseToken(token);
    const kind = parsed ? parsed.kind : "pose";
    if (kind !== currentKind) {
      currentKind = kind;
      const heading = document.createElement("h3");
      heading.className = "mapping-group";
      heading.dataset.group = kind;
      heading.textContent = groupLabels[kind] || kind;
      mappingEl.appendChild(heading);
    }
    const wrap = document.createElement("div");
    wrap.className = "action";
    wrap.dataset.token = token;
    const head = document.createElement("div");
    head.className = "action-head";
    const name = document.createElement("span");
    name.className = "action-name";
    name.textContent = item.name;
    if (staleForToken(token)) {
      const tag = document.createElement("span");
      tag.className = "stale-tag";
      tag.textContent = TEXT.staleTag || "Recapturar";
      tag.title = TEXT.staleHint || "";
      name.appendChild(tag);
    }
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
        releaseAnalogToken(token);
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
      let analogBtn = null;
      if (kind === "pose") {
        analogBtn = document.createElement("button");
        analogBtn.type = "button";
        analogBtn.textContent = KIND_ANALOG_LABEL;
        analogBtn.dataset.kind = "analog";
        analogBtn.setAttribute("aria-pressed", assignDraft.kind === "analog" ? "true" : "false");
        analogBtn.addEventListener("click", () => { assignDraft.kind = "analog"; comboCapture.stop(); renderMapping(); });
        kindRow.appendChild(analogBtn);
      }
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
      if (assignDraft.kind !== "analog") panel.appendChild(modeRow);
      if (assignDraft.kind === "analog") {
        panel.appendChild(buildAnalogControls(token));
      } else if (assignDraft.kind === "touch") {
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
      preview.textContent = assignPreviewText();
      panel.appendChild(preview);
      const actionRow = document.createElement("div");
      actionRow.className = "row";
      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.textContent = assignDraft.kind === "analog" ? SAVE_ANALOG_LABEL : assignDraft.kind === "touch" ? SAVE_TOUCH_LABEL : SAVE_KEYS_LABEL;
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
  releaseAllAnalog();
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
    if (action && isAnalogAction(action)) list.push({ token, x: action.x, y: action.y, label: KIND_ANALOG_LABEL });
    else if (action && isTouchAction(action)) list.push({ token, x: action.x, y: action.y });
  });
  sheet.setTouchMarkers(list);
}
function analogAngles(frame) {
  const angles = {};
  if (!frame || !frame.landmarks) return angles;
  try {
    jointAngles(frame.landmarks).forEach((entry) => {
      if (entry && entry.joint && typeof entry.angleDeg === "number" && Number.isFinite(entry.angleDeg)) angles[entry.joint] = entry.angleDeg;
    });
  } catch (e) {}
  return angles;
}
function releaseAnalogToken(token) {
  const held = analogState.get(token);
  if (!held) return;
  dispatcher.analogEnd(adapter, token, { x: held.x, y: held.y });
  analogState.delete(token);
  sheet.setTouchHeld(token, false);
}
function releaseAllAnalog() {
  Array.from(analogState.keys()).forEach((token) => releaseAnalogToken(token));
}
function syncAnalog(frame) {
  Object.keys(mapping || {}).forEach((token) => {
    const action = actionFor(mapping, token);
    if (!action || !isAnalogAction(action)) return;
    const wanted = activeTokens.has(token);
    const held = analogState.get(token);
    if (!wanted) {
      if (held) releaseAnalogToken(token);
      return;
    }
    const angles = analogAngles(frame);
    const stageW = gameStage.clientWidth || 1;
    const stageH = gameStage.clientHeight || 1;
    if (!held) {
      dispatcher.analogStart(adapter, token, { x: action.x, y: action.y });
      analogState.set(token, { x: action.x, y: action.y });
      sheet.setTouchHeld(token, true);
    }
    const point = analogPoint(action, angles, stageW, stageH);
    if (!point) return;
    const current = analogState.get(token);
    if (!current) return;
    if (Math.abs(point.x - current.x) > 0.002 || Math.abs(point.y - current.y) > 0.002) {
      dispatcher.analogMove(adapter, token, point);
      analogState.set(token, { x: point.x, y: point.y });
    }
  });
  Array.from(analogState.keys()).forEach((token) => {
    const action = actionFor(mapping, token);
    if (!action || !isAnalogAction(action)) releaseAnalogToken(token);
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
  syncTouchHolds();
  if (p.type !== "enter" || !triggerable()) return;
  const action = actionFor(mapping, token);
  if (!action || action.mode === TRIGGER.HOLD || isAnalogAction(action)) return;
  if (isTouchAction(action)) dispatcher.touchPulse(adapter, action);
  else dispatcher.pulse(adapter, action);
});
engine.on("rep", (r) => {
  focusId = r.movement;
  if (!triggerable()) return;
  const action = actionFor(mapping, "movement:" + r.movement);
  if (!action || isAnalogAction(action)) return;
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
  const move = frame.movements && frame.movements[focusId];
  if (move && move.sequence && move.sequence.length) {
    const idx = move.step >= 0 ? (move.step + 1) % move.sequence.length : 0;
    return move.sequence[idx];
  }
  if (frame.active && frame.active.id) return frame.active.id;
  if (frame.best && frame.best.id) return frame.best.id;
  return null;
}
const overlay = createPoseOverlay({
  canvas,
  stage,
  video,
  alertEl,
  getPoseById: poseById,
  getTargetPoseId: ghostTarget,
  isCalibrating: () => engine.calibrating(),
  isDetail: () => detailOn,
  style: "silhouette",
});
const captureUI = mountCapture(stage, {
  variant: "banner",
  button: captureBtn,
  texts: TEXT,
});
function renderCaptureUI(snapshot) {
  captureUI.render({
    snapshot: snapshot || null,
    calibration: { active: engine.calibrating(), snapshot: lastFrame && lastFrame.calibration },
    pending: pendingCapture,
    capturedNote,
    calibrationNote,
  });
}
const handsUI = mountHands(stage, {});
function renderHands(snapshot) {
  handsUI.render(snapshot || { state: "off" });
}
const THUMB_PX = 44;
const THUMB_BONES = Object.freeze([
  ["left_shoulder", "right_shoulder"], ["left_hip", "right_hip"], ["left_shoulder", "left_hip"], ["right_shoulder", "right_hip"],
  ["left_shoulder", "left_elbow"], ["left_elbow", "left_wrist"], ["right_shoulder", "right_elbow"], ["right_elbow", "right_wrist"],
  ["left_hip", "left_knee"], ["left_knee", "left_ankle"], ["right_hip", "right_knee"], ["right_knee", "right_ankle"],
].map(([a, b]) => [PREVIEW_JOINTS.indexOf(a), PREVIEW_JOINTS.indexOf(b)]));
const NOSE_INDEX = PREVIEW_JOINTS.indexOf("nose");
const HEAD_RADIUS_RATIO = 0.06;
function drawThumb(el, pts, size) {
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  el.width = Math.round(size * dpr);
  el.height = Math.round(size * dpr);
  el.style.width = size + "px";
  el.style.height = size + "px";
  const c = el.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, size, size);
  if (!pts || !pts.length) return;
  const at = (q) => ({ x: q[0] * size, y: q[1] * size });
  const scale = size / THUMB_PX;
  c.lineCap = "round";
  c.lineWidth = 3 * scale;
  c.strokeStyle = COLOR.thumb;
  THUMB_BONES.forEach(([a, b]) => {
    const pa = pts[a];
    const pb = pts[b];
    if (!pa || !pb) return;
    const A = at(pa);
    const B = at(pb);
    c.beginPath();
    c.moveTo(A.x, A.y);
    c.lineTo(B.x, B.y);
    c.stroke();
  });
  const nose = pts[NOSE_INDEX];
  if (nose) {
    const N = at(nose);
    c.fillStyle = COLOR.thumbJoint;
    c.beginPath();
    c.arc(N.x, N.y, Math.max(2.2 * scale, size * HEAD_RADIUS_RATIO), 0, Math.PI * 2);
    c.fill();
  }
}
function bodyPoses(list) {
  return (list || []).filter((p) => p.kind !== "hand");
}
function handPoses(list) {
  return (list || []).filter((p) => p.kind === "hand");
}
function syncEngine() {
  engine.setPoses(library.poses);
  engine.setMovements(library.movements);
  posesCount.textContent = String(bodyPoses(library.poses).length);
  handsCount.textContent = String(handPoses(library.poses).length);
  movesCount.textContent = String(library.movements.length);
  if (focusId && !library.movements.some((m) => m.id === focusId)) focusId = null;
}
function commit() {
  saveLibrary(library);
  syncEngine();
}
function refreshMappingItems() {
  mapping = loadActiveMapping();
  renderMapping();
  syncSheetTouchMarkers();
}
const libraryUI = mountLibrary(document.body, {
  layout: "dialog",
  getLibrary: () => library,
  replaceLibrary: (lib) => { library = lib; },
  commit: () => {
    saveLibrary(library);
    syncEngine();
  },
  onReset: () => {
    focusId = null;
  },
  onChange: () => refreshMappingItems(),
  data: { exportLibrary, parseImport, mergeLibrary, newId, nextName, playable, resetLibrary },
  drawThumb: (el, pts, size) => drawThumb(el, pts, size),
  normalizeSequence: (seq) => normalizeSequence(seq),
  nameMax: NAME_MAX,
  descriptionMax: DESCRIPTION_MAX,
  texts: TEXT,
});
posesBtn.addEventListener("click", () => libraryUI.open("poses"));
handsBtn.addEventListener("click", () => libraryUI.open("hands"));
movesBtn.addEventListener("click", () => libraryUI.open("moves"));
function showMessage(text, hint) {
  stageText.textContent = text;
  stageHint.textContent = hint || "";
  stageMsg.hidden = false;
}
function hideMessage() {
  stageMsg.hidden = true;
}
function readCalibrations() {
  try {
    const all = JSON.parse(localStorage.getItem(CALIBRATION_KEY));
    return all && typeof all === "object" && !Array.isArray(all) ? all : {};
  } catch (e) {
    return {};
  }
}
function cameraKey() {
  const state = engine.getState();
  return state.facingMode + ":" + (state.deviceId || "");
}
function storeCalibration(calibration) {
  const all = readCalibrations();
  all[cameraKey()] = Object.assign({}, calibration, { at: new Date().toISOString() });
  const keys = Object.keys(all).sort((a, b) => String(all[b].at).localeCompare(String(all[a].at)));
  const kept = {};
  keys.slice(0, CALIBRATION_MAX).forEach((k) => { kept[k] = all[k]; });
  writeKey(CALIBRATION_KEY, JSON.stringify(kept));
}
function applyCalibration() {
  if (source !== SOURCE.CAMERA) return;
  const saved = readCalibrations()[cameraKey()];
  if (validCalibration(saved)) {
    engine.setCalibration(saved);
    return;
  }
  engine.setCalibration(null);
  startCalibration();
}
function startCalibration() {
  calibrationNote = null;
  capturedNote = null;
  if (engine.capturing()) pendingCapture = true;
  engine.startCalibration();
  renderCalibrationButton();
  renderCaptureUI(null);
}
function finishPendingCapture(needsRelease) {
  if (!pendingCapture) return;
  pendingCapture = false;
  engine.startCapture({ needsRelease });
}
const camBtn = document.getElementById("cam");
const calibrateBtn = document.getElementById("calibrate");
function renderCalibrationButton() {
  const on = engine.calibrating();
  calibrateBtn.textContent = on ? TEXT.calibrateSkip : TEXT.calibrate;
  calibrateBtn.classList.toggle("on", on);
  calibrateBtn.setAttribute("aria-pressed", String(on));
}
function renderDetailButton() {
  detailBtn.setAttribute("aria-pressed", String(detailOn));
  detailBtn.setAttribute("aria-label", TEXT.detail);
}
function renderCameraChrome() {
  const mode = engine.getState().facingMode;
  video.classList.toggle("mirrored", mode === FACING.USER && source === SOURCE.CAMERA);
}
function resizeCanvas() {
  overlay.resize();
  if (lastFrame) overlay.draw(lastFrame);
}
new ResizeObserver(resizeCanvas).observe(stage);
window.addEventListener("resize", resizeCanvas);
function setRunning(on, src) {
  running = on;
  source = on ? src : null;
  camBtn.textContent = on && src === SOURCE.CAMERA ? TEXT.stop : TEXT.start;
  camBtn.classList.toggle("on", on && src === SOURCE.CAMERA);
  if (!on) {
    alertEl.hidden = true;
    activeTokens.clear();
    holdRef.clear();
    releaseAllAnalog();
  }
  renderCameraChrome();
}
async function startCamera() {
  if (busy) return false;
  busy = true;
  try { engine.requestGravity(); } catch (e) {}
  showMessage(TEXT.loading, TEXT.idleHint);
  try {
    await engine.start({ source: SOURCE.CAMERA });
    setRunning(true, SOURCE.CAMERA);
    hideMessage();
    applyCalibration();
    return true;
  } catch (e) {
    setRunning(false);
    overlay.clear();
    showMessage(TEXT.errors[e.code] || TEXT.errors["camera-error"], "");
    return false;
  } finally {
    busy = false;
  }
}
function stopAll() {
  pendingCapture = false;
  calibrationNote = null;
  engine.stop();
  renderCalibrationButton();
  setRunning(false);
  lastFrame = null;
  overlay.clear();
  renderHands({ state: "off" });
  showMessage(TEXT.idle, TEXT.idleHint);
}
function addCapturedPose(features, kind) {
  const isHand = kind === "hand";
  const list = isHand ? handPoses(library.poses) : bodyPoses(library.poses);
  const pose = Object.assign({ id: newId("p-"), name: nextName(list, isHand ? TEXT.handPrefix : TEXT.posePrefix), description: "", createdAt: new Date().toISOString() }, features);
  if (isHand) {
    pose.kind = "hand";
    pose.alt = true;
  }
  library.poses.push(pose);
  commit();
  refreshMappingItems();
  return pose;
}
engine.on("status", (s) => {
  if (s.state === STATUS.OPENING_CAMERA) stageText.textContent = TEXT.opening;
  if (s.state === STATUS.LOADING_MODEL) stageText.textContent = TEXT.loading;
});
engine.on("frame", (frame) => {
  lastFrame = frame;
  overlay.draw(frame);
  overlay.updateAlert(frame, running);
  renderHands(frame.hands);
  renderCaptureUI(frame.capture);
  syncAnalog(frame);
});
engine.on("capture", (c) => {
  if (c.result === CAPTURE_RESULT.CAPTURED) {
    const pose = addCapturedPose(c.features, c.kind);
    capturedNote = { at: performance.now(), ok: true, text: pose.name + " " + TEXT.captured };
  } else if (c.result === CAPTURE_RESULT.NO_BODY) {
    capturedNote = { at: performance.now(), ok: false, text: TEXT.captureFailed };
  }
  renderCaptureUI(c);
});
engine.on("calibration", (c) => {
  if (c.result === CALIBRATION_RESULT.CALIBRATED && c.calibration) {
    storeCalibration(c.calibration);
    const missing = c.calibration.missing || [];
    calibrationNote = { at: performance.now(), title: TEXT.calDone, hint: missing.length ? TEXT.missing(missing) + ". " + TEXT.calPartial : "" };
    finishPendingCapture(true);
  }
  renderCalibrationButton();
  renderCaptureUI(lastFrame && lastFrame.capture);
});
engine.on("error", (e) => {
  if (e.code === "detect-failed") {
    setRunning(false);
    showMessage(TEXT.errors[e.code], "");
  }
});
camBtn.addEventListener("click", () => {
  if (running && source === SOURCE.CAMERA) stopAll();
  else startCamera();
});
function activeCaptureKind() {
  const f = engine.lastFrame();
  return engine.capturing() && f && f.capture ? f.capture.kind : "body";
}
captureBtn.addEventListener("click", async () => {
  if (pendingCapture) {
    pendingCapture = false;
    renderCaptureUI(null);
    return;
  }
  if (engine.capturing()) {
    if (activeCaptureKind() === "body") {
      engine.cancelCapture();
      return;
    }
    engine.cancelCapture();
  }
  capturedNote = null;
  if (!running && !(await startCamera())) return;
  if (engine.calibrating()) {
    pendingCapture = true;
    renderCaptureUI(null);
    return;
  }
  engine.startCapture();
  renderCaptureUI({ state: CAPTURE_STATE.WAITING, needsRelease: false, holdProgress: 0, seconds: 0 });
});
async function touchHandCapture() {
  if (!running && !(await startCamera())) return;
  if (engine.calibrating()) engine.cancelCalibration();
  if (!engine.capturing()) {
    engine.startHandCapture();
    renderCaptureUI({ state: CAPTURE_STATE.WAITING, kind: "hand", needsRelease: false, holdProgress: 0, seconds: 0 });
  }
  engine.touch();
}
stage.addEventListener("pointerdown", (e) => {
  if (e.target && e.target.closest && e.target.closest("button")) return;
  void touchHandCapture();
}, false);
captureHandBtn.addEventListener("click", async () => {
  if (engine.capturing()) {
    if (activeCaptureKind() === "hand") {
      engine.cancelCapture();
      return;
    }
    engine.cancelCapture();
  }
  capturedNote = null;
  if (!running && !(await startCamera())) return;
  if (engine.calibrating()) engine.cancelCalibration();
  engine.startHandCapture();
  renderCaptureUI({ state: CAPTURE_STATE.WAITING, kind: "hand", needsRelease: false, holdProgress: 0, seconds: 0 });
});
calibrateBtn.addEventListener("click", async () => {
  if (engine.calibrating()) {
    engine.cancelCalibration();
    renderCalibrationButton();
    finishPendingCapture(false);
    renderCaptureUI(lastFrame && lastFrame.capture);
    return;
  }
  if (!running || source !== SOURCE.CAMERA) {
    if (!(await startCamera())) return;
    if (engine.calibrating()) return;
  }
  startCalibration();
});
detailBtn.addEventListener("click", () => {
  detailOn = !detailOn;
  writeKey(DETAIL_KEY, detailOn ? DETAIL_ON : DETAIL_OFF);
  renderDetailButton();
  if (lastFrame) overlay.draw(lastFrame);
});
window.poseBoxingAudioAway = (away) => {
  if (away && running) stopAll();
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
  const fallback = { slots: { ...LAYOUT_SLOTS_DEFAULT }, left: LAYOUT_LEFT_DEFAULT, capture: LAYOUT_CAP_DEFAULT, maximized: false };
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(LAYOUT_KEY)); } catch (e) { raw = null; }
  if (!raw || typeof raw !== "object") return fallback;
  let slots = validSlots(raw.slots);
  let left = clampLayout(raw.left, LAYOUT_LEFT_DEFAULT);
  const capture = clampLayout(raw.capture, LAYOUT_CAP_DEFAULT);
  const maximized = raw.maximized === true;
  if (!slots) {
    if (raw.big === "camera") {
      slots = { top: "controls", bottom: "game", focus: "capture" };
      left = clampLayout(PERCENT - left, LAYOUT_LEFT_DEFAULT);
    } else {
      slots = { ...LAYOUT_SLOTS_DEFAULT };
    }
  }
  return { slots, left, capture, maximized };
}
let layout = readLayout();
function saveLayout() {
  try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout)); } catch (e) {}
}
function applyLayout() {
  const rootEl = document.documentElement;
  rootEl.style.setProperty("--left-pct", layout.left + "%");
  rootEl.style.setProperty("--cap-pct", layout.capture + "%");
  for (const slot of LAYOUT_SLOTS) {
    const el = document.getElementById(layout.slots[slot]);
    if (el && el.dataset.slot !== slot) el.dataset.slot = slot;
  }
  const appEl = document.getElementById("app");
  const on = !!layout.maximized;
  if (appEl) appEl.dataset.max = on ? "game" : "";
  if (maxBtn) maxBtn.setAttribute("aria-pressed", String(on));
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
function setupDivider(el, horizontal) {
  if (!el) return;
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startY = e.clientY;
    const startLeft = layout.left;
    const startCap = layout.capture;
    const appEl = document.getElementById("app");
    const appW = appEl ? appEl.clientWidth || 1 : 1;
    const leftH = appEl ? appEl.clientHeight || 1 : 1;
    function onMove(ev) {
      const portrait = window.matchMedia("(orientation: portrait) and (min-width: 640px)").matches;
      if (horizontal) {
        const delta = portrait ? ((ev.clientY - startY) / leftH) * PERCENT : ((ev.clientX - startX) / appW) * PERCENT;
        layout.left = Math.min(LAYOUT_MAX, Math.max(LAYOUT_MIN, startLeft + delta));
      } else {
        const delta = portrait ? ((ev.clientX - startX) / appW) * PERCENT : ((startY - ev.clientY) / leftH) * PERCENT;
        layout.capture = Math.min(LAYOUT_MAX, Math.max(LAYOUT_MIN, startCap + delta));
      }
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
  if (btn.id === "btn-max") continue;
  btn.addEventListener("click", () => focusSlot(btn.dataset.target));
}
maxBtn.addEventListener("click", () => {
  layout.maximized = !layout.maximized;
  saveLayout();
  applyLayout();
  postRectSoon();
});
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
syncEngine();
renderDetailButton();
renderCaptureUI(null);
showMessage(TEXT.idle, TEXT.idleHint);
setRunning(false);
applySpeed();
resizeCanvas();
