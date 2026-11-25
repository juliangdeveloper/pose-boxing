import { TRIGGER, cloneCombo, defaultCombosFor, getAdapter, originOfUrl, hostnameOfUrl, normalizeUrl } from "./adapters.js?v=1.5.0-u";
import { normalizeCombo } from "./keys.js?v=1.5.0-u";
import { isTouchAction, normalizeTouch } from "./touch.js?v=1.5.0-u";
export const MAPPING_KEY_PREFIX = "pose-boxing.mapping.";
export const LEGACY_MAPPING_KEY = "pose-boxing.mapping";
export const PROFILES_KEY = "pose-boxing.profiles";
export const PROFILE_BY_DEST_KEY = "pose-boxing.profile-by-destination";
export const SAVED_URLS_KEY = "pose-boxing.urls";
export const DESTINATION_KEY = "pose-boxing.destination";
export const MIGRATION_KEY = "pose-boxing.migrated-150";
export const LEGACY_BOXING_ID = "boxing-fury";
export const FACTORY_IDS = Object.freeze(["p-flexion-arriba", "p-flexion-abajo", "p-dominada-arriba", "p-dominada-abajo", "p-guardia", "p-jab", "p-cross", "p-esquive", "m-flexion-completa", "m-dominada", "m-jab", "m-cross", "m-esquive"]);
const SEEDED_DEFAULTS = Object.freeze({
  "pose:p-flexion-arriba": Object.freeze({ keys: Object.freeze(["KeyW"]), mode: TRIGGER.PRESS }),
  "movement:m-flexion-completa": Object.freeze({ keys: Object.freeze(["KeyW"]), mode: TRIGGER.PRESS }),
  "pose:p-flexion-abajo": Object.freeze({ keys: Object.freeze(["Space"]), mode: TRIGGER.HOLD }),
  "pose:p-dominada-abajo": Object.freeze({ keys: Object.freeze(["KeyA"]), mode: TRIGGER.HOLD }),
  "pose:p-dominada-arriba": Object.freeze({ keys: Object.freeze(["KeyD"]), mode: TRIGGER.HOLD }),
  "movement:m-dominada": Object.freeze({ keys: Object.freeze(["KeyS"]), mode: TRIGGER.PRESS }),
});
export const TOKEN_POSE = "pose:";
export const TOKEN_MOVEMENT = "movement:";
export const MODE_PRESS = TRIGGER.PRESS;
export const MODE_HOLD = TRIGGER.HOLD;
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
function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}
function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}
function newId(prefix) {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
export function cleanMappingValue(raw, adapter) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const values = Object.keys(raw).map((k) => raw[k]);
  const legacy = values.length > 0 && values.every((v) => Array.isArray(v));
  if (legacy) {
    const actions = adapter && adapter.actions ? adapter.actions : [];
    const byId = {};
    actions.forEach((action) => { byId[action.id] = action; });
    const out = {};
    Object.keys(raw).forEach((actionId) => {
      const action = byId[actionId];
      if (!action) return;
      const tokens = Array.isArray(raw[actionId]) ? raw[actionId] : [];
      tokens.forEach((token) => {
        if (typeof token !== "string" || !parseToken(token)) return;
        const parsed = parseToken(token);
        if (FACTORY_IDS.indexOf(parsed.id) !== -1) return;
        const combo = cloneCombo({ keys: [action.code], mode: action.trigger === TRIGGER.HOLD ? TRIGGER.HOLD : TRIGGER.PRESS });
        if (combo) out[token] = combo;
      });
    });
    return out;
  }
  const out = {};
  Object.keys(raw).forEach((token) => {
    if (!parseToken(token)) return;
    if (FACTORY_IDS.indexOf(parseToken(token).id) !== -1) return;
    const action = cloneAction(raw[token]);
    if (action) out[token] = action;
  });
  return out;
}
export function cloneAction(value) {
  if (isTouchAction(value)) return normalizeTouch(value);
  return cloneCombo(value);
}
export function loadProfiles() {
  const raw = readJSON(PROFILES_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter((p) => p && typeof p.id === "string" && p.mapping && typeof p.mapping === "object").map((p) => ({ id: p.id, name: typeof p.name === "string" && p.name.trim() ? p.name : "Perfil", mapping: p.mapping }));
}
export function saveProfiles(list) {
  return writeJSON(PROFILES_KEY, list);
}
export function loadDestProfiles() {
  const raw = readJSON(PROFILE_BY_DEST_KEY, {});
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
}
export function saveDestProfiles(map) {
  return writeJSON(PROFILE_BY_DEST_KEY, map);
}
export function loadSavedUrls() {
  const raw = readJSON(SAVED_URLS_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter((u) => u && typeof u.id === "string" && normalizeUrl(u.url)).map((u) => ({ id: u.id, name: typeof u.name === "string" ? u.name : "", url: normalizeUrl(u.url) }));
}
export function saveSavedUrls(list) {
  return writeJSON(SAVED_URLS_KEY, list);
}
export function savedUrlById(list, id) {
  return (list || []).find((u) => u.id === id) || null;
}
export function savedUrlByOrigin(list, origin) {
  if (!origin) return null;
  return (list || []).find((u) => originOfUrl(u.url) === origin) || null;
}
export function profileById(list, id) {
  return (list || []).find((p) => p.id === id) || null;
}
export function firstProfile(list) {
  return (list && list[0]) || null;
}
export function activeProfileFor(destId, profiles, destProfiles) {
  const map = destProfiles || loadDestProfiles();
  const id = map[destId];
  return profileById(profiles, id) || firstProfile(profiles) || null;
}
export function setActiveProfileFor(destId, profileId) {
  const map = loadDestProfiles();
  map[destId] = profileId;
  saveDestProfiles(map);
}
export function loadDestination() {
  try {
    return localStorage.getItem(DESTINATION_KEY) || "sheet";
  } catch (e) {
    return "sheet";
  }
}
export function saveDestination(id) {
  try {
    localStorage.setItem(DESTINATION_KEY, id);
  } catch (e) {}
}
function ensureProfileForDestination(destId, profiles, destProfiles, suggestedName, mapping, urls) {
  const existingId = destProfiles[destId];
  if (profileById(profiles, existingId)) return null;
  let created = null;
  if (suggestedName) {
    created = profiles.find((p) => p.name === suggestedName && !Object.values(destProfiles).includes(p.id)) || null;
  }
  if (!created) {
    created = { id: newId("pf-"), name: suggestedName || "Perfil", mapping: mapping || {} };
    profiles.push(created);
  } else if (mapping && Object.keys(mapping).length) {
    created.mapping = mapping;
  }
  destProfiles[destId] = created.id;
  return created;
}
export function migrateLegacy() {
  let profiles = loadProfiles();
  let urls = loadSavedUrls();
  let destProfiles = loadDestProfiles();
  let changed = false;
  const hadMigration = (() => { try { return localStorage.getItem(MIGRATION_KEY) === "1"; } catch (e) { return false; } })();
  try {
    if (localStorage.getItem(DESTINATION_KEY) === LEGACY_BOXING_ID) {
      localStorage.setItem(DESTINATION_KEY, "sheet");
      changed = true;
    }
  } catch (e) {}
  const removedIds = new Set();
  const cleanOne = (raw) => {
    const out = {};
    Object.keys(raw || {}).forEach((token) => {
      if (!parseToken(token)) return;
      if (FACTORY_IDS.indexOf(parseToken(token).id) !== -1) return;
      const action = cloneAction(raw[token]);
      if (action) out[token] = action;
    });
    return out;
  };
  const isSeeded = (raw) => {
    const keys = Object.keys(raw || {});
    const seededKeys = Object.keys(SEEDED_DEFAULTS);
    if (keys.length !== seededKeys.length) return false;
    for (const token of seededKeys) {
      const a = cloneAction(raw[token]);
      const b = cloneAction(SEEDED_DEFAULTS[token]);
      if (!a || !b) return false;
      if (!isTouchAction(a) && !isTouchAction(b)) {
        if (a.mode !== b.mode) return false;
        if (a.keys.join(",") !== b.keys.join(",")) return false;
      } else if (JSON.stringify(a) !== JSON.stringify(b)) return false;
    }
    return true;
  };
  if (!hadMigration) {
    profiles = profiles.filter((p) => {
      if (p && typeof p.name === "string" && p.name.toLowerCase().indexOf("boxing") !== -1 && isSeeded(p.mapping)) {
        removedIds.add(p.id);
        changed = true;
        return false;
      }
      return true;
    });
  }
  profiles = profiles.map((p) => {
    const cleaned = cleanOne(p.mapping);
    let name = p.name;
    if (typeof name === "string" && name.toLowerCase().indexOf("boxing") !== -1) {
      name = "Perfil";
    }
    if (JSON.stringify(cleaned) !== JSON.stringify(p.mapping) || name !== p.name) changed = true;
    return { id: p.id, name, mapping: cleaned };
  });
  for (const id of Array.from(removedIds)) {
    Object.keys(destProfiles).forEach((k) => { if (destProfiles[k] === id) delete destProfiles[k]; });
  }
  if (Object.prototype.hasOwnProperty.call(destProfiles, LEGACY_BOXING_ID)) {
    delete destProfiles[LEGACY_BOXING_ID];
    changed = true;
  }
  Object.keys(destProfiles).forEach((k) => {
    if (!profileById(profiles, destProfiles[k])) delete destProfiles[k];
  });
  if (changed || !hadMigration) {
    saveProfiles(profiles);
    saveSavedUrls(urls);
    saveDestProfiles(destProfiles);
    try { localStorage.setItem(MIGRATION_KEY, "1"); } catch (e) {}
  }
  return { profiles, urls, destProfiles };
}
export function validateMapping(savedMapping, adapter, validTokens) {
  const base = defaultCombosFor(adapter);
  Object.keys(base).forEach((token) => {
    if (!validTokens || !validTokens.has(token)) delete base[token];
  });
  if (!savedMapping || typeof savedMapping !== "object" || Array.isArray(savedMapping)) return base;
  Object.keys(savedMapping).forEach((token) => {
    if (validTokens && !validTokens.has(token)) return;
    if (!parseToken(token)) return;
    if (FACTORY_IDS.indexOf(parseToken(token).id) !== -1) return;
    const action = cloneAction(savedMapping[token]);
    if (action) base[token] = action;
    else delete base[token];
  });
  return base;
}
export function actionFor(mapping, token) {
  if (!mapping) return null;
  return cloneAction(mapping[token]);
}
export function setAction(mapping, token, action) {
  const clean = cloneAction(action);
  if (!clean) return mapping;
  mapping[token] = clean;
  return mapping;
}
export function removeAction(mapping, token) {
  if (mapping && token) delete mapping[token];
  return mapping;
}
export function comboFor(mapping, token) {
  if (!mapping) return null;
  return cloneCombo(mapping[token]);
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
