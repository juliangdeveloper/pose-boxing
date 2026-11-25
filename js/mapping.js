import { TRIGGER, cloneCombo, defaultCombosFor, getAdapter, ACTIVE_ADAPTER_ID, originOfUrl, hostnameOfUrl, normalizeUrl } from "./adapters.js?v=1.4.0";
import { normalizeCombo } from "./keys.js?v=1.4.0";
import { isTouchAction, normalizeTouch } from "./touch.js?v=1.4.0";
export const MAPPING_KEY_PREFIX = "pose-boxing.mapping.";
export const LEGACY_MAPPING_KEY = "pose-boxing.mapping";
export const PROFILES_KEY = "pose-boxing.profiles";
export const PROFILE_BY_DEST_KEY = "pose-boxing.profile-by-destination";
export const SAVED_URLS_KEY = "pose-boxing.urls";
export const DESTINATION_KEY = "pose-boxing.destination";
export const MIGRATION_KEY = "pose-boxing.migrated-140";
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
        const combo = cloneCombo({ keys: [action.code], mode: action.trigger === TRIGGER.HOLD ? TRIGGER.HOLD : TRIGGER.PRESS });
        if (combo) out[token] = combo;
      });
    });
    return out;
  }
  const out = {};
  Object.keys(raw).forEach((token) => {
    if (!parseToken(token)) return;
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
  if (!hadMigration) {
    const oldKeys = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(MAPPING_KEY_PREFIX)) oldKeys.push(key);
      }
    } catch (e) {}
    const boxingKey = MAPPING_KEY_PREFIX + ACTIVE_ADAPTER_ID;
    const boxingRaw = readJSON(boxingKey, null);
    if (boxingRaw) {
      const adapter = getAdapter(ACTIVE_ADAPTER_ID);
      const mapping = cleanMappingValue(boxingRaw, adapter);
      let profile = profiles.find((p) => p.name === "Boxing Fury");
      if (!profile) {
        profile = { id: newId("pf-"), name: "Boxing Fury", mapping };
        profiles.push(profile);
        changed = true;
      }
      if (destProfiles[ACTIVE_ADAPTER_ID] !== profile.id) {
        destProfiles[ACTIVE_ADAPTER_ID] = profile.id;
        changed = true;
      }
    }
    oldKeys.forEach((key) => {
      if (key === boxingKey) return;
      const suffix = key.slice(MAPPING_KEY_PREFIX.length);
      if (suffix.indexOf("web:") !== 0) return;
      const origin = suffix.slice(4);
      const cleanOrigin = originOfUrl(origin) || (origin && origin.indexOf("http") === 0 ? origin : null);
      if (!cleanOrigin) return;
      const raw = readJSON(key, null);
      const adapter = getAdapter(key.slice(MAPPING_KEY_PREFIX.length));
      const mapping = raw ? cleanMappingValue(raw, adapter) : {};
      let urlEntry = savedUrlByOrigin(urls, cleanOrigin);
      if (!urlEntry) {
        const href = normalizeUrl(cleanOrigin + "/") || normalizeUrl(cleanOrigin);
        if (!href) return;
        const name = hostnameOfUrl(href) || cleanOrigin;
        urlEntry = { id: newId("u-"), name, url: href };
        urls.push(urlEntry);
        changed = true;
      }
      const destId = "url:" + urlEntry.id;
      if (destProfiles[destId] && profileById(profiles, destProfiles[destId])) return;
      const suggested = urlEntry.name || hostnameOfUrl(urlEntry.url) || cleanOrigin;
      const created = ensureProfileForDestination(destId, profiles, destProfiles, suggested, mapping, urls);
      if (created) changed = true;
    });
    const legacyRaw = readJSON(LEGACY_MAPPING_KEY, null);
    if (legacyRaw && !profiles.some((p) => p.name === "Boxing Fury")) {
      const adapter = getAdapter(ACTIVE_ADAPTER_ID);
      const mapping = cleanMappingValue(legacyRaw, adapter);
      if (Object.keys(mapping).length) {
        const profile = { id: newId("pf-"), name: "Boxing Fury", mapping };
        profiles.push(profile);
        if (!destProfiles[ACTIVE_ADAPTER_ID]) destProfiles[ACTIVE_ADAPTER_ID] = profile.id;
        changed = true;
      }
    }
    try {
      const webUrl = localStorage.getItem("pose-boxing.web-url");
      if (webUrl && normalizeUrl(webUrl)) {
        const origin = originOfUrl(webUrl);
        if (origin && !savedUrlByOrigin(urls, origin)) {
          urls.push({ id: newId("u-"), name: hostnameOfUrl(webUrl) || origin, url: normalizeUrl(webUrl) });
          changed = true;
        }
      }
    } catch (e) {}
  }
  if (!profiles.length) {
    const adapter = getAdapter(ACTIVE_ADAPTER_ID);
    const mapping = defaultCombosFor(adapter);
    profiles.push({ id: newId("pf-"), name: "Boxing Fury", mapping });
    changed = true;
  }
  if (!destProfiles["sheet"]) {
    const first = firstProfile(profiles);
    if (first) {
      destProfiles["sheet"] = first.id;
      changed = true;
    }
  }
  if (!destProfiles[ACTIVE_ADAPTER_ID]) {
    const boxing = profiles.find((p) => p.name === "Boxing Fury") || firstProfile(profiles);
    if (boxing) {
      destProfiles[ACTIVE_ADAPTER_ID] = boxing.id;
      changed = true;
    }
  }
  urls.forEach((u) => {
    const destId = "url:" + u.id;
    if (!destProfiles[destId]) {
      const first = firstProfile(profiles);
      if (first) {
        destProfiles[destId] = first.id;
        changed = true;
      }
    }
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
