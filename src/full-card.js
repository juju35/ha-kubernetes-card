// ---------------------------------------------------------------------------
// The full card: what fails first, then the nodes with their pods, and the namespaces
// ---------------------------------------------------------------------------
import { IllustratedCard } from "./base-card.js";
import { clustersOf, isToday, readCluster, reasonKey } from "./cluster-data.js";
import { ICONS } from "./core.js";
import { esc, svgIcon } from "./helpers.js";

// Shown before the « more » button.
const FAILS = 4;
const NOTES = 4;
const NODES = 6;
const NOTE_ICONS = { job: ICONS.job, cert: ICONS.cert, volume: ICONS.volume, loop: ICONS.restart };

export class KubernetesCard extends IllustratedCard {
  constructor() {
    super();
    // The lists shown whole.
    this._whole = {};
  }

  static getConfigElement() {
    return document.createElement("kubernetes-card-editor");
  }

  getCardSize() {
    const c = this._data;
    return this._isFolded() ? 3 : 4 + 2 * Math.min(FAILS, c?.failing.length ?? 0) + 2 * Math.min(NODES, c?.nodes.length ?? 3);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._whole = {};
  }

  _title() {
    return this._cluster?.name || "Kubernetes";
  }

  // The cluster shown: the one of the options, else the first by name.
  _find() {
    const clusters = clustersOf(this._hass);
    if (this._config.cluster) return clusters.get(this._config.cluster) ?? null;
    return [...clusters.values()].sort((a, b) => a.name.localeCompare(b.name))[0] ?? null;
  }

  // What the render depends on: language, theme, the registries, the states of the cluster, the minute.
  _signature() {
    const h = this._hass;
    if (h.entities !== this._entities || h.devices !== this._devices || this._config !== this._from) {
      this._entities = h.entities;
      this._devices = h.devices;
      this._from = this._config;
      this._cluster = this._find();
      this._ids = this._cluster ? this._cluster.list.map((e) => e.entity_id) : [];
    }
    return [h.language, h.locale, h.themes?.darkMode, h.devices, h.entities, Math.floor(this._now() / 60000), ...this._ids.map((id) => h.states?.[id])];
  }

  _collect() {
    this._signature();
    if (!this._cluster) return;
    this._data = readCluster(this._hass, this._cluster, this._config);
    this._look = this._asides();
  }

  _loadData() {}

  _emptyText() {
    if (!this._cluster) return this._t("no_cluster");
    return null;
  }

  // Everything that needs a look, pods failing apart.
  _asides() {
    const { nodes, short, notes, failing } = this._data;
    // A workload short of the very pod told as failing is not told twice.
    const told = (l) => failing.some((p) => p.ns === l.ns && String(p.name).startsWith(`${l.name}-`)) && !l.stalled;
    return { nodes: nodes.filter((n) => n.level !== "ok"), notes, short: short.filter((l) => !told(l)) };
  }

  _lookCount() {
    const a = this._look;
    return a.nodes.length + a.notes.length + a.short.length;
  }

  _level() {
    const { gone, failing, nodes } = this._data;
    if (gone || failing.length || nodes.some((n) => n.level === "alert")) return "alert";
    return this._lookCount() ? "warn" : "ok";
  }

  _pillText() {
    if (this._data.gone) return this._t("offline");
    if (this._data.failing.length) return this._p("failing", this._data.failing.length);
    const n = this._lookCount();
    return n ? this._p("look", n) : this._t("all_ok");
  }

  _statsText() {
    const { nodes, pods, gone } = this._data;
    if (gone) return [];
    return [nodes.length && this._p("nodes", nodes.length), pods.length && this._p("pods", pods.length)].filter(Boolean);
  }

  _scene() {
    return this._level() === "ok" ? "ok" : "bad";
  }

  // The monitor of the header: the three nodes that have the least left, in their order.
  _sceneInfo() {
    const { failing, nodes } = this._data;
    const told = nodes.filter((n) => n.cpu !== null && n.ram !== null);
    const worst = [...told].sort((a, b) => Math.max(b.cpu, b.ram) - Math.max(a.cpu, a.ram)).slice(0, 3);
    return { count: failing.length || this._lookCount() || 1, nodes: told.filter((n) => worst.includes(n)).map((n) => ({ cpu: n.cpu, ram: n.ram })) };
  }

  _duration(ms) {
    const m = Math.max(1, Math.round(ms / 60000));
    if (m < 60) return this._t("dur_min", { n: this._num(m) });
    const h = Math.floor(m / 60);
    if (h < 48) return this._t("dur_h", { n: this._num(h) });
    return this._t("dur_d", { n: this._num(Math.floor(h / 24)) });
  }

  // "Stops as soon as it starts: out of memory (OOMKilled)": what is known of it in plain words, then the word of Kubernetes.
  _why(p) {
    const key = reasonKey(p.reason);
    const cause = key === "crash" ? reasonKey(p.last) : null;
    const word = key === "crash" && p.last && p.last !== "Error" ? p.last : p.reason;
    const exit = key === "crash" && cause !== "oom" && p.exit ? `, exit ${p.exit}` : "";
    if (!key) return `${p.reason}${exit}`;
    return `${this._t(`why_${key}`)}${cause === "oom" ? ` · ${this._t("why_oom")}` : ""} (${word}${exit})`;
  }

