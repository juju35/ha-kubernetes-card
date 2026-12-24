// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------
import { pickerDefine } from "./card-picker.js";
import { VERSION } from "./core.js";
import { KubernetesCard } from "./full-card.js";
import { KubernetesMiniCard } from "./mini-card.js";
import { KubernetesCardEditor, KubernetesMiniCardEditor } from "./visual-editors.js";

export const define = (name, cls) => {
  if (!customElements.get(name)) pickerDefine(name, cls);
};
define("kubernetes-card", KubernetesCard);
define("kubernetes-mini-card", KubernetesMiniCard);
define("kubernetes-card-editor", KubernetesCardEditor);
define("kubernetes-mini-card-editor", KubernetesMiniCardEditor);

window.customCards = window.customCards || [];
for (const card of [
  {
    type: "kubernetes-card",
    name: "Kubernetes Card",
    description: "A Kubernetes cluster at a glance: the pods that fail and why, the workloads short of copies, the nodes with their pods and their load, the namespaces.",
  },
  {
    type: "kubernetes-mini-card",
    name: "Kubernetes Mini Card",
    description: "The state of the cluster and the first thing that needs a look, with a detail button to the full card.",
  },
]) {
  if (!window.customCards.some((c) => c.type === card.type))
    window.customCards.push({ ...card, preview: true, documentationURL: "https://github.com/juju35/ha-kubernetes-card" });
}

console.info(
  `%c KUBERNETES-CARD %c v${VERSION} `,
  "color: white; background: #326ce5; font-weight: 700;",
  "color: #326ce5; background: white; font-weight: 700;",
);
