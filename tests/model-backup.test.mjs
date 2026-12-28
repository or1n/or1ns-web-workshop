// The 3D model file: kept once a day before it changes, and never replaced while damaged. Temporary folders, made-up data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStore } from "../lib/store.mjs";

test("a model is backed up before the first change of a day; a damaged one is left alone", async () => {
  const dir = mkdtempSync(join(tmpdir(), "workshop-")), store = createStore({ dir });
  const folder = store.folder("main", "shelf");
  assert.equal(await store.readModel("main", "shelf"), null);
  await store.writeModel("main", "shelf", { parts: [1] });
  await store.writeModel("main", "shelf", { parts: [2] });
  const [copy] = readdirSync(join(folder, "backups"));
  assert.match(copy, /^model-\d{4}-\d{2}-\d{2}\.json$/);
  assert.deepEqual(JSON.parse(readFileSync(join(folder, "backups", copy), "utf8")), { parts: [1] });
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "model.json"), "{half");
  await assert.rejects(store.readModel("main", "shelf"), /damaged/);
  await assert.rejects(store.writeModel("main", "shelf", { parts: [] }), /damaged/);
  assert.equal(readFileSync(join(folder, "model.json"), "utf8"), "{half");
  rmSync(dir, { recursive: true, force: true });
});
