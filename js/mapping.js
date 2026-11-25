import { TRIGGER, cloneCombo, defaultCombosFor } from "./adapters.js?v=1.2.0";
import { normalizeCombo } from "./keys.js?v=1.2.0";
export const MAPPING_KEY_PREFIX = "pose-boxing.mapping.";
export const LEGACY_MAPPING_KEY = "pose-boxing.mapping";
export const TOKEN_POSE = "pose:";
export const TOKEN_MOVEMENT = "movement:";
export const MODE_PRESS = TRIGGER.PRESS;
export const MODE_HOLD = TRIGGER.HOLD;
export function storageKeyFor(adapter) {
  return MAPPING_KEY_PREFIX + adapter.id;
}
export function tokenFor(kind, id) {
  return (kind === "movement" ? TOKEN_MOVEMENT : TOKEN_POSE) + id;
}
export function parseToken(token) {
  if (typeof token !== "string") return null;
  if (token.indexOf(TOKEN_POSE) === 0) return { kind: "pose", id: token.slice(TOKEN_POSE.length) };
  if (token.indexOf(TOKEN_MOVEMENT) === 0) return { kind: "movement", id: token.slice(TOKEN_MOVEMENT.length) };
  return null;
}
export function itemsForLibrary(library) {
  const poses = (library.poses || []).map((p) => ({ token: TOKEN_POSE + p.id, name: p.name || p.id }));
  const movements = (library.movements || []).map((m) => ({ token: TOKEN_MOVEMENT + m.id, name: m.name || m.id }));
  return poses.concat(movements);
}
function readKey(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}
function looksLegacy(saved) {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return false;
  const values = Object.keys(saved).map((k) => saved[k]);
  if (!values.length) return false;
  return values.every((v) => Array.isArray(v));
}
function migrateLegacy(adapter, saved) {
  const out = {};
  const actions = adapter && adapter.actions ? adapter.actions : [];
  const byId = {};
  actions.forEach((action) => { byId[action.id] = action; });
  Object.keys(saved).forEach((actionId) => {
    const action = byId[actionId];
    if (!action) return;
    const tokens = Array.isArray(saved[actionId]) ? saved[actionId] : [];
    tokens.forEach((token) => {
      if (typeof token !== "string") return;
      if (!parseToken(token)) return;
      const combo = cloneCombo({ keys: [action.code], mode: action.trigger === TRIGGER.HOLD ? TRIGGER.HOLD : TRIGGER.PRESS });
      if (combo) out[token] = combo;
    });
  });
  return out;
}
function validate(saved, adapter, validTokens) {
  const base = defaultCombosFor(adapter);
  Object.keys(base).forEach((token) => {
    if (!validTokens || !validTokens.has(token)) delete base[token];
  });
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return base;
  if (looksLegacy(saved)) {
    const migrated = migrateLegacy(adapter, saved);
    Object.keys(migrated).forEach((token) => {
      if (validTokens && !validTokens.has(token)) return;
      base[token] = migrated[token];
    });
    Object.keys(saved).forEach((actionId) => {
      if (!migrated[actionId]) return;
    });
    const actionTokens = new Set();
    Object.keys(saved).forEach((actionId) => {
      (saved[actionId] || []).forEach((t) => actionTokens.add(t));
    });
    actionTokens.forEach((token) => {
      if (!migrated[token] && !(token in base)) return;
    });
    return base;
  }
  Object.keys(saved).forEach((token) => {
    if (validTokens && !validTokens.has(token)) return;
    if (!parseToken(token)) return;
    const combo = cloneCombo(saved[token]);
    if (combo) base[token] = combo;
    else delete base[token];
  });
  return base;
}
export function loadMapping(adapter, items) {
  const validTokens = new Set((items || []).map((i) => i.token));
  const key = storageKeyFor(adapter);
  const saved = readKey(key);
  if (saved) return validate(saved, adapter, validTokens);
  const legacy = readKey(LEGACY_MAPPING_KEY);
  if (legacy) return validate(legacy, adapter, validTokens);
  return validate(null, adapter, validTokens);
}
export function saveMapping(adapter, mapping) {
  localStorage.setItem(storageKeyFor(adapter), JSON.stringify(mapping));
}
export function comboFor(mapping, token) {
  if (!mapping) return null;
  const combo = cloneCombo(mapping[token]);
  return combo;
}
export function setCombo(mapping, token, combo) {
  const clean = cloneCombo(combo);
  if (!clean) return mapping;
  mapping[token] = clean;
  return mapping;
}
export function removeCombo(mapping, token) {
  if (mapping && token) delete mapping[token];
  return mapping;
}
export function normalizeStoredCombo(saved) {
  if (!saved || typeof saved !== "object") return null;
  const keys = normalizeCombo(saved.keys);
  if (!keys.length) return null;
  return { keys, mode: saved.mode === MODE_HOLD ? MODE_HOLD : MODE_PRESS };
}
