// Workshop: the page. The list of projects, one project (address #p/<id>) and the edit form. Data and rules live on the server.
import { html, draw } from "/shared/js/view.mjs";
import { ask } from "/shared/js/dialog.mjs";
import { toast, initFeedback } from "/shared/js/feedback.mjs";
import { errorBanner, emptyState, loadingState } from "/shared/js/data-states.mjs";
import { badge, tileView } from "/shared/js/parts.mjs";
import { matching } from "/shared/js/text.mjs";
import { textOf } from "/shared/js/model-3d.mjs";
import { modelViewer } from "/shared/js/model-viewer.mjs";
import { libraryView } from "/shared/js/library-view.mjs";
import { call, profile, getProfiles, libraryUrl } from "./api.mjs";
import { projectView, STATE_TONE } from "./project-view.mjs";
import { editForm, draftOf, bodyOf } from "./edit.mjs";
import { t, lang } from "./i18n.mjs";

const $ = (s) => /** @type {any} */ (document.querySelector(s));
const say = (v) => textOf(v, lang());
/** @type {{ list: any[], choices: any, data: any, edit: any, pdf: number, filter: { kind: string, state: string, q: string }, error: any, loading: boolean, library?: boolean }} */
const S = { list: [], choices: { kinds: [], states: [], categories: [] }, data: null, edit: null, pdf: 0, filter: { kind: "", state: "", q: "" }, error: null, loading: true };
// The viewer keeps its own drawing inside this element, so redrawing the page does not reset the view.
// Each project gets a fresh element: emptying one would break the drawing library's markers in it.
let host = document.createElement("div");
let viewer = null, shown = "";
let library = null;   // the Blender renders of the open project
const libraryFrom = { pictureUrl: libraryUrl, loadModel: async (name) => (await call("GET", `library/${name}`)).model };

