export const MAPPING_KEY_PREFIX = "pose-boxing.mapping.";
export const LEGACY_MAPPING_KEY = "pose-boxing.mapping";
export const TOKEN_POSE = "pose:";
export const TOKEN_MOVEMENT = "movement:";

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

export function defaultMapping(adapter) {
  const out = {};
  adapter.actions.forEach((action) => {
    const list = adapter.defaultMapping && adapter.defaultMapping[action.id];
    out[action.id] = Array.isArray(list) ? list.slice() : [];
  });
  return out;
}

function readKey(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function validate(saved, adapter, validTokens, base) {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return base;
  adapter.actions.forEach((action) => {
    const list = Array.isArray(saved[action.id]) ? saved[action.id] : null;
    if (!list) return;
    base[action.id] = Array.from(new Set(list.filter((t) => validTokens.has(t))));
  });
  return base;
}

export function loadMapping(adapter, items) {
  const validTokens = new Set(items.map((i) => i.token));
  const base = defaultMapping(adapter);
  const key = storageKeyFor(adapter);
  const saved = readKey(key);
  if (saved) return validate(saved, adapter, validTokens, base);
  const legacy = readKey(LEGACY_MAPPING_KEY);
  if (legacy) return validate(legacy, adapter, validTokens, base);
  return base;
}

export function saveMapping(adapter, mapping) {
  localStorage.setItem(storageKeyFor(adapter), JSON.stringify(mapping));
}

export function actionsForToken(adapter, mapping, token) {
  const out = [];
  adapter.actions.forEach((action) => {
    const list = mapping[action.id] || [];
    if (list.indexOf(token) >= 0) out.push(action);
  });
  return out;
}
