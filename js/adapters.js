import { keyForCode, normalizeCombo } from "./keys.js?v=1.3.0";
export const TARGET = Object.freeze({ DOCUMENT: "document", IFRAME: "iframe" });
export const TRIGGER = Object.freeze({ PRESS: "press", HOLD: "hold" });
export const NATIVE_HANDLER = "poseBoxing";
export function nativeHandler(win) {
  const w = typeof win !== "undefined" ? win : (typeof window !== "undefined" ? window : null);
  return w && w.webkit && w.webkit.messageHandlers ? w.webkit.messageHandlers[NATIVE_HANDLER] : null;
}
export function isNativeBridge(win) {
  return !!nativeHandler(win);
}
export function nativeRectOf(el) {
  if (!el || typeof el.getBoundingClientRect !== "function") return null;
  const r = el.getBoundingClientRect();
  const n = (v) => Math.round(v * 10) / 10;
  return { x: n(r.left), y: n(r.top), width: n(r.width), height: n(r.height) };
}
export function nativePost(win, message) {
  const handler = nativeHandler(win);
  if (!handler) return false;
  try {
    handler.postMessage(message);
    return true;
  } catch (e) {
    return false;
  }
}
export function keyCodeForCode(code) {
  const extra = { Space: 32, Enter: 13, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, ShiftLeft: 16, ShiftRight: 16, ControlLeft: 17, ControlRight: 17, AltLeft: 18, AltRight: 18, MetaLeft: 91, MetaRight: 92, Tab: 9, Escape: 27, Backspace: 8, Delete: 46, CapsLock: 20, Comma: 188, Period: 190, Slash: 191, Minus: 189, Equal: 187, BracketLeft: 219, BracketRight: 221, Quote: 222, Backquote: 192, Semicolon: 186 };
  if (extra[code]) return extra[code];
  if (typeof code === "string" && /^Key[A-Z]$/.test(code)) return code.charCodeAt(3);
  if (typeof code === "string" && /^Digit[0-9]$/.test(code)) return code.charCodeAt(5);
  return 0;
}
export const PULSE_MS = 90;
export const ACTIVE_ADAPTER_ID = "boxing-fury";
export const WEB_ADAPTER_PREFIX = "web:";
export const WEB_URL_KEY = "pose-boxing.web-url";
export const ADAPTERS = Object.freeze([
  Object.freeze({
    id: ACTIVE_ADAPTER_ID,
    kind: "game",
    name: "Boxing Fury",
    target: TARGET.DOCUMENT,
    actions: Object.freeze([
      Object.freeze({ id: "punch", name: "Golpe", code: "KeyW", trigger: TRIGGER.PRESS }),
      Object.freeze({ id: "kick", name: "Patada", code: "KeyS", trigger: TRIGGER.PRESS }),
      Object.freeze({ id: "block", name: "Bloqueo", code: "Space", trigger: TRIGGER.HOLD }),
      Object.freeze({ id: "moveLeft", name: "Mover a la izquierda", code: "KeyA", trigger: TRIGGER.HOLD }),
      Object.freeze({ id: "moveRight", name: "Mover a la derecha", code: "KeyD", trigger: TRIGGER.HOLD }),
    ]),
    defaultCombos: Object.freeze({
      "pose:p-puno-izquierdo": Object.freeze({ keys: Object.freeze(["KeyW"]), mode: TRIGGER.PRESS }),
      "pose:p-puno-derecho": Object.freeze({ keys: Object.freeze(["KeyW"]), mode: TRIGGER.PRESS }),
      "pose:p-guardia-izquierda": Object.freeze({ keys: Object.freeze(["Space"]), mode: TRIGGER.HOLD }),
      "pose:p-guardia-derecha": Object.freeze({ keys: Object.freeze(["Space"]), mode: TRIGGER.HOLD }),
      "pose:p-defensa": Object.freeze({ keys: Object.freeze(["Space"]), mode: TRIGGER.HOLD }),
      "pose:p-mano-derecha-t": Object.freeze({ keys: Object.freeze(["KeyA"]), mode: TRIGGER.HOLD }),
      "pose:p-esquiva-izquierda": Object.freeze({ keys: Object.freeze(["KeyA"]), mode: TRIGGER.HOLD }),
      "pose:p-mano-izquierda-t": Object.freeze({ keys: Object.freeze(["KeyD"]), mode: TRIGGER.HOLD }),
      "pose:p-esquiva-derecha": Object.freeze({ keys: Object.freeze(["KeyD"]), mode: TRIGGER.HOLD }),
    }),
  }),
]);
export function originOfUrl(url) {
  if (typeof url !== "string") return null;
  const text = url.trim();
  if (!text) return null;
  let parsed = null;
  try {
    parsed = new URL(text);
  } catch (e) {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  return parsed.origin;
}
export function normalizeUrl(url) {
  if (typeof url !== "string") return null;
  const text = url.trim();
  if (!text) return null;
  let parsed = null;
  try {
    parsed = new URL(text);
  } catch (e) {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  return parsed.href;
}
export function adapterIdForUrl(url) {
  const origin = originOfUrl(url);
  return origin ? WEB_ADAPTER_PREFIX + origin : null;
}
export function makeWebAdapter(url) {
  const origin = originOfUrl(url);
  const id = origin ? WEB_ADAPTER_PREFIX + origin : WEB_ADAPTER_PREFIX + "sin-origen";
  return Object.freeze({
    id,
    kind: "web",
    name: "Página web",
    target: TARGET.IFRAME,
    origin,
    url: normalizeUrl(url),
    actions: Object.freeze([]),
    defaultCombos: Object.freeze({}),
  });
}
export function getAdapter(id) {
  const found = ADAPTERS.find((a) => a.id === id);
  if (found) return found;
  if (typeof id === "string" && id.indexOf(WEB_ADAPTER_PREFIX) === 0) return makeWebAdapter(id.slice(WEB_ADAPTER_PREFIX.length));
  return ADAPTERS[0];
}
export function isWebAdapter(adapter) {
  return !!adapter && adapter.kind === "web";
}
export function isHoldCombo(combo) {
  return !!combo && combo.mode === TRIGGER.HOLD;
}
export function cloneCombo(combo) {
  const keys = normalizeCombo(combo && combo.keys);
  if (!keys.length) return null;
  return { keys, mode: combo.mode === TRIGGER.HOLD ? TRIGGER.HOLD : TRIGGER.PRESS };
}
export function defaultCombosFor(adapter) {
  const out = {};
  const defaults = adapter && adapter.defaultCombos ? adapter.defaultCombos : {};
  Object.keys(defaults).forEach((token) => {
    const combo = cloneCombo(defaults[token]);
    if (combo) out[token] = combo;
  });
  return out;
}
export function resolveComboTarget(adapter, getFrame) {
  if (isWebAdapter(adapter)) {
    const frame = typeof getFrame === "function" ? getFrame() : null;
    if (!frame) return null;
    try {
      if (frame.contentDocument) return frame.contentDocument;
    } catch (e) {
      return null;
    }
    return frame.contentWindow || null;
  }
  return document;
}
export function isIframeReachable(frame) {
  try {
    if (!frame || !frame.contentWindow) return false;
    return frame.contentWindow.origin === window.origin;
  } catch (e) {
    return false;
  }
}
export function dispatchKeyEvent(target, type, code) {
  if (!target || typeof target.dispatchEvent !== "function") return false;
  target.dispatchEvent(new KeyboardEvent(type, { code, key: keyForCode(code), bubbles: true, cancelable: true }));
  return true;
}
function modifiersOf(keys) {
  const has = (re) => keys.some((c) => re.test(c));
  return { shiftKey: has(/^Shift/), ctrlKey: has(/^Control/), altKey: has(/^Alt/), metaKey: has(/^Meta/) };
}
export function createComboDispatcher(options) {
  const opts = Object.assign({ getFrame: null, onUnreachable: null }, options || {});
  const held = new Set();
  function native() {
    return isNativeBridge();
  }
  function heldCodes(adapter) {
    const prefix = adapter.id + ":";
    return Array.from(held).filter((key) => key.indexOf(prefix) === 0).map((key) => key.slice(prefix.length));
  }
  function nativeDown(adapter, clean, code) {
    const key = adapter.id + ":" + code;
    if (held.has(key)) return false;
    held.add(key);
    const mods = modifiersOf(heldCodes(adapter));
    return nativePost(undefined, { type: "key", phase: "down", key: keyForCode(code), code, keyCode: keyCodeForCode(code), shiftKey: mods.shiftKey, ctrlKey: mods.ctrlKey, altKey: mods.altKey, metaKey: mods.metaKey });
  }
  function nativeUp(adapter, clean, code) {
    const key = adapter.id + ":" + code;
    if (!held.delete(key)) return false;
    const mods = modifiersOf(heldCodes(adapter).concat([code]));
    return nativePost(undefined, { type: "key", phase: "up", key: keyForCode(code), code, keyCode: keyCodeForCode(code), shiftKey: mods.shiftKey, ctrlKey: mods.ctrlKey, altKey: mods.altKey, metaKey: mods.metaKey });
  }
  function targetFor(adapter) {
    return resolveComboTarget(adapter, opts.getFrame);
  }
  function reachable(adapter) {
    if (isWebAdapter(adapter) && native()) return true;
    if (!isWebAdapter(adapter)) return true;
    const frame = typeof opts.getFrame === "function" ? opts.getFrame() : null;
    if (!frame) return false;
    if (!isIframeReachable(frame)) {
      if (typeof opts.onUnreachable === "function") opts.onUnreachable(adapter);
      return false;
    }
    return true;
  }
  function keyDown(adapter, combo) {
    const clean = cloneCombo(combo);
    if (!clean) return;
    if (isWebAdapter(adapter) && native()) {
      let changed = false;
      clean.keys.forEach((code) => { if (nativeDown(adapter, clean, code)) changed = true; });
      return changed;
    }
    if (!reachable(adapter)) return;
    const target = targetFor(adapter);
    if (!target) return;
    let changed = false;
    clean.keys.forEach((code) => {
      const key = adapter.id + ":" + code;
      if (held.has(key)) return;
      if (!dispatchKeyEvent(target, "keydown", code)) return;
      held.add(key);
      changed = true;
    });
    return changed;
  }
  function keyUp(adapter, combo) {
    const clean = cloneCombo(combo);
    if (!clean) return;
    if (isWebAdapter(adapter) && native()) {
      let changed = false;
      clean.keys.forEach((code) => { if (nativeUp(adapter, clean, code)) changed = true; });
      return changed;
    }
    const target = targetFor(adapter);
    let changed = false;
    clean.keys.forEach((code) => {
      const key = adapter.id + ":" + code;
      if (!held.delete(key)) return;
      if (target) dispatchKeyEvent(target, "keyup", code);
      changed = true;
    });
    return changed;
  }
  function pulse(adapter, combo) {
    const clean = cloneCombo(combo);
    if (!clean) return;
    if (isWebAdapter(adapter) && native()) {
      clean.keys.forEach((code) => nativeDown(adapter, clean, code));
      const codes = clean.keys.slice();
      window.setTimeout(() => {
        codes.forEach((code) => { if (held.has(adapter.id + ":" + code)) nativeUp(adapter, clean, code); });
      }, PULSE_MS);
      return;
    }
    if (!reachable(adapter)) return;
    const target = targetFor(adapter);
    if (!target) return;
    clean.keys.forEach((code) => dispatchKeyEvent(target, "keydown", code));
    const codes = clean.keys.slice();
    window.setTimeout(() => {
      const later = targetFor(adapter);
      if (!later) return;
      codes.forEach((code) => dispatchKeyEvent(later, "keyup", code));
    }, PULSE_MS);
  }
  function releaseAll(adapter) {
    if (!adapter) return;
    if (isWebAdapter(adapter) && native()) {
      const prefix = adapter.id + ":";
      const codes = Array.from(held).filter((key) => key.indexOf(prefix) === 0).map((key) => key.slice(prefix.length));
      codes.forEach((code) => nativeUp(adapter, { keys: codes }, code));
      return;
    }
    const prefix = adapter.id + ":";
    const codes = Array.from(held).filter((key) => key.indexOf(prefix) === 0).map((key) => key.slice(prefix.length));
    codes.forEach((code) => {
      held.delete(prefix + code);
      const target = targetFor(adapter);
      if (target) dispatchKeyEvent(target, "keyup", code);
    });
  }
  function heldCount() {
    return held.size;
  }
  return { keyDown, keyUp, pulse, releaseAll, heldCount };
}
