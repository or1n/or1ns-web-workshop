// Where Workshop keeps its data: the list of projects in one versioned JSON file per profile, and per project a folder with the 3D
// model (model.json) and the files to open or download. All of it lives in the user data folder, never in the repository.
import { readFile, mkdir, copyFile, rename, stat } from "node:fs/promises";
import { join, basename } from "node:path";
import { userDataDir } from "../../../shared/node/userdir.mjs";
import { writeAtomic, readJsonFile } from "../../../shared/node/files.mjs";
import { backupDaily } from "../../../shared/node/backup.mjs";
import { createProfileStore, PROFILE_RE } from "../../../shared/node/profile-store.mjs";

export { PROFILE_RE };
export const FILE_RE = /^[A-Za-z0-9][A-Za-z0-9._ -]{0,100}$/;

export function createStore({ dir = userDataDir({ suite: "PersonalSuite", app: "workshop" }) } = {}) {
  const base = createProfileStore({ dir, name: "workshop", empty: () => ({ projects: [] }) });
  const folder = (p, id) => join(base.base(p), "projects", id);
  const filePath = (p, id, name) => join(folder(p, id), "files", name);
  return {
    ...base, folder, filePath,
    /** null only when there is no model yet; a damaged or unreadable one is an error, so it is never replaced by a fresh one. */
    readModel: (p, id) => readJsonFile(join(folder(p, id), "model.json"), null),
    async writeModel(p, id, model) {
      const file = join(folder(p, id), "model.json");
      await readJsonFile(file, null);   // refuses to replace a damaged model
      await mkdir(folder(p, id), { recursive: true });
      backupDaily(file);
      await writeAtomic(file, JSON.stringify(model));
    },
    /** Copies a file into the project (the source is only read). Returns { name, bytes }. */
    async addFile(p, id, from, as = basename(from)) {
      if (!FILE_RE.test(as)) throw new Error(`file name not allowed: ${as}`);
      await mkdir(join(folder(p, id), "files"), { recursive: true });
      await copyFile(from, filePath(p, id, as));
      return { name: as, bytes: (await stat(filePath(p, id, as))).size };
    },
    async readFile(p, id, name) { try { return await readFile(filePath(p, id, name)); } catch { return null; } },
    /** A removed project's folder is moved aside, not deleted. */
    async trash(p, id) {
      const to = join(base.base(p), "trash");
      await mkdir(to, { recursive: true });
      await rename(folder(p, id), join(to, `${id}-${Date.now()}`)).catch((e) => { if (e.code !== "ENOENT") throw e; });
    },
  };
}
