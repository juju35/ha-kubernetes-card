// ---------------------------------------------------------------------------
// The mini card: the header, and the first thing that needs a look; its detail button unfolds the full card
// ---------------------------------------------------------------------------
import { KubernetesCard } from "./full-card.js";
import { esc } from "./helpers.js";

export class KubernetesMiniCard extends KubernetesCard {
  static get mini() {
    return true;
  }

  static getConfigElement() {
    return document.createElement("kubernetes-mini-card-editor");
  }

  // The first problem: a pod, a node, a workload, else a job, a certificate or a volume.
  _first() {
    const pod = this._data.failing[0];
    if (pod) return ["alert", pod.name, pod.restarts ? `${this._num(pod.restarts)} ${this._p("restarts", pod.restarts)}` : pod.reason];
    const { nodes, short, notes } = this._look;
    if (nodes[0]) return [nodes[0].level, nodes[0].name, this._nodeText({ ...nodes[0], pods: [] }) || this._pct(Math.max(nodes[0].cpu ?? 0, nodes[0].ram ?? 0) / 100)];
    if (short[0]) return [short[0].level, short[0].name, this._shortText(short[0])];
    if (notes[0]) return ["warn", notes[0].name, this._noteText(notes[0])];
    return null;
  }

  _miniLine() {
    const first = this._data.gone ? null : this._first();
    return first ? `<div class="row one ends s-${first[0]}"><span class="nm">${esc(first[1])}</span><span class="sm ctx">${esc(first[2])}</span></div>` : "";
  }
}
