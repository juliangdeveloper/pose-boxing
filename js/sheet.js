import { codeLabel, comboLabel } from "./keys.js?v=1.8.0";
import { isModifierCode } from "./adapters.js?v=1.8.0";
export function createSheet(options) {
  const o = Object.assign({ wrap: null, textEl: null, heldEl: null, clearBtn: null, isActive: null }, options || {});
  const marks = new Map();
  const touchMarks = new Map();
  function active() {
    return o.isActive ? o.isActive() : (o.wrap ? !o.wrap.hidden : false);
  }
  function labelFor(e) {
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) {
      const codes = [];
      if (e.ctrlKey) codes.push("ControlLeft");
      if (e.altKey) codes.push("AltLeft");
      if (e.metaKey) codes.push("MetaLeft");
      if (e.shiftKey) codes.push("ShiftLeft");
      codes.push(e.code);
      return comboLabel(codes);
    }
    return codeLabel(e.code);
  }
  function heldChip(code, on) {
    if (!o.heldEl) return;
    let chip = o.heldEl.querySelector('[data-code="' + code + '"]');
    if (on) {
      if (!chip) {
        chip = document.createElement("span");
        chip.className = "sheet-chip held";
        chip.dataset.code = code;
        chip.textContent = codeLabel(code);
        o.heldEl.appendChild(chip);
      } else {
        chip.classList.add("held");
      }
    } else if (chip) {
      chip.remove();
    }
  }
  function addMark(e, label) {
    const span = document.createElement("span");
    span.className = "sheet-mark held";
    span.dataset.code = e.code;
    span.textContent = label;
    o.textEl.appendChild(span);
    const list = marks.get(e.code) || [];
    list.push(span);
    marks.set(e.code, list);
    scrollText();
    return span;
  }
  function scrollText() {
    if (o.textEl) o.textEl.scrollTop = o.textEl.scrollHeight;
  }
  function onDown(e) {
    if (e.isTrusted) return;
    if (!active()) return;
    if (!o.textEl) return;
    heldChip(e.code, true);
    if (isModifierCode(e.code)) return;
    const shortcut = !!(e.ctrlKey || e.altKey || e.metaKey);
    if (shortcut) {
      addMark(e, labelFor(e));
      return;
    }
    const key = typeof e.key === "string" ? e.key : "";
    if (key === "Enter") {
      addMark(e, labelFor(e));
      o.textEl.appendChild(document.createTextNode("\n"));
      scrollText();
      return;
    }
    if (key.length === 1) {
      o.textEl.appendChild(document.createTextNode(key));
      scrollText();
      return;
    }
    addMark(e, labelFor(e));
  }
  function onUp(e) {
    if (e.isTrusted) return;
    if (!active()) return;
    heldChip(e.code, false);
    const list = marks.get(e.code);
    if (!list || !list.length) return;
    const span = list.shift();
    if (list.length) marks.set(e.code, list);
    else marks.delete(e.code);
    if (span) {
      span.classList.remove("held");
      span.classList.add("past");
    }
  }
  function setTouchMarkers(list) {
    lastTouchList = Array.isArray(list) ? list.slice() : [];
    const seen = new Set();
    (Array.isArray(list) ? list : []).forEach((entry) => {
      if (!entry || typeof entry.token !== "string") return;
      seen.add(entry.token);
      let mark = touchMarks.get(entry.token);
      if (!mark) {
        mark = document.createElement("span");
        mark.className = "sheet-touch";
        mark.dataset.token = entry.token;
        mark.textContent = "Toque";
        o.textEl.appendChild(mark);
        touchMarks.set(entry.token, mark);
      }
      if (typeof entry.label === "string" && entry.label) mark.textContent = entry.label;
      mark.style.left = (entry.x * 100) + "%";
      mark.style.top = (entry.y * 100) + "%";
    });
    Array.from(touchMarks.keys()).forEach((token) => {
      if (seen.has(token)) return;
      const mark = touchMarks.get(token);
      if (mark) mark.remove();
      touchMarks.delete(token);
    });
  }
  function setTouchHeld(token, on) {
    const mark = touchMarks.get(token);
    if (mark) mark.classList.toggle("held", !!on);
  }
  function clear() {
    if (o.textEl) o.textEl.textContent = "";
    Array.from(touchMarks.values()).forEach((mark) => mark.remove());
    touchMarks.clear();
    if (o.heldEl) o.heldEl.textContent = "";
    marks.clear();
    reAddTouchMarkers();
  }
  let lastTouchList = [];
  function reAddTouchMarkers() {
    if (lastTouchList.length) setTouchMarkers(lastTouchList);
  }
  document.addEventListener("keydown", onDown);
  document.addEventListener("keyup", onUp);
  if (o.clearBtn) o.clearBtn.addEventListener("click", clear);
  return { clear, setTouchMarkers, setTouchHeld };
}
