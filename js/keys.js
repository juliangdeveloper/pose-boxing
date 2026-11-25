export const MAX_COMBO_SIZE = 4;
export const KEY_LABEL = Object.freeze({
  KeyW: "W",
  KeyA: "A",
  KeyS: "S",
  KeyD: "D",
  KeyQ: "Q",
  KeyE: "E",
  KeyF: "F",
  KeyR: "R",
  KeyJ: "J",
  KeyK: "K",
  KeyL: "L",
  KeyX: "X",
  KeyZ: "Z",
  KeyC: "C",
  KeyV: "V",
  KeyB: "B",
  KeyM: "M",
  KeyH: "H",
  KeyG: "G",
  KeyN: "N",
  KeyP: "P",
  KeyI: "I",
  KeyT: "T",
  KeyU: "U",
  KeyY: "Y",
  Digit1: "1",
  Digit2: "2",
  Digit3: "3",
  Digit4: "4",
  Space: "Espacio",
  Enter: "Enter",
  ArrowLeft: "←",
  ArrowRight: "→",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ShiftLeft: "Mayús",
  ShiftRight: "Mayús der",
  ControlLeft: "Ctrl",
  ControlRight: "Ctrl der",
  AltLeft: "Alt",
  AltRight: "Alt der",
  MetaLeft: "Meta",
  MetaRight: "Meta der",
  Tab: "Tab",
  CapsLock: "BloqMayús",
  Backspace: "Retroceso",
  Delete: "Supr",
  Escape: "Esc",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Minus: "-",
  Equal: "=",
});
export const KEY_CODE_PATTERN = /^(Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down)|Shift(Left|Right)|Control(Left|Right)|Alt(Left|Right)|Meta(Left|Right)|Space|Enter|Tab|CapsLock|Backspace|Delete|Escape|Comma|Period|Slash|Minus|Equal|Bracket(Left|Right)|Quote|Backquote|Semicolon|F[0-9]{1,2})$/;
export const KEY_PRESETS = Object.freeze([
  Object.freeze({ code: "KeyW", label: "W" }),
  Object.freeze({ code: "KeyA", label: "A" }),
  Object.freeze({ code: "KeyS", label: "S" }),
  Object.freeze({ code: "KeyD", label: "D" }),
  Object.freeze({ code: "KeyQ", label: "Q" }),
  Object.freeze({ code: "KeyE", label: "E" }),
  Object.freeze({ code: "KeyF", label: "F" }),
  Object.freeze({ code: "KeyJ", label: "J" }),
  Object.freeze({ code: "KeyK", label: "K" }),
  Object.freeze({ code: "KeyL", label: "L" }),
  Object.freeze({ code: "KeyX", label: "X" }),
  Object.freeze({ code: "KeyZ", label: "Z" }),
  Object.freeze({ code: "KeyC", label: "C" }),
  Object.freeze({ code: "KeyB", label: "B" }),
  Object.freeze({ code: "KeyG", label: "G" }),
  Object.freeze({ code: "KeyH", label: "H" }),
  Object.freeze({ code: "KeyI", label: "I" }),
  Object.freeze({ code: "KeyM", label: "M" }),
  Object.freeze({ code: "KeyN", label: "N" }),
  Object.freeze({ code: "KeyP", label: "P" }),
  Object.freeze({ code: "KeyT", label: "T" }),
  Object.freeze({ code: "KeyU", label: "U" }),
  Object.freeze({ code: "KeyY", label: "Y" }),
  Object.freeze({ code: "KeyR", label: "R" }),
  Object.freeze({ code: "KeyV", label: "V" }),
  Object.freeze({ code: "Digit1", label: "1" }),
  Object.freeze({ code: "Digit2", label: "2" }),
  Object.freeze({ code: "Digit3", label: "3" }),
  Object.freeze({ code: "Space", label: "Espacio" }),
  Object.freeze({ code: "Enter", label: "Enter" }),
  Object.freeze({ code: "ArrowLeft", label: "←" }),
  Object.freeze({ code: "ArrowRight", label: "→" }),
  Object.freeze({ code: "ArrowUp", label: "↑" }),
  Object.freeze({ code: "ArrowDown", label: "↓" }),
  Object.freeze({ code: "ShiftLeft", label: "Mayús" }),
  Object.freeze({ code: "ControlLeft", label: "Ctrl" }),
  Object.freeze({ code: "AltLeft", label: "Alt" }),
  Object.freeze({ code: "MetaLeft", label: "Meta" }),
  Object.freeze({ code: "Tab", label: "Tab" }),
  Object.freeze({ code: "Escape", label: "Esc" }),
  Object.freeze({ code: "Backspace", label: "Retroceso" }),
  Object.freeze({ code: "Delete", label: "Supr" }),
  Object.freeze({ code: "Comma", label: "," }),
  Object.freeze({ code: "Period", label: "." }),
  Object.freeze({ code: "Minus", label: "-" }),
  Object.freeze({ code: "Equal", label: "=" }),
]);
export const COMBO_SEPARATOR = "+";
export function isValidCode(code) {
  return typeof code === "string" && KEY_CODE_PATTERN.test(code);
}
export function codeLabel(code) {
  return KEY_LABEL[code] || code;
}
export function normalizeCombo(keys) {
  const seen = new Set();
  const out = [];
  (Array.isArray(keys) ? keys : []).forEach((code) => {
    if (!isValidCode(code)) return;
    if (seen.has(code)) return;
    if (out.length >= MAX_COMBO_SIZE) return;
    seen.add(code);
    out.push(code);
  });
  return out;
}
export function comboLabel(keys) {
  const list = normalizeCombo(keys);
  return list.map(codeLabel).join(COMBO_SEPARATOR);
}
export function keyForCode(code) {
  if (code === "Space") return " ";
  if (code === "Enter") return "Enter";
  if (code === "ArrowLeft") return "ArrowLeft";
  if (code === "ArrowRight") return "ArrowRight";
  if (code === "ArrowUp") return "ArrowUp";
  if (code === "ArrowDown") return "ArrowDown";
  if (code === "ShiftLeft" || code === "ShiftRight") return "Shift";
  if (code === "ControlLeft" || code === "ControlRight") return "Control";
  if (code === "AltLeft" || code === "AltRight") return "Alt";
  if (code === "MetaLeft" || code === "MetaRight") return "Meta";
  if (code === "Tab") return "Tab";
  if (code === "Escape") return "Escape";
  if (code === "Backspace") return "Backspace";
  if (code === "Delete") return "Delete";
  if (code === "CapsLock") return "CapsLock";
  if (code === "Comma") return ",";
  if (code === "Period") return ".";
  if (code === "Slash") return "/";
  if (code === "Minus") return "-";
  if (code === "Equal") return "=";
  if (code.indexOf("Key") === 0) return code.slice(3).toLowerCase();
  if (code.indexOf("Digit") === 0) return code.slice(5);
  return code;
}
export function createComboCapture(options) {
  const opts = Object.assign({ onChange: null, onDone: null, onCancel: null }, options || {});
  const pressed = new Set();
  let captured = [];
  let active = false;
  function emit() {
    if (typeof opts.onChange === "function") opts.onChange(Array.from(captured));
  }
  function onDown(e) {
    if (!active) return;
    if (e.code === "Escape" && !pressed.size && captured.length === 0) {
      stop();
      if (typeof opts.onCancel === "function") opts.onCancel();
      return;
    }
    if (e.repeat) return;
    if (!isValidCode(e.code)) return;
    e.preventDefault();
    e.stopPropagation();
    pressed.add(e.code);
    captured = normalizeCombo(Array.from(pressed));
    emit();
  }
  function onUp(e) {
    if (!active) return;
    if (!pressed.has(e.code)) return;
    e.preventDefault();
    e.stopPropagation();
    pressed.delete(e.code);
    if (pressed.size === 0) {
      const done = captured.slice();
      stop();
      if (typeof opts.onDone === "function") opts.onDone(done);
    }
  }
  function start() {
    pressed.clear();
    captured = [];
    active = true;
    window.addEventListener("keydown", onDown, true);
    window.addEventListener("keyup", onUp, true);
    emit();
  }
  function stop() {
    active = false;
    pressed.clear();
    window.removeEventListener("keydown", onDown, true);
    window.removeEventListener("keyup", onUp, true);
  }
  function isActive() {
    return active;
  }
  return { start, stop, isActive };
}