const fail = (e) => toast(t("failed", { what: e.message }), { tone: "bad" });
const openId = () => location.hash.match(/^#p\/([a-z0-9-]+)$/)?.[1] ?? null;

async function load() {
  const id = openId();
  S.loading = true; S.error = null; S.edit = null; render();
  try {
    if (id) {
      const data = await call("GET", `projects/${id}`);
      if (openId() !== id) return;
      S.data = data;
      const entry = (await call("GET", "library").catch(() => ({ items: [] }))).items.find((i) => i.ref === id);
      if (openId() !== id) return;
      library?.destroy(); library = null; S.library = false;
      if (entry) {
        library = libraryView({ lang: lang(), labels: { turn: t("lib_turn"), loading: t("lib_loading"), failed: t("lib_failed"), views: t("lib_views"), picture: t("lib_picture"), measured: t("lib_measured"), maker: t("lib_maker"), estimated: t("lib_estimated") } });
        library.show(entry, libraryFrom); S.library = true;
      }
      if (shown !== id) { viewer?.destroy(); viewer = null; host = document.createElement("div"); S.pdf = 0; shown = ""; }
      if (data.hasModel && !viewer) {
        const { model } = await call("GET", `projects/${id}/model`);
        if (openId() !== id) return;
        viewer?.destroy();
        const labels = { view: t("view"), model: t("viewModel"), build: t("viewBuild"), explode: t("explode"), zoomIn: t("zoomIn"), zoomOut: t("zoomOut"), reset: t("reset"), play: t("play"), pause: t("pause"), previous: t("previous"), next: t("next"), time: t("time"), parts: t("partsToggle"), all: t("showAll"), none: t("showNone"), step: t("step"), cube: t("cube"), cubeTop: t("cubeTop"), cubeFront: t("cubeFront"), cubeBack: t("cubeBack"), cubeLeft: t("cubeLeft"), cubeRight: t("cubeRight") };
        viewer = modelViewer(host, model, { labels, lang: lang() });
        shown = id;
      }
    } else {
      const r = await call("GET", "projects");
      S.list = r.projects; S.choices = r; S.data = null;
      viewer?.destroy(); viewer = null; shown = ""; host = document.createElement("div");
    }
  } catch (e) { S.error = e; S.data = null; }
  S.loading = false; render();
}

async function save() {
  const d = S.edit;
  try {
    const r = await call(d.id ? "PUT" : "POST", d.id ? `projects/${d.id}` : "projects", bodyOf(d));
    toast(t("saved"), { tone: "good" });
    viewer?.destroy(); viewer = null; shown = "";
    if (location.hash === `#p/${r.id}`) await load(); else location.hash = `p/${r.id}`;
  } catch (e) { fail(e); }
}
async function remove() {
  const d = S.edit;
  if (!(await ask({ title: t("remove"), text: t("removeText"), ok: t("remove"), cancel: t("cancel"), tone: "danger" }))) return;
  try { await call("DELETE", `projects/${d.id}`); location.hash = ""; if (!openId()) await load(); } catch (e) { fail(e); }
}
/** A tick in the plan or the buy list is saved at once. */
async function tick(field, i, key, value) {
  const p = S.data.project, rows = p[field].map((r, n) => (n === i ? { ...r, [key]: value } : r));
  try { await call("PUT", `projects/${p.id}`, { [field]: rows }); p[field] = rows; render(); } catch (e) { fail(e); render(); }
}
async function newProject() {
  if (!S.choices.kinds.length) S.choices = await call("GET", "projects");
  S.edit = draftOf(null); render();
}

function listView() {
  const chips = (key, values, word) => html`<div class="cluster" role="group" aria-label=${t(key === "kind" ? "kind" : "state")}>
      ${["", ...values].map((v) => html`<button type="button" class="btn btn--sm" aria-pressed=${String(S.filter[key] === v)} @click=${() => { S.filter[key] = v; render(); }}>${v ? word(v) : t("all")}</button>`)}</div>`;
  const rows = matching(S.list.filter((p) => (!S.filter.kind || p.kind === S.filter.kind) && (!S.filter.state || p.state === S.filter.state)), S.filter.q, (p) => `${say(p.name)} ${say(p.summary)} ${t(`cat_${p.category}`)}`);
  const clear = () => { S.filter = { kind: "", state: "", q: "" }; render(); };
  return tileView(t("projects"), html`<div class="cluster">${chips("kind", S.choices.kinds, (v) => t(`kind_${v}`))}${chips("state", S.choices.states, (v) => t(`state_${v}`))}
      <label class="field">${t("search")} <input class="input" type="search" maxlength="60" .value=${S.filter.q} @input=${(e) => { S.filter.q = e.target.value; render(); }}></label>
      <span class="cluster--push"></span><button type="button" class="btn btn--primary" @click=${newProject}>${t("newProject")}</button></div>
    ${rows.length ? html`<div class="auto-cols">${rows.map((p) => html`<article class="card-item">
        <div class="card-item__head"><h3><a href="#p/${p.id}">${say(p.name)}</a></h3>${badge(t(`state_${p.state}`), STATE_TONE[p.state])}</div>
        <p class="card-item__desc">${say(p.summary)}</p>
        <div class="card-item__foot"><span>${badge(t(`kind_${p.kind}`), "info")} ${badge(t(`cat_${p.category}`))}</span><a class="btn btn--sm" href="#p/${p.id}">${t("open")}</a></div></article>`)}</div>`
      : S.list.length ? emptyState({ kind: "filtered", what: t("projects").toLowerCase(), onClear: clear }) : emptyState({ what: t("projects").toLowerCase(), hint: t("noProjects") })}`,
    { sub: html`${t("projectsSub")} · ${rows.length}/${S.list.length}` });
}

function render() {
  const page = S.error ? errorBanner({ message: S.error.message, requestId: S.error.requestId, onRetry: load })
    : S.edit ? editForm({ draft: S.edit, choices: S.choices, render, onSave: save, onCancel: () => { S.edit = null; render(); }, onRemove: remove })
      : S.loading ? loadingState({ label: t("loading") })
        : S.data ? projectView({ data: S.data, pdf: S.pdf, host, render3d: S.library ? library.el : null, onPdf: (i) => { S.pdf = i; render(); }, onEdit: async () => { try { S.choices = await call("GET", "projects"); S.edit = draftOf(S.data.project); S.edit.fixedModel = S.data.hasModel && !S.data.project.parts3d.length; render(); } catch (e) { fail(e); } }, onPlan: (i, v) => tick("plan", i, "done", v), onHave: (i, v) => tick("bom", i, "have", v) })
          : listView();
  draw(page, $("#app"));
}

initFeedback();
addEventListener("hashchange", () => { load(); scrollTo(0, 0); });
const pick = $("#profile-pick");
getProfiles().then((names) => {
  draw(html`${[...new Set([...names, profile])].map((n) => html`<option value=${n} ?selected=${n === profile}>${n}</option>`)}`, pick);
  pick.addEventListener("change", () => { location.search = `?profile=${encodeURIComponent(pick.value)}`; });
}).catch(() => {});
load();