  _failure(p) {
    const key = reasonKey(p.reason);
    const icon = key === "image" ? ICONS.image : ICONS.fail;
    const side = p.restarts ? [this._num(p.restarts), this._p("restarts", p.restarts)] : p.created ? [this._duration(this._now() - p.created), this._t("waiting")] : null;
    return `<button class="tile hot fail s-alert" data-key="p${esc(p.id)}" data-action="more" data-arg="${esc(p.id)}">
      <span class="zhead"><span class="ci">${svgIcon(icon)}</span><span class="col"><span class="nm">${esc(p.name)}</span><span class="sm">${esc([p.ns, p.node].filter(Boolean).join(" · "))}</span></span>${
        side ? `<span class="right"><span class="tot ctx">${esc(side[0])}</span><span class="sm">${esc(side[1])}</span></span>` : ""
      }</span><span class="why">${esc(this._why(p))}</span></button>`;
  }

  _aside(id, icon, level, title, text) {
    return `<button class="tile aside s-${level}" data-action="more" data-arg="${esc(id)}"><span class="ci">${svgIcon(icon)}</span><span class="col"><span class="nm">${esc(title)}</span><span class="sm">${esc(text)}</span></span></button>`;
  }

  _shortText(l) {
    const ready = this._t("copies", { a: this._num(l.ready), b: this._num(l.desired) });
    return l.stalled ? `${this._t("stalled")} · ${ready}` : ready;
  }

  _noteText(n) {
    if (n.kind === "job") return isToday(n.at, this._now()) ? this._t("job_failed_at", { h: this._hour(n.at) }) : this._t("job_failed");
    if (n.kind === "loop") return `${this._t("loops")} · ${this._num(n.n)} ${this._p("restarts", n.n)}`;
    return `${this._t(n.kind === "cert" ? "certificate" : "volume")} · ${n.reason}`;
  }

  // The first ones of a list, and a button for the others.
  _some(key, list, max, draw) {
    const shown = this._whole[key] ? list : list.slice(0, max);
    const left = list.length - shown.length;
    return { html: shown.map(draw).join(""), more: left > 0 ? `<button class="more" data-action="whole" data-arg="${key}">${esc(this._t("more", { n: this._num(left) }))}</button>` : "" };
  }

  _nodeText(n) {
    if (!n.ready) return this._t("not_ready");
    const bad = n.pods.filter((p) => p.level === "alert").length;
    const late = n.pods.filter((p) => p.level === "warn").length;
    const all = this._p("pods", n.pods.length);
    const state = [bad && this._t("n_failing", { n: this._num(bad) }), late && this._t("n_waiting", { n: this._num(late) })].filter(Boolean);
    if (!state.length && n.pods.length && n.level === "ok") state.push(this._t("all_ready"));
    return [n.pods.length ? all : "", ...state, ...n.pressures.map((k) => this._t(`press_${k}`)), n.cordoned ? this._t("cordoned") : ""].filter(Boolean).join(" · ");
  }

  _node(n) {
    const load = [["CPU", n.cpu], ["RAM", n.ram]].filter(([, v]) => v !== null).map(([k, v]) => `<span class="sm">${k} <b>${esc(this._pct(v / 100))}</b></span>`);
    const cells = n.pods
      .map((p) => `<i class="s-${p.level === "ok" ? (p.system ? "sleep" : "ok") : p.level}${p.level === "ok" ? "" : " on"}" title="${esc(`${p.name} · ${p.ns}`)}"></i>`)
      .join("");
    const text = this._nodeText(n);
    return `<button class="tile node s-${n.level}${n.level === "ok" ? "" : " hot"}" data-key="n${esc(n.id)}" data-action="more" data-arg="${esc(n.id)}">
      <span class="nhead"><span class="ctx">${svgIcon(n.ready ? ICONS.server : ICONS.serverOff)}</span><span class="nm">${esc(n.name)}</span><span class="loads">${load.join("")}</span></span>${
        cells ? `<span class="cells" role="img" aria-label="${esc(text)}">${cells}</span>` : ""
      }${text ? `<span class="sm${n.level === "ok" ? "" : " ctx"}">${esc(text)}</span>` : ""}</button>`;
  }

  _legend() {
    const { pods } = this._data;
    if (!pods.length) return "";
    const has = [["ok", "ready", pods.some((p) => p.level === "ok" && !p.system)], ["sleep", "system", pods.some((p) => p.level === "ok" && p.system)], ["warn", "starting", pods.some((p) => p.level === "warn")], ["alert", "failing_word", pods.some((p) => p.level === "alert")]];
    return `<div class="legs">${has.filter(([, , on]) => on).map(([l, k]) => `<span class="leg s-${l}"><i></i>${esc(this._t(k))}</span>`).join("")}</div>`;
  }

