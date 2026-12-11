import { keyForCode, normalizeCombo } from "./keys.js?v=1.8.0";
import { dispatchTouchAt, normalizeAnalog, normalizeTouch } from "./touch.js?v=1.8.0";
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
export function isModifierCode(code) {
  return typeof code === "string" && /^(Shift|Control|Alt|Meta)/.test(code);
}
export const MODIFIER_ORDER = Object.freeze(["ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight", "ShiftLeft", "ShiftRight"]);
export function splitCombo(keys) {
  const list = normalizeCombo(keys);
  const present = new Set(list);
  const modifiers = MODIFIER_ORDER.filter((c) => present.has(c));
  const principals = list.filter((c) => !isModifierCode(c));
  return { modifiers, principals };
}
export function modifiersOf(keys) {
  const list = Array.isArray(keys) ? keys : [];
  const has = (re) => list.some((c) => re.test(c));
  return { shiftKey: has(/^Shift/), ctrlKey: has(/^Control/), altKey: has(/^Alt/), metaKey: has(/^Meta/) };
}
export function effectiveKey(code, mods) {
  const shift = !!(mods && mods.shiftKey);
  if (typeof code === "string" && /^Key[A-Z]$/.test(code)) return shift ? code.slice(3) : code.slice(3).toLowerCase();
  return keyForCode(code);
}
export const PULSE_MS = 90;
export const SHEET_ADAPTER_ID = "sheet";
export const WEB_ADAPTER_PREFIX = "web:";
export const URL_DEST_PREFIX = "url:";
export const WEB_URL_KEY = "pose-boxing.web-url";
export const ADAPTERS = Object.freeze([
  Object.freeze({
    id: SHEET_ADAPTER_ID,
    kind: "sheet",
    name: "Hoja de texto",
    target: TARGET.DOCUMENT,
    actions: Object.freeze([]),
    defaultCombos: Object.freeze({}),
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
export function hostnameOfUrl(url) {
  if (typeof url !== "string") return "";
  try {
    return new URL(url.trim()).hostname;
  } catch (e) {
    return "";
  }
}
export function adapterIdForUrl(url) {
  const origin = originOfUrl(url);
  return origin ? WEB_ADAPTER_PREFIX + origin : null;
}
export function makeWebAdapter(url, idOverride) {
  const origin = originOfUrl(url);
  const id = idOverride || (origin ? WEB_ADAPTER_PREFIX + origin : WEB_ADAPTER_PREFIX + "sin-origen");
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
export function isSheetAdapter(adapter) {
  return !!adapter && adapter.kind === "sheet";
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
export function dispatchKeyEvent(target, type, code, mods) {
  if (!target || typeof target.dispatchEvent !== "function") return false;
  const m = mods || { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };
  target.dispatchEvent(new KeyboardEvent(type, { code, key: effectiveKey(code, m), bubbles: true, cancelable: true, shiftKey: !!m.shiftKey, ctrlKey: !!m.ctrlKey, altKey: !!m.altKey, metaKey: !!m.metaKey }));
  return true;
}
export function dispatchWebKey(frameEl, type, code, mods) {
  if (!frameEl) return false;
  let doc = null;
  let win = null;
  try {
    doc = frameEl.contentDocument;
    win = frameEl.contentWindow;
  } catch (e) {
    return false;
  }
  if (!doc || !win) return false;
  const target = doc.activeElement || doc.body || doc;
  const m = mods || { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };
  const ok = dispatchKeyEvent(target, type, code, m);
  try {
    const children = doc.querySelectorAll ? doc.querySelectorAll("iframe") : [];
    for (let i = 0; i < children.length; i++) dispatchWebKey(children[i], type, code, m);
  } catch (e) {}
  return ok;
}
export function dispatchWebTouch(frameEl, pt, phase, tap) {
  if (!frameEl || !frameEl.contentWindow) return false;
  const cx = pt.x * (frameEl.clientWidth || 0);
  const cy = pt.y * (frameEl.clientHeight || 0);
  return dispatchWebTouchAt(frameEl, cx, cy, phase, tap);
}
export function dispatchWebTouchAt(frameEl, cx, cy, phase, tap) {
  if (!frameEl) return false;
  let doc = null;
  let win = null;
  try {
    doc = frameEl.contentDocument;
    win = frameEl.contentWindow;
  } catch (e) {
    return false;
  }
  if (!doc || !win) return false;
  const ok = dispatchTouchAt(win, cx, cy, phase, tap);
  try {
    const children = doc.querySelectorAll ? doc.querySelectorAll("iframe") : [];
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      let childCx = cx;
      let childCy = cy;
      try {
        const rect = typeof child.getBoundingClientRect === "function" ? child.getBoundingClientRect() : null;
        if (rect) {
          childCx = cx - rect.left;
          childCy = cy - rect.top;
        }
      } catch (e) {
        childCx = cx;
        childCy = cy;
      }
      dispatchWebTouchAt(child, childCx, childCy, phase, tap);
    }
  } catch (e) {}
  return ok;
}
export function createComboDispatcher(options) {
  const opts = Object.assign({ getFrame: null, onUnreachable: null, getAreaEl: null }, options || {});
  const held = new Set();
  const heldTouch = new Set();
  const heldAnalog = new Map();
  function native() {
    return isNativeBridge();
  }
  function heldCodes(adapter) {
    const prefix = adapter.id + ":";
    return Array.from(held).filter((key) => key.indexOf(prefix) === 0).map((key) => key.slice(prefix.length));
  }
  function nativeDown(adapter, clean, code, modsForEvent) {
    const key = adapter.id + ":" + code;
    if (held.has(key)) return false;
    held.add(key);
    const mods = modsForEvent || modifiersOf(heldCodes(adapter));
    return nativePost(undefined, { type: "key", phase: "down", key: effectiveKey(code, mods), code, keyCode: keyCodeForCode(code), shiftKey: !!mods.shiftKey, ctrlKey: !!mods.ctrlKey, altKey: !!mods.altKey, metaKey: !!mods.metaKey });
  }
  function nativeUp(adapter, clean, code, modsForEvent) {
    const key = adapter.id + ":" + code;
    if (!held.delete(key)) return false;
    const mods = modsForEvent || modifiersOf(heldCodes(adapter).concat([code]));
    return nativePost(undefined, { type: "key", phase: "up", key: effectiveKey(code, mods), code, keyCode: keyCodeForCode(code), shiftKey: !!mods.shiftKey, ctrlKey: !!mods.ctrlKey, altKey: !!mods.altKey, metaKey: !!mods.metaKey });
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
  function orderedDown(adapter, clean) {
    const parts = splitCombo(clean.keys);
    const down = [];
    parts.modifiers.forEach((code) => down.push(code));
    parts.principals.forEach((code) => down.push(code));
    const out = [];
    if (isWebAdapter(adapter) && native()) {
      const sent = [];
      down.forEach((code) => {
        let mods;
        if (isModifierCode(code)) {
          sent.push(code);
          mods = modifiersOf(sent.concat(heldCodes(adapter)));
        } else {
          mods = modifiersOf(clean.keys.concat(heldCodes(adapter)));
        }
        if (nativeDown(adapter, clean, code, mods)) out.push(code);
      });
      return out;
    }
    const target = targetFor(adapter);
    if (!target) return out;
    const frameEl = typeof opts.getFrame === "function" ? opts.getFrame() : null;
    const useWeb = isWebAdapter(adapter) && frameEl;
    const sent = [];
    down.forEach((code) => {
      const key = adapter.id + ":" + code;
      if (held.has(key)) return;
      let mods;
      if (isModifierCode(code)) {
        sent.push(code);
        mods = modifiersOf(sent.concat(heldCodes(adapter)));
      } else {
        mods = modifiersOf(clean.keys.concat(heldCodes(adapter)));
      }
      const sentOk = useWeb ? dispatchWebKey(frameEl, "keydown", code, mods) : dispatchKeyEvent(target, "keydown", code, mods);
      if (!sentOk) return;
      held.add(key);
      out.push(code);
    });
    return out;
  }
  function orderedUp(adapter, clean) {
    const parts = splitCombo(clean.keys);
    const up = [];
    parts.principals.forEach((code) => up.push(code));
    parts.modifiers.slice().reverse().forEach((code) => up.push(code));
    const out = [];
    if (isWebAdapter(adapter) && native()) {
      up.forEach((code) => {
        let mods;
        if (isModifierCode(code)) {
          const remaining = heldCodes(adapter).filter((c) => c !== code);
          mods = modifiersOf(remaining.concat(clean.keys.filter((c) => isModifierCode(c) && c !== code)));
        } else {
          mods = modifiersOf(clean.keys.concat(heldCodes(adapter)));
        }
        if (nativeUp(adapter, clean, code, mods)) out.push(code);
      });
      return out;
    }
    const target = targetFor(adapter);
    const frameElUp = typeof opts.getFrame === "function" ? opts.getFrame() : null;
    const useWebUp = isWebAdapter(adapter) && frameElUp;
    up.forEach((code) => {
      const key = adapter.id + ":" + code;
      if (!held.delete(key)) return;
      let mods;
      if (isModifierCode(code)) {
        const remaining = heldCodes(adapter);
        mods = modifiersOf(remaining.concat(clean.keys.filter((c) => isModifierCode(c) && c !== code)));
      } else {
        mods = modifiersOf(clean.keys.concat(heldCodes(adapter)));
      }
      if (useWebUp) dispatchWebKey(frameElUp, "keyup", code, mods);
      else if (target) dispatchKeyEvent(target, "keyup", code, mods);
      out.push(code);
    });
    return out;
  }
  function keyDown(adapter, combo) {
    const clean = cloneCombo(combo);
    if (!clean) return false;
    if (isWebAdapter(adapter) && native()) return orderedDown(adapter, clean).length > 0;
    if (!reachable(adapter)) return false;
    if (!targetFor(adapter)) return false;
    return orderedDown(adapter, clean).length > 0;
  }
  function keyUp(adapter, combo) {
    const clean = cloneCombo(combo);
    if (!clean) return false;
    return orderedUp(adapter, clean).length > 0;
  }
  function pulse(adapter, combo) {
    const clean = cloneCombo(combo);
    if (!clean) return;
    if (isWebAdapter(adapter) && native()) {
      orderedDown(adapter, clean);
      const upClean = cloneCombo(clean);
      window.setTimeout(() => {
        if (heldCodes(adapter).some((c) => upClean.keys.indexOf(c) >= 0)) orderedUp(adapter, upClean);
      }, PULSE_MS);
      return;
    }
    if (!reachable(adapter)) return;
    const target = targetFor(adapter);
    if (!target) return;
    orderedDown(adapter, clean);
    const upClean = cloneCombo(clean);
    window.setTimeout(() => {
      const later = targetFor(adapter);
      if (!later) return;
      const parts = splitCombo(upClean.keys);
      const up = [];
      parts.principals.forEach((code) => up.push(code));
      parts.modifiers.slice().reverse().forEach((code) => up.push(code));
      up.forEach((code) => {
        const key = adapter.id + ":" + code;
        if (!held.has(key)) return;
        held.delete(key);
        let mods;
        if (isModifierCode(code)) {
          const remaining = heldCodes(adapter);
          mods = modifiersOf(remaining.concat(upClean.keys.filter((c) => isModifierCode(c) && c !== code)));
        } else {
          mods = modifiersOf(upClean.keys.concat(heldCodes(adapter)));
        }
        if (isWebAdapter(adapter)) { const fel = typeof opts.getFrame === "function" ? opts.getFrame() : null; if (fel) dispatchWebKey(fel, "keyup", code, mods); else dispatchKeyEvent(later, "keyup", code, mods); } else dispatchKeyEvent(later, "keyup", code, mods);
      });
    }, PULSE_MS);
  }
  function releaseAll(adapter) {
    if (adapter) {
      const prefix = adapter.id + ":";
      const aHeld = Array.from(heldAnalog.keys()).filter((key) => key.indexOf(prefix) === 0);
      aHeld.forEach((key) => {
        const parsed = heldAnalog.get(key);
        heldAnalog.delete(key);
        try {
          if (!parsed) return;
          if (isWebAdapter(adapter) && native()) {
            nativePost(undefined, { type: "touch", phase: "up", tap: false, x: parsed.x, y: parsed.y });
          } else if (!isWebAdapter(adapter)) {
            const area = typeof opts.getAreaEl === "function" ? opts.getAreaEl() : null;
            if (area && typeof area.getBoundingClientRect === "function") {
              const r = area.getBoundingClientRect();
              dispatchTouchAt(window, r.left + parsed.x * r.width, r.top + parsed.y * r.height, "up", false);
            }
          } else if (reachable(adapter)) {
            const frame = typeof opts.getFrame === "function" ? opts.getFrame() : null;
            if (frame) dispatchWebTouch(frame, parsed, "up", false);
          }
        } catch (e) {}
      });
    }
    if (adapter) {
      const tPrefix = adapter.id + ":";
      const tHeld = Array.from(heldTouch).filter((key) => key.indexOf(tPrefix) === 0);
      tHeld.forEach((key) => {
        heldTouch.delete(key);
        const pt = key.slice(tPrefix.length);
        try {
          const parsed = JSON.parse(pt);
          if (!parsed) return;
          if (isWebAdapter(adapter) && native()) {
            nativePost(undefined, { type: "touch", phase: "up", tap: false, x: parsed.x, y: parsed.y });
          } else if (!isWebAdapter(adapter)) {
            const area = typeof opts.getAreaEl === "function" ? opts.getAreaEl() : null;
            if (area && typeof area.getBoundingClientRect === "function") {
              const r = area.getBoundingClientRect();
              dispatchTouchAt(window, r.left + parsed.x * r.width, r.top + parsed.y * r.height, "up", false);
            }
          } else if (reachable(adapter)) {
            const frame = typeof opts.getFrame === "function" ? opts.getFrame() : null;
            if (frame) dispatchWebTouch(frame, parsed, "up", false);
          }
        } catch (e) {}
      });
    }
    if (!adapter) return;
    const prefix = adapter.id + ":";
    const codes = Array.from(held).filter((key) => key.indexOf(prefix) === 0).map((key) => key.slice(prefix.length));
    if (!codes.length) return;
    const parts = splitCombo(codes);
    const order = [];
    parts.principals.forEach((code) => order.push(code));
    parts.modifiers.slice().reverse().forEach((code) => order.push(code));
    const clean = { keys: codes };
    if (isWebAdapter(adapter) && native()) {
      order.forEach((code) => {
        let mods;
        if (isModifierCode(code)) {
          const remaining = heldCodes(adapter).filter((c) => c !== code);
          mods = modifiersOf(remaining);
        } else {
          mods = modifiersOf(codes.concat(heldCodes(adapter)));
        }
        nativeUp(adapter, clean, code, mods);
      });
      return;
    }
    const target = targetFor(adapter);
    order.forEach((code) => {
      held.delete(prefix + code);
      let mods;
      if (isModifierCode(code)) {
        mods = modifiersOf(heldCodes(adapter));
      } else {
        mods = modifiersOf(codes.concat(heldCodes(adapter)));
      }
      if (isWebAdapter(adapter)) { const fel = typeof opts.getFrame === "function" ? opts.getFrame() : null; if (fel) dispatchWebKey(fel, "keyup", code, mods); else if (target) dispatchKeyEvent(target, "keyup", code, mods); } else if (target) dispatchKeyEvent(target, "keyup", code, mods);
    });
  }
  function heldCount() {
    return held.size;
  }
  function touchKey(adapter, pt) {
    return adapter.id + ":" + JSON.stringify({ x: pt.x, y: pt.y });
  }
  function touchDown(adapter, touch) {
    const pt = normalizeTouch(touch);
    if (!pt) return false;
    if (isWebAdapter(adapter) && native()) {
      if (heldTouch.has(touchKey(adapter, pt))) return false;
      heldTouch.add(touchKey(adapter, pt));
      return nativePost(undefined, { type: "touch", phase: "down", tap: false, x: pt.x, y: pt.y });
    }
    if (!reachable(adapter)) return false;
    const key = touchKey(adapter, pt);
    if (heldTouch.has(key)) return false;
    heldTouch.add(key);
    if (isWebAdapter(adapter)) {
      const frame = typeof opts.getFrame === "function" ? opts.getFrame() : null;
      if (!frame) return false;
      return dispatchWebTouch(frame, pt, "down", false);
    }
    const area = typeof opts.getAreaEl === "function" ? opts.getAreaEl() : null;
    if (!area || typeof area.getBoundingClientRect !== "function") return false;
    const r = area.getBoundingClientRect();
    return dispatchTouchAt(window, r.left + pt.x * r.width, r.top + pt.y * r.height, "down", false);
  }
  function touchUp(adapter, touch) {
    const pt = normalizeTouch(touch);
    if (!pt) return false;
    const key = touchKey(adapter, pt);
    if (isWebAdapter(adapter) && native()) {
      if (!heldTouch.delete(key)) return false;
      return nativePost(undefined, { type: "touch", phase: "up", tap: false, x: pt.x, y: pt.y });
    }
    if (!heldTouch.delete(key)) return false;
    if (isWebAdapter(adapter)) {
      const frame = typeof opts.getFrame === "function" ? opts.getFrame() : null;
      if (!frame) return false;
      return dispatchWebTouch(frame, pt, "up", false);
    }
    const area = typeof opts.getAreaEl === "function" ? opts.getAreaEl() : null;
    if (!area || typeof area.getBoundingClientRect !== "function") return false;
    const r = area.getBoundingClientRect();
    return dispatchTouchAt(window, r.left + pt.x * r.width, r.top + pt.y * r.height, "up", false);
  }
  function touchPulse(adapter, touch) {
    const pt = normalizeTouch(touch);
    if (!pt) return false;
    if (isWebAdapter(adapter) && native()) {
      heldTouch.add(touchKey(adapter, pt));
      const sentDown = nativePost(undefined, { type: "touch", phase: "down", tap: true, x: pt.x, y: pt.y });
      const sentUp = nativePost(undefined, { type: "touch", phase: "up", tap: true, x: pt.x, y: pt.y });
      heldTouch.delete(touchKey(adapter, pt));
      return sentDown && sentUp;
    }
    if (!reachable(adapter)) return false;
    if (isWebAdapter(adapter)) {
      const frame = typeof opts.getFrame === "function" ? opts.getFrame() : null;
      if (!frame) return false;
      const downOk = dispatchWebTouch(frame, pt, "down", false);
      const upOk = dispatchWebTouch(frame, pt, "up", true);
      return downOk && upOk;
    }
    const area = typeof opts.getAreaEl === "function" ? opts.getAreaEl() : null;
    if (!area || typeof area.getBoundingClientRect !== "function") return false;
    const r = area.getBoundingClientRect();
    const cx = r.left + pt.x * r.width;
    const cy = r.top + pt.y * r.height;
    const downOk = dispatchTouchAt(window, cx, cy, "down", false);
    const upOk = dispatchTouchAt(window, cx, cy, "up", true);
    return downOk && upOk;
  }
  function analogKey(adapter, key) {
    return adapter.id + ":" + String(key);
  }
  function analogPointOf(adapter, phase, pt) {
    if (isWebAdapter(adapter) && native()) {
      return nativePost(undefined, { type: "touch", phase, tap: false, x: pt.x, y: pt.y });
    }
    if (!reachable(adapter)) return false;
    if (isWebAdapter(adapter)) {
      const frame = typeof opts.getFrame === "function" ? opts.getFrame() : null;
      if (!frame) return false;
      return dispatchWebTouch(frame, pt, phase, false);
    }
    const area = typeof opts.getAreaEl === "function" ? opts.getAreaEl() : null;
    if (!area || typeof area.getBoundingClientRect !== "function") return false;
    const r = area.getBoundingClientRect();
    return dispatchTouchAt(window, r.left + pt.x * r.width, r.top + pt.y * r.height, phase, false);
  }
  function analogStart(adapter, key, pt) {
    if (!adapter || !key || !pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return false;
    const full = analogKey(adapter, key);
    if (heldAnalog.has(full)) return false;
    const point = { x: Math.min(1, Math.max(0, pt.x)), y: Math.min(1, Math.max(0, pt.y)) };
    heldAnalog.set(full, point);
    return analogPointOf(adapter, "down", point);
  }
  function analogMove(adapter, key, pt) {
    if (!adapter || !key || !pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return false;
    const full = analogKey(adapter, key);
    if (!heldAnalog.has(full)) return false;
    const point = { x: Math.min(1, Math.max(0, pt.x)), y: Math.min(1, Math.max(0, pt.y)) };
    heldAnalog.set(full, point);
    return analogPointOf(adapter, "move", point);
  }
  function analogEnd(adapter, key, pt) {
    if (!adapter || !key) return false;
    const full = analogKey(adapter, key);
    if (!heldAnalog.has(full)) return false;
    const last = heldAnalog.get(full) || { x: 0, y: 0 };
    heldAnalog.delete(full);
    const point = pt && Number.isFinite(pt.x) && Number.isFinite(pt.y) ? { x: Math.min(1, Math.max(0, pt.x)), y: Math.min(1, Math.max(0, pt.y)) } : last;
    return analogPointOf(adapter, "up", point);
  }
  function touchHeldCount() {
    return heldTouch.size;
  }
  return { keyDown, keyUp, pulse, releaseAll, heldCount, touchDown, touchUp, touchPulse, touchHeldCount, analogStart, analogMove, analogEnd };
}
