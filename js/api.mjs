// Calls to the server, with relative paths so no port is written here.
import { t } from "./i18n.mjs";

const HDR = { "Content-Type": "application/json", "x-workshop-app": "1" };
export const profile = new URLSearchParams(location.search).get("profile") || await fetch("api/profiles").then((r) => r.json()).then((j) => j.default || "demo").catch(() => "demo");
const q = () => `profile=${encodeURIComponent(profile)}`;

/** @param {string} method @param {string} path path after "api/" @param {unknown} [body] */
export async function call(method, path, body) {
  const r = await fetch(`api/${path}?${q()}`, { method, headers: HDR, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || t("failed", { what: r.status })), { status: r.status, requestId: r.headers.get("x-request-id") || "" });
  return j;
}
export const libraryUrl = (name) => `api/library/${name}?${q()}`;
export const fileUrl = (id, name, download = false) => `api/projects/${id}/files/${encodeURIComponent(name)}?${q()}${download ? "&download=1" : ""}`;
export const getProfiles = () => fetch("api/profiles").then((r) => r.json()).then((j) => j.profiles);
