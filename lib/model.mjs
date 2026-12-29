// Projects of the Workshop app: what a project may hold, checking input, the parts tables, and the 3D model made from the simple parts
// a person types in. Pure: no files. Names and texts are { en, nl }; a plain string counts for both.
import { modelError, prepare } from "../../../shared/js/model-3d.mjs";

export const KINDS = ["construction", "print"];
export const STATES = ["idea", "planned", "building", "done", "dropped"];
export const CATEGORIES = ["door-window", "furniture", "storage", "tools", "garden", "electronics", "other"];
export const FILE_KINDS = ["pdf", "print", "cad", "source", "image", "doc", "photo", "render", "script"];
export const LIMITS = { projects: 200, name: 120, text: 4000, warnings: 40, plan: 80, bom: 200, parts3d: 60, files: 1000 };

export const slug = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

/** { en, nl } from a string or an object, cut to `max`; a missing language takes the other. */
export function text(value, max = LIMITS.text) {
  const one = (v) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  if (typeof value === "string") return { en: one(value), nl: one(value) };
  const en = one(value?.en), nl = one(value?.nl);
  return { en: en || nl, nl: nl || en };
}
const list = (v, max, fn) => (Array.isArray(v) ? v.slice(0, max).map(fn).filter(Boolean) : []);
const finite = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Math.max(-100000, Math.min(100000, Number(v))) : fallback);
const triple = (v) => [0, 1, 2].map((i) => finite(v?.[i]));

/** One typed-in 3D part: a box or an upright cylinder, where it is, and how it moves. Null when it has no size. */
export function cleanPart3d(p, i = 0) {
  const size = triple(p?.size);
  const shape = p?.shape === "cylinder" ? "cylinder" : "box";
  if (size[0] <= 0 || size[2] <= 0 || (shape === "box" && size[1] <= 0)) return null;
  const motion = ["slide", "turn"].includes(p.motion) ? p.motion : "none";
  return {
    id: `p${i + 1}`, name: text(p.name, LIMITS.name), color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "#c9a46b", shape, size, at: triple(p.at),
    motion, move: triple(p.move), axis: ["x", "y", "z"].includes(p.axis) ? p.axis : "x", angle: Math.max(-360, Math.min(360, finite(p.angle))), pivot: triple(p.pivot),
  };
}

/** The fields a person can change. Returns { value } or { error }. `before` supplies what was not sent. */
export function cleanProject(input, before = {}) {
  const has = (k) => !!input && Object.hasOwn(input, k);
  const take = (k, fn, fallback) => (has(k) ? fn(input[k]) : (before[k] ?? fallback));
  const name = take("name", (v) => text(v, LIMITS.name), { en: "", nl: "" });
  if (!name.en) return { error: "Give the project a name" };
  const kind = take("kind", String, "construction"), state = take("state", String, "idea"), category = take("category", String, "other");
  if (!KINDS.includes(kind) || !STATES.includes(state) || !CATEGORIES.includes(category)) return { error: "Unknown kind, state or category" };
  return {
    value: {
      name, kind, state, category,
      summary: take("summary", text, text("")),
      statusNote: take("statusNote", text, text("")),
      warnings: take("warnings", (v) => list(v, LIMITS.warnings, (w) => { const t = text(w); return t.en ? t : null; }), []),
      plan: take("plan", (v) => list(v, LIMITS.plan, (s) => { const t = text(s?.text ?? s); return t.en ? { text: t, done: s?.done === true } : null; }), []),
      bom: take("bom", (v) => list(v, LIMITS.bom, (b) => { const n = text(b?.name, LIMITS.name); return n.en ? { name: n, qty: Math.max(0, finite(b.qty, 1)), unit: String(b.unit ?? "").slice(0, 20), note: text(b.note ?? "", 300), have: b.have === true } : null; }), []),
      parts3d: take("parts3d", (v) => list(v, LIMITS.parts3d, cleanPart3d).map((p, i) => ({ ...p, id: `p${i + 1}` })), []),
    },
  };
}

/** The 3D model of typed-in parts: the moving ones move one after another and then all go back. */
export function modelFromParts(parts3d = []) {
  if (!parts3d.length) return null;
  const parts = parts3d.map((p) => {
    const [w, d, h] = p.size, [x, y, z] = p.at;
    const base = { id: p.id, name: p.name.en ? p.name : p.id, color: p.color, made: "saw" };
    return p.shape === "cylinder" ? { ...base, cyl: { axis: "z", c: [x + w / 2, y + w / 2], r: w / 2, from: z, to: z + h } } : { ...base, box: [x, y, z, x + w, y + d, z + h] };
  });
  const moving = parts3d.filter((p) => p.motion !== "none");
  const duration = moving.length * 2 + 3;
  const tracks = moving.map((p, i) => {
    const there = p.motion === "turn" ? p.angle : p.move, home = p.motion === "turn" ? 0 : [0, 0, 0];
    const keys = [[i * 2, home], [i * 2 + 1.5, there], [duration - 2, there], [duration - 0.5, home]];
    return p.motion === "turn" ? { parts: [p.id], type: "turn", axis: p.axis, pivot: p.pivot, keys } : { parts: [p.id], type: "slide", keys };
  });
  const scenes = moving.length ? [{ title: { en: "How it works", nl: "Zo werkt het" }, duration, tracks, captions: moving.map((p, i) => [i * 2, p.name]) }] : [];
  const model = { parts, steps: [], scenes };
  return modelError(model) ? null : model;
}

const round = (n) => Math.round(n * 10) / 10;
/** Parts grouped by name and size: count, length x width x thickness (longest first) and how they are made. */
export function partsTable(model) {
  if (!model) return [];
  const rows = new Map();
  for (const p of prepare(model).parts) {
    if (p.part.listed === false) continue;
    // `cut` is the size to saw when the box around the part says otherwise (a slanted brace)
    const cut = p.part.cut, sized = Array.isArray(cut) && cut.length === 3 && cut.every(Number.isFinite);
    const size = (sized ? cut : [0, 1, 2].map((i) => p.max[i] - p.min[i])).map(round).sort((a, b) => b - a);
    const name = text(p.part.label ?? p.part.name, LIMITS.name), key = `${name.en}|${size}`;
    const row = rows.get(key) ?? { name, count: 0, size, material: text(p.part.material ?? "", 120), made: p.part.made ?? "" };
    row.count++;
    rows.set(key, row);
  }
  return [...rows.values()];
}