  _figures() {
    const { pods, loads } = this._data;
    const run = loads.filter((l) => l.desired > 0);
    const restarts = pods.reduce((s, p) => s + p.restarts, 0);
    const box = (v, text, level) => `<div class="tile s-${level}"><span class="big ctx">${esc(v)}</span><span class="sm">${esc(text)}</span></div>`;
    const all = [
      pods.length && box(this._num(pods.filter((p) => p.level === "ok").length), this._t("pods_ready"), "ok"),
      run.length && box(`${this._num(run.filter((l) => l.level === "ok").length)} / ${this._num(run.length)}`, this._t("workloads"), "ok"),
      pods.length && box(this._num(restarts), this._p("restarts", restarts), "na"),
    ].filter(Boolean);
    return all.length ? `<div class="g3">${all.join("")}</div>` : "";
  }

  _amount(v, kind) {
    if (v === null) return "";
    if (kind === "cpu") return `${this._num(Math.round(v))} m`;
    const [n, unit] = v >= 1024 ? [v / 1024, "GiB"] : [v, "MiB"];
    const d = unit === "MiB" || n >= 100 ? 0 : 1;
    return `${this._num(n, { minimumFractionDigits: d, maximumFractionDigits: d })} ${unit}`;
  }

  _spaceText(s) {
    if (s.bad) return this._t("failing_name", { name: s.bad.name });
    if (s.late) return s.late.stalled ? `${s.late.name} · ${this._t("stalled")}` : `${s.late.name} · ${this._shortText(s.late)}`;
    if (s.note) return `${s.note.name} · ${this._noteText(s.note)}`;
    return this._t("space_ok");
  }

  _spaces() {
    const { spaces } = this._data;
    if (this._config.show_namespaces === false || !spaces.length) return "";
    const open = this._open === "spaces";
    const bad = spaces.filter((s) => s.level !== "ok").length;
    const used = spaces.some((s) => s.cpu !== null || s.ram !== null);
    const rows = spaces
      .map(
        (s) => `<div class="ns s-${s.level}"><span class="who"><span class="nm">${esc(s.name)}</span><span class="sm${s.level === "ok" ? "" : " ctx"}">${esc(this._spaceText(s))}</span></span>
        <span class="done"><span class="sm">${esc(`${this._num(s.ready)} / ${this._num(s.total)}`)}</span><span class="bar"><b style="width:${s.total ? Math.round((s.ready / s.total) * 100) : 0}%"></b></span></span>${
          used ? `<span class="sm use">${esc(this._amount(s.cpu, "cpu"))}</span><span class="sm use">${esc(this._amount(s.ram, "ram"))}</span>` : ""
        }</div>`,
      )
      .join("");
    const head = used ? `<div class="ns top"><span class="sm">${esc(this._t("namespace"))}</span><span class="sm">${esc(this._t("ready"))}</span><span class="sm use">CPU</span><span class="sm use">RAM</span></div>` : "";
    return `<div class="tile spaces${used ? " used" : ""}" data-key="spaces"><button class="shead s-na" data-action="fold" data-arg="spaces" aria-expanded="${open}"><span class="ci">${svgIcon(ICONS.spaces)}</span><span class="col"><span class="nm">${esc(this._p("spaces", spaces.length))}</span><span class="sm">${esc(
      bad ? this._p("spaces_bad", bad) : this._t("space_ok"),
    )}</span></span>${svgIcon(ICONS.chevron, "chev")}</button>${open ? `${head}${rows}` : ""}</div>`;
  }

  _body() {
    const { failing, nodes, gone } = this._data;
    if (gone) return `<div class="note s-alert">${esc(this._t("gone"))}</div>`;
    const asides = this._look;
    const fails = this._some("fails", failing, FAILS, (p) => this._failure(p));
    const notes = [
      ...asides.short.map((l) => this._aside(l.id, ICONS.stalled, l.level, l.name, this._shortText(l))),
      ...asides.notes.map((n) => this._aside(n.id, NOTE_ICONS[n.kind], "warn", n.name, this._noteText(n))),
    ];
    const small = this._some("notes", notes, NOTES, (x) => x);
    const quiet = !failing.length && !notes.length;
    // With many nodes, those in trouble first.
    const list = nodes.length > NODES ? [...nodes].sort((a, b) => (a.level === "ok") - (b.level === "ok")) : nodes;
    const racks = this._config.show_nodes === false ? { html: "", more: "" } : this._some("nodes", list, NODES, (n) => this._node(n));
    return `${fails.html}${fails.more}${notes.length ? `<div class="g2">${small.html}</div>${small.more}` : ""}${quiet ? this._figures() : ""}${racks.html}${racks.more}${racks.html ? this._legend() : ""}${this._spaces()}`;
  }

  _action(action, arg) {
    if (action === "more") this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: arg }, bubbles: true, composed: true }));
    else if (action === "whole") {
      this._whole[arg] = true;
      this._redraw();
    }
  }
}
