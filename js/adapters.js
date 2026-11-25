export const TARGET = Object.freeze({ WINDOW: "window", DOCUMENT: "document", IFRAME: "iframe" });
export const TRIGGER = Object.freeze({ PRESS: "press", HOLD: "hold" });
export const PULSE_MS = 90;
export const ACTIVE_ADAPTER_ID = "boxing-fury";

export const ADAPTERS = Object.freeze([
  Object.freeze({
    id: ACTIVE_ADAPTER_ID,
    name: "Boxing Fury",
    actions: Object.freeze([
      Object.freeze({ id: "punch", name: "Golpe", code: "KeyW", trigger: TRIGGER.PRESS, target: TARGET.DOCUMENT }),
      Object.freeze({ id: "kick", name: "Patada", code: "KeyS", trigger: TRIGGER.PRESS, target: TARGET.DOCUMENT }),
      Object.freeze({ id: "block", name: "Bloqueo", code: "Space", trigger: TRIGGER.HOLD, target: TARGET.DOCUMENT }),
      Object.freeze({ id: "moveLeft", name: "Mover a la izquierda", code: "KeyA", trigger: TRIGGER.HOLD, target: TARGET.DOCUMENT }),
      Object.freeze({ id: "moveRight", name: "Mover a la derecha", code: "KeyD", trigger: TRIGGER.HOLD, target: TARGET.DOCUMENT }),
    ]),
    defaultMapping: Object.freeze({
      punch: Object.freeze(["pose:p-puno-izquierdo", "pose:p-puno-derecho"]),
      kick: Object.freeze([]),
      block: Object.freeze(["pose:p-guardia-izquierda", "pose:p-guardia-derecha", "pose:p-defensa"]),
      moveLeft: Object.freeze(["pose:p-mano-derecha-t", "pose:p-esquiva-izquierda"]),
      moveRight: Object.freeze(["pose:p-mano-izquierda-t", "pose:p-esquiva-derecha"]),
    }),
  }),
]);

export function getAdapter(id) {
  const found = ADAPTERS.find((a) => a.id === id);
  return found || ADAPTERS[0];
}

export function isHold(action) {
  return action && action.trigger === TRIGGER.HOLD;
}

export function resolveEventTarget(targetName, getIframe) {
  if (targetName === TARGET.WINDOW) return window;
  if (targetName === TARGET.IFRAME) {
    const frame = typeof getIframe === "function" ? getIframe() : null;
    return frame && frame.contentWindow ? frame.contentWindow : null;
  }
  return document;
}

export function dispatchKeyEvent(target, type, code) {
  if (!target || typeof target.dispatchEvent !== "function") return false;
  target.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
  return true;
}

export function createKeyDispatcher(options) {
  const opts = Object.assign({ getIframe: null, pulseMs: PULSE_MS }, options || {});
  const held = new Set();
  function keyDown(action) {
    const target = resolveEventTarget(action.target, opts.getIframe);
    const key = action.target + ":" + action.code;
    if (held.has(key)) return;
    if (!dispatchKeyEvent(target, "keydown", action.code)) return;
    held.add(key);
  }
  function keyUp(action) {
    const target = resolveEventTarget(action.target, opts.getIframe);
    const key = action.target + ":" + action.code;
    if (!held.delete(key)) return;
    dispatchKeyEvent(target, "keyup", action.code);
  }
  function pulse(action) {
    const target = resolveEventTarget(action.target, opts.getIframe);
    if (!dispatchKeyEvent(target, "keydown", action.code)) return;
    const code = action.code;
    setTimeout(() => dispatchKeyEvent(resolveEventTarget(action.target, opts.getIframe), "keyup", code), opts.pulseMs);
  }
  function releaseAll(adapter) {
    const list = adapter && adapter.actions ? adapter.actions : [];
    list.forEach((action) => keyUp(action));
  }
  return { keyDown, keyUp, pulse, releaseAll };
}
