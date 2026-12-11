import { TRIGGER } from "./adapters.js?v=1.8.0";
export const TOUCH_POINTER_ID = 1;
export const ANALOG_RADIUS_DEFAULT = 0.1;
export const ANALOG_RADIUS_MIN = 0.03;
export const ANALOG_RADIUS_MAX = 0.25;
export const ANALOG_DEADZONE_DEFAULT = 5;
export const ANALOG_RANGE_DEFAULT = 45;
export const ANALOG_DEADZONE_MAX = 60;
export const ANALOG_RANGE_MAX = 180;
export const ANALOG_JOINTS = Object.freeze([
  Object.freeze({ id: "left_elbow", label: "Codo izquierdo" }),
  Object.freeze({ id: "right_elbow", label: "Codo derecho" }),
  Object.freeze({ id: "left_shoulder", label: "Hombro izquierdo" }),
  Object.freeze({ id: "right_shoulder", label: "Hombro derecho" }),
  Object.freeze({ id: "left_hip", label: "Cadera izquierda" }),
  Object.freeze({ id: "right_hip", label: "Cadera derecha" }),
  Object.freeze({ id: "left_knee", label: "Rodilla izquierda" }),
  Object.freeze({ id: "right_knee", label: "Rodilla derecha" }),
]);
export function analogJointLabel(id) {
  const found = ANALOG_JOINTS.find((j) => j.id === id);
  return found ? found.label : "";
}
function isFiniteNumber(v) {
  return typeof v === "number" && Number.isFinite(v);
}
function clampNumber(v, min, max, fallback) {
  if (!isFiniteNumber(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}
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
export function isAnalogAction(value) {
  return !!value && typeof value === "object" && !Array.isArray(value) && value.analog === true;
}
function normalizeAxis(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  if (!analogJointLabel(value.joint)) return null;
  const deadzone = clampNumber(value.deadzone, 0, ANALOG_DEADZONE_MAX, ANALOG_DEADZONE_DEFAULT);
  const range = clampNumber(value.range, 0, ANALOG_RANGE_MAX, ANALOG_RANGE_DEFAULT);
  if (!(range > deadzone)) return null;
  return {
    joint: value.joint,
    invert: value.invert === true,
    deadzone,
    range,
    neutral: isFiniteNumber(value.neutral) ? value.neutral : null,
  };
}
export function normalizeAnalog(value) {
  if (!isAnalogAction(value)) return null;
  if (typeof value.x !== "number" || typeof value.y !== "number") return null;
  if (!Number.isFinite(value.x) || !Number.isFinite(value.y)) return null;
  if (value.x < 0 || value.x > 1 || value.y < 0 || value.y > 1) return null;
  const axisX = normalizeAxis(value.axisX);
  const axisY = normalizeAxis(value.axisY);
  if (!axisX && !axisY) return null;
  return {
    analog: true,
    x: value.x,
    y: value.y,
    radius: clampNumber(value.radius, ANALOG_RADIUS_MIN, ANALOG_RADIUS_MAX, ANALOG_RADIUS_DEFAULT),
    axisX,
    axisY,
  };
}
export function analogAxisOffset(current, axis) {
  if (!axis || !isFiniteNumber(current) || !isFiniteNumber(axis.neutral)) return 0;
  let diff = current - axis.neutral;
  if (axis.invert) diff = -diff;
  const adiff = Math.abs(diff);
  if (adiff <= axis.deadzone) return 0;
  const span = axis.range - axis.deadzone;
  if (!(span > 0)) return 0;
  const value = Math.min(1, (adiff - axis.deadzone) / span);
  return diff < 0 ? -value : value;
}
export function analogPoint(action, angles, stageW, stageH) {
  const clean = normalizeAnalog(action);
  if (!clean) return null;
  const dx = analogAxisOffset(angles ? angles[clean.axisX ? clean.axisX.joint : ""] : 0, clean.axisX);
  const dy = analogAxisOffset(angles ? angles[clean.axisY ? clean.axisY.joint : ""] : 0, clean.axisY);
  if (dx === 0 && dy === 0) return { x: clean.x, y: clean.y };
  let scale = 1;
  const mag = Math.hypot(dx, dy);
  if (mag > 1) scale = 1 / mag;
  const sx = dx * scale;
  const sy = dy * scale;
  const minDim = Math.min(stageW > 0 ? stageW : 0, stageH > 0 ? stageH : 0) || (stageW > 0 ? stageW : 1);
  const kx = clean.radius * minDim / (stageW > 0 ? stageW : minDim);
  const ky = clean.radius * minDim / (stageH > 0 ? stageH : minDim);
  return { x: clamp01(clean.x + sx * kx), y: clamp01(clean.y + sy * ky) };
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
    const isMove = phase === "move";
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
    if (isMove) {
      el.dispatchEvent(new view.PointerEvent("pointermove", Object.assign({}, base, { pointerId: TOUCH_POINTER_ID, pointerType: "touch", isPrimary: true, clientX: cx, clientY: cy, pageX, pageY, button: 0, buttons: 1, width: 1, height: 1 })));
      if (touch && typeof view.TouchEvent === "function") {
        el.dispatchEvent(new view.TouchEvent("touchmove", Object.assign({}, base, { touches: [touch], targetTouches: [touch], changedTouches: [touch] })));
      }
      el.dispatchEvent(new view.MouseEvent("mousemove", Object.assign({}, base, { clientX: cx, clientY: cy, pageX, pageY, button: 0, buttons: 1, view })));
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
