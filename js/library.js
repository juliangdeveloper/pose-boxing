import { FEATURES_VERSION } from "../vendor/pose-engine/index.js?v=0.8.1";
import { DEFAULT_MOVEMENTS } from "./defaults.js?v=1.5.0-u";
export const LIBRARY_KEY = "pose-engine.library";
export const POSE_PREFIX = "p-";
export const ID_RADIX = 36;
export const ID_RANDOM_LEN = 5;
export const NAME_MAX = 40;
export function newPoseId() {
  return POSE_PREFIX + Date.now().toString(ID_RADIX) + Math.random().toString(ID_RADIX).slice(2, 2 + ID_RANDOM_LEN);
}
export function cleanName(name) {
  return typeof name === "string" ? name.trim().slice(0, NAME_MAX) : "";
}
export function parseLibrary(raw) {
  if (!raw) return { poses: [], movements: [] };
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return { poses: [], movements: [] };
  }
  if (Array.isArray(data)) return { poses: data.filter((p) => p && p.id && p.seg), movements: [] };
  const poses = (Array.isArray(data.poses) ? data.poses : []).filter((p) => p && p.id && p.seg);
  const movements = (Array.isArray(data.movements) ? data.movements : []).filter((m) => m && m.id && Array.isArray(m.sequence));
  return { poses, movements };
}
export function readLibrary() {
  try {
    return parseLibrary(localStorage.getItem(LIBRARY_KEY));
  } catch (e) {
    return { poses: [], movements: [] };
  }
}
export function writeLibrary(lib) {
  try {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify({ poses: lib.poses || [], movements: lib.movements || [] }));
    return true;
  } catch (e) {
    return false;
  }
}
export function mergeLibrary(defaults, stored) {
  const poses = (defaults || []).slice();
  (stored.poses || []).forEach((pose) => {
    if (!poses.some((p) => p.id === pose.id)) poses.push(pose);
  });
  const movements = (DEFAULT_MOVEMENTS || []).slice();
  (stored.movements || []).forEach((move) => {
    if (!movements.some((m) => m.id === move.id)) movements.push(move);
  });
  return { poses, movements };
}
export function customPosesOf(stored, defaults) {
  const defaultIds = new Set((defaults || []).map((p) => p.id));
  return (stored.poses || []).filter((p) => p && p.id && p.seg && !defaultIds.has(p.id));
}
export function createPoseFromFeatures(features, name) {
  if (!features || !features.seg || typeof features.seg !== "object") return null;
  const label = cleanName(name) || "Pose";
  return {
    id: newPoseId(),
    name: label,
    description: "",
    createdAt: new Date().toISOString(),
    v: FEATURES_VERSION,
    seg: JSON.parse(JSON.stringify(features.seg)),
    vis: JSON.parse(JSON.stringify(features.vis || {})),
    pts: JSON.parse(JSON.stringify(features.pts || [])),
  };
}
export function nextPoseName(poses, prefix) {
  const head = prefix + " ";
  const re = new RegExp("^" + prefix + " (\\d+)$");
  let max = 0;
  (poses || []).forEach((pose) => {
    const hit = re.exec(pose.name || "");
    if (hit) max = Math.max(max, Number(hit[1]));
  });
  return head + (Math.max(max, (poses || []).length) + 1);
}
