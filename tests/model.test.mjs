import test from "node:test";
import assert from "node:assert/strict";
import { cleanProject, modelFromParts, partsTable, text, slug } from "../lib/model.mjs";
import { demoProjects } from "../lib/demo.mjs";
import { modelError, poseAt } from "../../../shared/js/model-3d.mjs";

test("texts have both languages; ids are plain", () => {
  assert.deepEqual(text({ nl: "Deur" }), { en: "Deur", nl: "Deur" });
  assert.equal(slug("Plank voor de schuur!"), "plank-voor-de-schuur");
});

test("a project needs a name and known choices; a change keeps what was not sent", () => {
  assert.match(cleanProject({}).error, /name/);
  assert.match(cleanProject({ name: "x", state: "sold" }).error, /Unknown/);
  const first = cleanProject({ name: "Shelf", bom: [{ name: "Screws", qty: "8" }, { qty: 1 }] }).value;
  assert.equal(first.bom.length, 1);
  assert.equal(first.bom[0].qty, 8);
  const next = cleanProject({ state: "building" }, first).value;
  assert.equal(next.name.en, "Shelf");
  assert.equal(next.bom.length, 1);
});

test("typed-in parts become a model that moves and returns, and a parts table", () => {
  const { parts3d } = cleanProject({ name: "Lid", parts3d: [{ name: "Box", size: [100, 80, 40] }, { name: "Lid", size: [100, 80, 10], at: [0, 0, 40], motion: "turn", angle: 90, pivot: [0, 80, 40] }, { name: "nothing", size: [0, 0, 0] }] }).value;
  assert.equal(parts3d.length, 2);
  const model = modelFromParts(parts3d);
  assert.equal(modelError(model), "");
  const lidAt = (time) => poseAt(model, { scene: 0, time })[1].v;
  assert.deepEqual(lidAt(0), lidAt(model.scenes[0].duration));
  assert.notDeepEqual(lidAt(0), lidAt(2));
  assert.deepEqual(partsTable(model).map((r) => [r.name.en, r.count, r.size]), [["Box", 1, [100, 80, 40]], ["Lid", 1, [100, 80, 10]]]);
});

test("the example projects are complete and their models are well formed", () => {
  for (const p of demoProjects()) {
    assert.equal(modelError(p.model), "", p.id);
    assert.ok(cleanProject(p).value, p.id);
    assert.ok(p.model.scenes.length && p.model.steps.length, p.id);
    for (const t of [p.name, p.summary, ...p.warnings]) assert.ok(t.en && t.nl);
    const added = new Set(p.model.steps.flatMap((s) => s.add));
    assert.ok(p.model.parts.every((part) => added.has(part.id)), `${p.id}: every part is in a build step`);
  }
});
