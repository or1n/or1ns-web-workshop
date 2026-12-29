// One project's page: warnings first, then the 3D view, the documents, the plan, the tables and the files.
import { html, nothing } from "/shared/js/view.mjs";
import { tileView, badge } from "/shared/js/parts.mjs";
import { pdfView } from "/shared/js/pdf-view.mjs";
import { textOf } from "/shared/js/model-3d.mjs";
import { toCsv } from "/shared/js/csv.mjs";
import { fileUrl } from "./api.mjs";
import { byFolder, pictures } from "./files.mjs";
import { t, lang } from "./i18n.mjs";

export const STATE_TONE = { idea: "muted", planned: "info", building: "warn", done: "good", dropped: "muted" };
const say = (v) => textOf(v, lang());
const MADE = { saw: "madeSaw", print: "madePrint", bought: "madeBought" };
const sizeText = (s) => s.map((n) => String(n).replace(".", lang() === "nl" ? "," : ".")).join(" × ");
const bytes = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} kB`);

/** Saves rows as a CSV file; only the text cells (the tables that offer it have no controls). */
function saveCsv(name, head, rows) {
  const url = URL.createObjectURL(new Blob([toCsv(head, rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function table(title, sub, head, rows, name) {
  return tileView(title, html`<div class="table-wrap table-wrap--all"><table class="table">
      <thead><tr>${head.map((h) => html`<th scope="col">${h}</th>`)}</tr></thead>
      <tbody>${rows.map((r) => html`<tr>${r.map((c) => html`<td>${c}</td>`)}</tr>`)}</tbody></table></div>`,
  { sub, tools: name ? html`<button type="button" class="btn btn--sm btn--ghost" @click=${() => saveCsv(name, head, rows)}>${t("csv")}</button>` : "" });
}

const leaf = (name) => name.slice(name.lastIndexOf("/") + 1);
/** A folder of the project that opens on demand, so hundreds of files and pictures are not all drawn and loaded at once. */
const fold = (folder, count, body, open) => html`<details ?open=${open}><summary class="disclose">${folder || t("folderTop")} <span class="muted small">${t("folderCount").replace("{n}", count)}</span></summary>${body}</details>`;

function filesView(id, files) {
  const groups = byFolder(files);
  return tileView(t("files"), html`<div class="stack">${groups.map(([folder, list]) => fold(folder, list.length, html`<div class="table-wrap table-wrap--all"><table class="table">
      <thead><tr>${[t("item"), t("kind"), t("size"), ""].map((h) => html`<th scope="col">${h}</th>`)}</tr></thead>
      <tbody>${list.map((f) => html`<tr><td>${say(f.label) || leaf(f.name)}</td><td>${t(`kind_${f.kind === "print" ? "printfile" : f.kind}`)}</td><td>${bytes(f.bytes)}</td>
        <td><span class="cluster"><a class="btn btn--sm" href=${fileUrl(id, f.name)} target="_blank" rel="noopener">${t("open")}</a><a class="btn btn--sm btn--ghost" href=${fileUrl(id, f.name, true)} download=${leaf(f.name)}>${t("download")}</a></span></td></tr>`)}</tbody></table></div>`, !folder))}</div>`, { sub: t("filesSub") });
}

function picturesView(id, files) {
  const groups = byFolder(pictures(files));
  if (!groups.length) return nothing;
  return tileView(t("pictures"), html`<div class="stack">${groups.map(([folder, list], i) => fold(folder, list.length, html`<div class="cluster">${list.map((f) => html`<a class="card-item" href=${fileUrl(id, f.name)} target="_blank" rel="noopener">
      <img src=${fileUrl(id, f.name)} alt=${say(f.label) || leaf(f.name)} width="240" loading="lazy" decoding="async"><span class="small muted">${leaf(f.name)}</span></a>`)}</div>`, i === 0))}</div>`, { sub: t("picturesSub") });
}

/** @param {{ data: { project: any, parts: any[], hasModel: boolean }, pdf: number, onPdf: (i: number) => void, onEdit: () => void, onPlan: (i: number, done: boolean) => void, onHave: (i: number, have: boolean) => void, host: any, render3d?: any }} o */
export function projectView({ data, pdf, onPdf, onEdit, onPlan, onHave, host, render3d }) {
  const p = data.project, id = p.id;
  const pdfs = p.files.filter((f) => f.kind === "pdf").map((f) => ({ name: say(f.label) || f.name, url: fileUrl(id, f.name), download: fileUrl(id, f.name, true) }));
  const partRow = (r) => [say(r.name), r.count, sizeText(r.size), say(r.material)];
  const cut = data.parts.filter((r) => r.made === "saw"), prints = data.parts.filter((r) => r.made === "print");
  const head = [t("item"), t("count"), t("size"), t("material")];
  return html`
    <div class="cluster no-print"><a class="btn btn--ghost btn--sm" href="#">← ${t("back")}</a><span class="cluster--push"></span>
      <button type="button" class="btn btn--sm" @click=${() => window.print()}>${t("printPage")}</button>
      <button type="button" class="btn btn--sm" @click=${onEdit}>${t("edit")}</button></div>
    ${tileView(say(p.name), html`
      <p class="cluster">${badge(t(`state_${p.state}`), STATE_TONE[p.state])} ${badge(t(`kind_${p.kind}`), "info")} ${badge(t(`cat_${p.category}`))}</p>
      ${say(p.statusNote) ? html`<p><strong>${say(p.statusNote)}</strong></p>` : nothing}
      <p>${say(p.summary)}</p>`)}
    ${p.warnings.length ? tileView(t("warnings"), html`<ul class="callout callout--warn">${p.warnings.map((w) => html`<li>${say(w)}</li>`)}</ul>`, { sub: t("warningsSub") }) : nothing}
    ${render3d ? tileView(t("lib_render"), render3d, { sub: t("lib_renderSub") }) : nothing}
    ${data.hasModel ? tileView(t("model"), host, { sub: t("modelSub") }) : nothing}
    ${pdfs.length ? tileView(t("documents"), pdfView({ files: pdfs, current: pdf, onPick: onPdf, labels: { pick: t("documents"), print: t("print"), download: t("download"), open: t("openTab"), hint: t("printHint") } }), { sub: t("documentsSub") }) : nothing}
    ${p.plan.length ? tileView(t("plan"), html`<ol>${p.plan.map((s, i) => html`<li><label class="check"><input type="checkbox" .checked=${s.done} @change=${(e) => onPlan(i, e.target.checked)}> ${say(s.text)}</label></li>`)}</ol>`, { sub: t("planSub") }) : nothing}
    ${p.bom.length ? table(t("buy"), t("buySub"), [t("qty"), t("item"), t("note"), t("have")], p.bom.map((b, i) => [`${b.qty} ${b.unit}`.trim(), say(b.name), say(b.note), html`<input type="checkbox" aria-label=${t("have")} .checked=${b.have} @change=${(e) => onHave(i, e.target.checked)}>`]), "") : nothing}
    ${cut.length ? table(t("cutList"), t("cutSub"), head, cut.map(partRow), `${id}-cut.csv`) : nothing}
    ${prints.length ? table(t("printList"), t("printListSub"), head, prints.map(partRow), `${id}-print.csv`) : nothing}
    ${data.parts.length ? table(t("parts"), t("partsSub"), [...head, t("made")], data.parts.map((r) => [...partRow(r), MADE[r.made] ? t(MADE[r.made]) : ""]), `${id}-parts.csv`) : nothing}
    ${picturesView(id, p.files)}
    ${p.files.length ? filesView(id, p.files) : nothing}`;
}
