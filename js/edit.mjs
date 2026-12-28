// The form for a new or changed project: names and texts in two languages, plan, warnings and buy list as lines, and simple 3D parts.
import { html, nothing } from "/shared/js/view.mjs";
import { t, lang } from "./i18n.mjs";

const AXES = ["x", "y", "z"];
const NUMBERS = { at: ["atX", "atY", "atZ"], size: ["width", "depth", "height"], move: ["moveX", "moveY", "moveZ"], pivot: ["pivotX", "pivotY", "pivotZ"] };
export const newPart = () => ({ name: "", color: "#c9a46b", shape: "box", size: [100, 100, 18], at: [0, 0, 0], motion: "none", move: [0, 0, 0], axis: "x", angle: 90, pivot: [0, 0, 0] });

/** The form's working copy of a project (or of an empty one). Lines are edited in the language on screen. */
export function draftOf(p) {
  const l = lang(), pick = (v) => v?.[l] ?? "";
  return {
    id: p?.id ?? null, kind: p?.kind ?? "construction", state: p?.state ?? "idea", category: p?.category ?? "other",
    name: { en: "", nl: "", ...p?.name }, summary: { en: "", nl: "", ...p?.summary }, statusNote: { en: "", nl: "", ...p?.statusNote },
    planLines: (p?.plan ?? []).map((s) => pick(s.text)).join("\n"), warnLines: (p?.warnings ?? []).map(pick).join("\n"),
    buyLines: (p?.bom ?? []).map((b) => `${b.qty}; ${pick(b.name)}`).join("\n"),
    fixedModel: false, parts3d: (p?.parts3d ?? []).map((x) => ({ ...x, name: pick(x.name) })), before: p ?? null,
  };
}

const lines = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean);
/** What is sent to the server. A line that was not changed keeps both languages and its tick. */
export function bodyOf(d) {
  const l = lang(), old = d.before;
  const keep = (rows, textOf, line) => rows?.find((r) => textOf(r)?.[l] === line);
  return {
    kind: d.kind, state: d.state, category: d.category, name: d.name, summary: d.summary, statusNote: d.statusNote,
    plan: lines(d.planLines).map((line) => keep(old?.plan, (r) => r.text, line) ?? { text: line }),
    warnings: lines(d.warnLines).map((line) => keep(old?.warnings, (r) => r, line) ?? line),
    bom: lines(d.buyLines).map((line) => {
      const m = line.match(/^(\d+(?:[.,]\d+)?)\s*;\s*(.+)$/), name = m ? m[2] : line, qty = m ? Number(m[1].replace(",", ".")) : 1;
      const same = keep(old?.bom, (r) => r.name, name);
      return same ? { ...same, qty } : { name, qty };
    }),
    parts3d: d.parts3d,
  };
}

/** @param {{ draft: any, choices: { kinds: string[], states: string[], categories: string[] }, render: () => void, onSave: () => void, onCancel: () => void, onRemove: () => void }} o */
export function editForm({ draft: d, choices, render, onSave, onCancel, onRemove }) {
  const set = (obj, key, number = false) => (e) => { obj[key] = number ? Number(e.target.value) : e.target.value; };
  const input = (label, obj, key, extra = {}) => html`<label class="field"><span class="field__label">${label}</span><input class="input" type=${extra.type ?? "text"} maxlength=${extra.max ?? 120} ?required=${extra.required} .value=${String(obj[key])} @input=${set(obj, key, extra.type === "number")}></label>`;
  const area = (label, obj, key, rows = 3) => html`<label class="field"><span class="field__label">${label}</span><textarea class="input" rows=${rows} maxlength="4000" .value=${obj[key]} @input=${set(obj, key)}></textarea></label>`;
  const select = (label, obj, key, options, word) => html`<label class="field"><span class="field__label">${label}</span><select class="select" @change=${(e) => { obj[key] = e.target.value; render(); }}>
      ${options.map((o) => html`<option value=${o} ?selected=${obj[key] === o}>${word(o)}</option>`)}</select></label>`;
  const triple = (part, key) => NUMBERS[key].map((label, i) => input(t(label), part[key], i, { type: "number" }));
  const part = (p, i) => html`<fieldset class="ui-card ui-card--pad"><legend>${i + 1}</legend><div class="ui-fieldgrid">
      ${input(t("partName"), p, "name")}${select(t("shape"), p, "shape", ["box", "cylinder"], (o) => t(o))}
      <label class="field"><span class="field__label">${t("colour")}</span><input class="input" type="color" .value=${p.color} @input=${set(p, "color")}></label>
      ${triple(p, "size")}${triple(p, "at")}${select(t("motion"), p, "motion", ["none", "slide", "turn"], (o) => t(o))}
      ${p.motion === "slide" ? triple(p, "move") : nothing}
      ${p.motion === "turn" ? [select(t("axis"), p, "axis", AXES, (o) => o), input(t("angle"), p, "angle", { type: "number" }), ...triple(p, "pivot")] : nothing}
      <button type="button" class="btn btn--sm btn--danger" @click=${() => { d.parts3d.splice(i, 1); render(); }}>${t("removePart")}</button></div></fieldset>`;
  return html`<form class="ui-card ui-card--pad stack" @submit=${(e) => { e.preventDefault(); onSave(); }}>
    <div class="ui-fieldgrid">${input(t("name"), d.name, "en", { required: !d.name.nl })}${input(t("nameNl"), d.name, "nl", { required: !d.name.en })}
      ${select(t("kind"), d, "kind", choices.kinds, (o) => t(`kind_${o}`))}${select(t("state"), d, "state", choices.states, (o) => t(`state_${o}`))}
      ${select(t("category"), d, "category", choices.categories, (o) => t(`cat_${o}`))}</div>
    ${area(t("summary"), d.summary, "en")}${area(t("summaryNl"), d.summary, "nl")}
    ${input(t("statusNote"), d.statusNote, "en", { max: 400 })}${input(t("statusNoteNl"), d.statusNote, "nl", { max: 400 })}
    ${area(t("planLines"), d, "planLines", 5)}${area(t("warnLines"), d, "warnLines")}${area(t("buyLines"), d, "buyLines", 5)}
    ${d.fixedModel ? nothing : html`<h3>${t("parts3d")}</h3><p class="small muted">${t("parts3dHelp")}</p>
    ${d.parts3d.map(part)}
    <div class="cluster"><button type="button" class="btn btn--sm" @click=${() => { d.parts3d.push(newPart()); render(); }}>${t("addPart")}</button></div>`}
    <div class="cluster cluster--end"><button class="btn btn--primary" type="submit">${t("save")}</button><button class="btn btn--ghost" type="button" @click=${onCancel}>${t("cancel")}</button>
      ${d.id ? html`<span class="cluster--push"></span><button class="btn btn--danger btn--sm" type="button" @click=${onRemove}>${t("remove")}</button>` : nothing}</div>
  </form>`;
}
