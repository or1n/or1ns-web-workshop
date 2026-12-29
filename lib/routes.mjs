// Workshop routes: a table (method, path, summary, size limit) plus one handler each. Every input is checked here; the page only gets
// the fields it needs.
import { join } from "node:path";
import { createRouteTable } from "../../../shared/node/route-table.mjs";
import { createModelLibrary, libraryRoutes } from "../../../shared/node/model-library.mjs";
import { s } from "../../../shared/node/schema.mjs";
import { modelError } from "../../../shared/js/model-3d.mjs";
import { cleanProject, modelFromParts, partsTable, slug, CATEGORIES, KINDS, STATES, LIMITS } from "./model.mjs";
import { PROFILE_RE, filePathOk } from "./store.mjs";
import { demoProjects } from "./demo.mjs";

const ID = ":id([a-z0-9][a-z0-9-]{0,40})";
const TYPES = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", txt: "text/plain; charset=utf-8", md: "text/plain; charset=utf-8", json: "application/json; charset=utf-8", dxf: "application/octet-stream", step: "application/octet-stream", stl: "application/octet-stream", "3mf": "model/3mf", webp: "image/webp", blend: "application/octet-stream", pyc: "application/octet-stream" };
const INLINE = new Set(["pdf", "png", "jpg", "jpeg", "webp", "txt", "md", "json"]);
const obj = s.record(s.any(), { maxKeys: 30 });
const card = (p) => ({ id: p.id, name: p.name, kind: p.kind, category: p.category, state: p.state, summary: p.summary, updatedAt: p.updatedAt, files: p.files?.length ?? 0, warnings: p.warnings?.length ?? 0 });
const detail = (p) => ({ ...card(p), statusNote: p.statusNote, warnings: p.warnings, plan: p.plan, bom: p.bom, parts3d: p.parts3d, files: (p.files ?? []).slice(0, LIMITS.files).map((f) => ({ name: f.name, label: f.label, kind: f.kind, bytes: f.bytes })) });

export function createRoutes(store) {
  const t = createRouteTable();
  const profileOf = (url) => { const p = url.searchParams.get("profile") || store.defaultProfile(); return PROFILE_RE.test(p) ? p : null; };
  const route = (r, fn) => t.add({ ...r, handler: async (req, res, c) => {
    const profile = profileOf(c.url);
    if (!profile) return c.send(req, res, 400, { error: "Bad profile name" });
    const out = await fn(c, profile, req, res);
    if (out === undefined) return;
    if (out?.error) return c.send(req, res, out.status || 400, { error: out.error });
    return c.send(req, res, 200, out);
  } });
  const find = (profile, id) => store.read(profile).projects.find((x) => x.id === id);
  const gone = { error: "Not found", status: 404 };
  // Blender renders and models lie next to this app's folder in the user data
  libraryRoutes(t, createModelLibrary({ dir: join(store.dir, "..", "3d-library") }), "workshop", profileOf);
  const modelOf = async (profile, project) => (await store.readModel(profile, project.id)) ?? modelFromParts(project.parts3d);

  route({ method: "GET", path: "/api/profiles", summary: "The profile names." }, async () => ({ profiles: await store.profiles(), default: store.defaultProfile() }));
  route({ method: "GET", path: "/api/projects", summary: "All projects (max 200), and the choices for kind, state and category." }, (_c, p) => ({ projects: store.read(p).projects.map(card), kinds: KINDS, states: STATES, categories: CATEGORIES }));
  route({ method: "GET", path: `/api/projects/${ID}`, summary: "One project: texts, plan, buy list, files and the parts table of its model." }, async (c, p) => {
    const project = find(p, c.params.id);
    if (!project) return gone;
    const model = await modelOf(p, project);
    return { project: detail(project), parts: partsTable(model), hasModel: !!model };
  });
  route({ method: "GET", path: `/api/projects/${ID}/model`, summary: "The project's 3D model." }, async (c, p) => {
    const project = find(p, c.params.id), model = project && await modelOf(p, project);
    return model && !modelError(model) ? { model } : gone;
  });
  route({ method: "GET", path: `/api/projects/${ID}/files/:name(.+)`, summary: "One of the project's files; ?download=1 saves it." }, async (c, p, req, res) => {
    // only a name that is listed for this project is ever read
    const name = c.params.name, file = find(p, c.params.id)?.files?.find((f) => f.name === name);
    const buf = file && filePathOk(name) ? await store.readFile(p, c.params.id, name) : null;
    if (!buf) return gone;
    const ext = name.split(".").pop().toLowerCase();
    res.setHeader("Content-Disposition", `${c.url.searchParams.get("download") === "1" || !INLINE.has(ext) ? "attachment" : "inline"}; filename="${name.split("/").pop()}"`);
    res.setHeader("Cache-Control", "private, no-cache");
    c.send(req, res, 200, buf, TYPES[ext] ?? "text/plain; charset=utf-8");
  });

  route({ method: "POST", path: "/api/projects", summary: "Add a project.", limit: 64 * 1024, body: obj }, (c, p) => store.mutate(p, (d) => {
    if (d.projects.length >= LIMITS.projects) return { error: `At most ${LIMITS.projects} projects` };
    const r = cleanProject(c.body); if (r.error) return r;
    const stem = slug(r.value.name.en) || "project";
    let id = stem;
    for (let n = 2; d.projects.some((x) => x.id === id); n++) id = `${stem.slice(0, 36)}-${n}`;
    d.projects.push({ id, ...r.value, files: [], updatedAt: new Date().toISOString() });
    return { id };
  }));
  route({ method: "PUT", path: `/api/projects/${ID}`, summary: "Change a project (only the fields sent).", limit: 256 * 1024, body: obj }, (c, p) => store.mutate(p, (d) => {
    const project = d.projects.find((x) => x.id === c.params.id); if (!project) return gone;
    const r = cleanProject(c.body, project); if (r.error) return r;
    Object.assign(project, r.value, { updatedAt: new Date().toISOString() });
    return { id: project.id };
  }));
  route({ method: "DELETE", path: `/api/projects/${ID}`, summary: "Remove a project; its folder is moved to trash, not deleted." }, async (c, p) => {
    const out = await store.mutate(p, (d) => {
      const i = d.projects.findIndex((x) => x.id === c.params.id); if (i < 0) return gone;
      d.projects.splice(i, 1); return { ok: true };
    });
    if (!out.error) await store.trash(p, c.params.id);
    return out;
  });
  return t;
}

/** Writes the example profile once. */
export async function seedDemo(store, name = "jane-doe") {
  if (store.hasData(name)) return false;
  const projects = demoProjects();
  for (const { id, model } of projects) if (model) await store.writeModel(name, id, model);
  await store.mutate(name, (d) => { d.projects = projects.map((p) => ({ id: p.id, ...cleanProject(p).value, files: [], updatedAt: new Date().toISOString() })); });
  return true;
}
