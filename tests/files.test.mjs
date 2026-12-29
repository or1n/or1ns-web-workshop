import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { byFolder, pictures } from "../js/files.mjs";
import { createStore, filePathOk } from "../lib/store.mjs";
import { partsTable } from "../lib/model.mjs";

test("files are grouped by folder, top level first, numbers in order", () => {
  const files = ["b/2.png", "b/10.png", "a.txt", "b/c/d.pdf"].map((name) => ({ name }));
  assert.deepEqual(byFolder(files).map(([k, l]) => [k, l.map((f) => f.name)]), [["", ["a.txt"]], ["b", ["b/2.png", "b/10.png"]], ["b/c", ["b/c/d.pdf"]]]);
  assert.deepEqual(pictures(files).map((f) => f.name), ["b/2.png", "b/10.png"]);
});

test("relative paths are allowed, anything that leaves the project is not", () => {
  for (const ok of ["a.txt", "photos/1.jpg", "render/models/__pycache__/x.pyc", "old (2)/a.pdf"]) assert.ok(filePathOk(ok), ok);
  for (const bad of ["../x", "a/../x", "/x", "a//b", "a/", ".hidden", "a\\b", "C:/x", "1/2/3/4/5/6/7"]) assert.ok(!filePathOk(bad), bad);
});

test("a file in a subfolder is stored and read back", async () => {
  const dir = mkdtempSync(join(tmpdir(), "workshop-files-"));
  try {
    const source = join(dir, "s.txt");
    writeFileSync(source, "made-up");
    const store = createStore({ dir });
    assert.deepEqual(await store.addFile("main", "p", source, "sub/deeper/s.txt"), { name: "sub/deeper/s.txt", bytes: 7 });
    assert.equal(String(await store.readFile("main", "p", "sub/deeper/s.txt")), "made-up");
    assert.equal(readFileSync(store.filePath("main", "p", "sub/deeper/s.txt"), "utf8"), "made-up");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("the cut list uses a part's saw size when it has one", () => {
  const brace = { id: "b", name: "Brace", box: [0, 0, 0, 500, 18, 900], made: "saw", cut: [1030, 90, 18] };
  assert.deepEqual(partsTable({ parts: [brace] })[0].size, [1030, 90, 18]);
});
