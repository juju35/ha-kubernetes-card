// Every capture of screenshots/: the stills (stills.mjs) and the GIFs (animations.mjs), each with its dark twin. The
// screenshots test reads it to flag a file of screenshots/ that no script produces any more.
// A light shot and its dark twin, both in English.
const pair = (file, extra = {}) => [
  { file, theme: "light", ...extra },
  { file: `${file}-dark`, theme: "dark", ...extra },
];

export const FULL = 480;
export const MINI = 400;
const SPACES = ['[data-arg="spaces"]'];
export const SHOTS = [
  // The full card: two pods fail, a job failed, a node lacks memory.
  ...pair("card", { tag: "kubernetes-card", config: {} }),
  // Nothing to say.
  ...pair("card-healthy", { tag: "kubernetes-card", config: {}, hass: { state: "ok" } }),
  // The namespaces unfolded, without the nodes.
  ...pair("card-namespaces", { tag: "kubernetes-card", config: { show_nodes: false }, clicks: SPACES }),
  // Without the illustration.
  ...pair("card-classic", { tag: "kubernetes-card", config: { illustration: false }, hass: { state: "ok" } }),
  // The mini card: a pod fails, nothing to say, and unfolded by its detail button.
  ...pair("mini-card", { tag: "kubernetes-mini-card", config: {}, width: MINI }),
  ...pair("mini-card-healthy", { tag: "kubernetes-mini-card", config: {}, hass: { state: "ok" }, width: MINI }),
  ...pair("mini-card-zoom", { tag: "kubernetes-mini-card", config: {}, clicks: ['[data-action="zoom"]'] }),
];

export const GIFS = [
  // All is well: the sea is calm.
  { name: "banner", tag: "kubernetes-card", width: 480, banner: true, config: {}, hass: { state: "ok" } },
  // Pods fail: a container burns.
  { name: "banner-failing", tag: "kubernetes-card", width: 480, banner: true, config: {} },
];
