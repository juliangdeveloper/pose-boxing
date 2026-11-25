import { TRIGGER } from "./adapters.js?v=1.5.0-u";
export const TOUCH_POINTER_ID = 1;
export function isTouchAction(value) {
  return !!value && typeof value === "object" && !Array.isArray(value) && value.touch === true;
}
export function normalizeTouch(value) {
  if (!isTouchAction(value)) return null;
  if (typeof value.x !== "number" || typeof value.y !== "number") return null;
  if (!Number.isFinite(value.x) || !Number.isFinite(value.y)) return null;
  if (value.x < 0 || value.x > 1 || value.y < 0 || value.y > 1) return null;
  return { touch: true, x: value.x, y: value.y, mode: value.mode === TRIGGER.HOLD ? TRIGGER.HOLD : TRIGGER.PRESS };
}
export function clamp01(v) {
  return Math.min(1, Math.max(0, v));
}
export function pointInRect(rect, clientX, clientY) {
  if (!rect || !rect.width || !rect.height) return null;
  const x = (clientX - rect.left) / rect.width;
  const y = (clientY - rect.top) / rect.height;
  if (x < 0 || x > 1 || y < 0 || y > 1) return null;
  return { x, y };
}
function makeTouch(view, target, cx, cy, pageX, pageY) {
  try {
    if (typeof view.Touch === "function") {
      return new view.Touch({ identifier: TOUCH_POINTER_ID, target, clientX: cx, clientY: cy, pageX, pageY, radiusX: 10, radiusY: 10, rotationAngle: 0, force: 0.5 });
    }
  } catch (e) {}
  return null;
}
export function dispatchTouchAt(view, cx, cy, phase, tap) {
  if (!view || !view.document || typeof view.document.elementFromPoint !== "function") return false;
  try {
    const isDown = phase === "down";
    const el = view.document.elementFromPoint(cx, cy) || view.document.body || view.document;
    const pageX = cx + (view.scrollX || 0);
    const pageY = cy + (view.scrollY || 0);
    const touch = makeTouch(view, el, cx, cy, pageX, pageY);
    const base = { bubbles: true, cancelable: true, composed: true };
    if (isDown) {
      el.dispatchEvent(new view.PointerEvent("pointerdown", Object.assign({}, base, { pointerId: TOUCH_POINTER_ID, pointerType: "touch", isPrimary: true, clientX: cx, clientY: cy, pageX, pageY, button: 0, buttons: 1, width: 1, height: 1 })));
      if (touch && typeof view.TouchEvent === "function") {
        el.dispatchEvent(new view.TouchEvent("touchstart", Object.assign({}, base, { touches: [touch], targetTouches: [touch], changedTouches: [touch] })));
      }
      el.dispatchEvent(new view.MouseEvent("mousedown", Object.assign({}, base, { clientX: cx, clientY: cy, pageX, pageY, button: 0, buttons: 1, view })));
      return true;
    }
    el.dispatchEvent(new view.PointerEvent("pointerup", Object.assign({}, base, { pointerId: TOUCH_POINTER_ID, pointerType: "touch", isPrimary: true, clientX: cx, clientY: cy, pageX, pageY, button: 0, buttons: 0, width: 1, height: 1 })));
    if (touch && typeof view.TouchEvent === "function") {
      el.dispatchEvent(new view.TouchEvent("touchend", Object.assign({}, base, { touches: [], targetTouches: [], changedTouches: [touch] })));
    }
    el.dispatchEvent(new view.MouseEvent("mouseup", Object.assign({}, base, { clientX: cx, clientY: cy, pageX, pageY, button: 0, buttons: 0, view })));
    if (tap) {
      el.dispatchEvent(new view.MouseEvent("click", Object.assign({}, base, { clientX: cx, clientY: cy, pageX, pageY, button: 0, buttons: 0, detail: 1, view })));
    }
    return true;
  } catch (e) {
    return false;
  }
}
