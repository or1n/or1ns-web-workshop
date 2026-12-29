// The files of a project, grouped for the page: folders in order, and the pictures. Pure.
export const PICTURE_RE = /\.(png|jpe?g|webp)$/i;
const folderOf = (name) => name.slice(0, Math.max(0, name.lastIndexOf("/")));

/** [folder, files] pairs, top level first, then folders by name; inside a folder by file name. */
export function byFolder(files) {
  const map = new Map();
  for (const f of files) {
    const key = folderOf(f.name);
    map.set(key, [...(map.get(key) ?? []), f]);
  }
  const order = (a, b) => a.localeCompare(b, "en", { numeric: true });
  return [...map].sort(([a], [b]) => order(a, b)).map(([k, list]) => [k, list.sort((a, b) => order(a.name, b.name))]);
}
export const pictures = (files) => files.filter((f) => PICTURE_RE.test(f.name));
