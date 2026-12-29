import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, rmSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHandler } from "../server.mjs";
import { createStore } from "../lib/store.mjs";

let server, base, dir, store;
const H = { "x-workshop-app": "1", "content-type": "application/json" };
const call = async (method, path, body, headers = H) => {
  const r = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const type = r.headers.get("content-type") || "";
  return { status: r.status, headers: r.headers, body: type.includes("json") ? await r.json() : await r.text() };
};
before(async () => {
  dir = mkdtempSync(join(tmpdir(), "workshop-test-"));
  store = createStore({ dir });
  const handler = createHandler({ store });
  server = createServer((req, res) => handler(req, res));
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); rmSync(dir, { recursive: true, force: true }); });

test("the example profile, its model, the page; nothing else from the app folder", async () => {
  const list = (await call("GET", "/api/projects")).body;
  assert.deepEqual(list.projects.map((p) => p.id), ["lid-box", "drawer-crate"]);
  const one = (await call("GET", "/api/projects/lid-box")).body;
  assert.ok(one.hasModel && one.parts.length >= 4 && one.project.warnings.length);
  assert.ok((await call("GET", "/api/projects/lid-box/model")).body.model.scenes.length);
  assert.equal((await call("GET", "/")).status, 200);
  assert.equal((await call("GET", "/js/app.mjs")).status, 200);
  for (const path of ["/server.mjs", "/lib/demo.mjs", "/tests/model.test.mjs", "/package.json"]) assert.equal((await call("GET", path)).status, 404, path);
});

test("add, change and remove a project; a write without the app header is refused", async () => {
  assert.equal((await call("POST", "/api/projects?profile=main", { name: "No" }, { "content-type": "application/json" })).status, 403);
  const { id } = (await call("POST", "/api/projects?profile=main", { name: "Bench", parts3d: [{ size: [10, 10, 10] }] })).body;
  assert.equal(id, "bench");
  assert.equal((await call("POST", "/api/projects?profile=main", { name: "Bench" })).body.id, "bench-2");
  assert.equal((await call("PUT", `/api/projects/${id}?profile=main`, { state: "done" })).status, 200);
  assert.equal((await call("GET", `/api/projects/${id}?profile=main`)).body.project.state, "done");
  assert.ok((await call("GET", `/api/projects/${id}/model?profile=main`)).body.model.parts.length);
  await store.writeModel("main", id, { parts: [] });
  assert.equal((await call("DELETE", `/api/projects/${id}?profile=main`)).status, 200);
  assert.equal((await call("GET", `/api/projects/${id}?profile=main`)).status, 404);
  assert.equal(readdirSync(join(dir, "trash")).length, 1);
  assert.ok(!existsSync(store.folder("main", id)));
});

test("only a listed file is served, inline for a PDF, as a download on request", async () => {
  const source = join(dir, "source.pdf");
  writeFileSync(source, "%PDF-1.4 demo");
  const { id } = (await call("POST", "/api/projects?profile=main", { name: "Papers" })).body;
  const file = await store.addFile("main", id, source, "plan.pdf");
  await store.mutate("main", (d) => { d.projects.find((p) => p.id === id).files = [{ ...file, kind: "pdf" }]; });
  const r = await call("GET", `/api/projects/${id}/files/plan.pdf?profile=main`);
  assert.equal(r.headers.get("content-type"), "application/pdf");
  assert.match(r.headers.get("content-disposition"), /^inline/);
  assert.match((await call("GET", `/api/projects/${id}/files/plan.pdf?profile=main&download=1`)).headers.get("content-disposition"), /^attachment/);
  for (const bad of ["workshop.json", "..%2F..%2Fworkshop.json", "other.pdf"]) assert.notEqual((await call("GET", `/api/projects/${id}/files/${bad}?profile=main`)).status, 200, bad);
  const deep = await store.addFile("main", id, source, "old/plan.pdf");
  await store.mutate("main", (d) => { d.projects.find((p) => p.id === id).files.push({ ...deep, kind: "doc" }); });
  const inFolder = await call("GET", `/api/projects/${id}/files/old%2Fplan.pdf?profile=main`);
  assert.equal(inFolder.status, 200);
  assert.match(inFolder.headers.get("content-disposition"), /filename="plan\.pdf"/);
  await assert.rejects(store.addFile("main", id, source, "..\\x.pdf"), /not allowed/);
});
