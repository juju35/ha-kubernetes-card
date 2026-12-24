import assert from "node:assert/strict";
import { test } from "node:test";
import { mockHass, NOW } from "../scripts/screenshots/mock.mjs";
import { load } from "./load.mjs";

const mc = load(["clustersOf", "readCluster", "reasonKey", "store", "STRINGS", "ICONS", "sceneSvg", "sceneStyle", "nightColour", "KubernetesCard", "KubernetesMiniCard", "KubernetesMiniCardEditor"]);
const plain = (x) => JSON.parse(JSON.stringify(x));

const card = (Cls, config = {}, hass = mockHass()) => {
  const el = new Cls();
  el._now = () => NOW;
  el._config = { type: "custom:x", ...config };
  el._hass = hass;
  el._update = () => {};
  return el;
};
const render = (el) => {
  el._collect();
  return el._render();
};
const text = (html) => html.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const click = (el, action, arg = "") => el._click({ composedPath: () => [{ dataset: { action, arg } }], detail: 1 });
const read = (opts, config) => {
  const hass = mockHass(opts);
  return mc.readCluster(hass, [...mc.clustersOf(hass).values()][0], config);
};

test("a cluster is its device, whatever the devices of its namespaces; other integrations are left out", () => {
  const hass = mockHass();
  hass.entities["sensor.other"] = { entity_id: "sensor.other", platform: "docker", device_id: "x" };
  const clusters = mc.clustersOf(hass);
  assert.deepEqual([...clusters.values()].map((c) => [c.id, c.name]), [["homelab", "homelab"]]);
  assert.ok(!clusters.get("homelab").list.some((e) => e.entity_id === "sensor.other"));
  const second = mockHass({ source: "objects" });
  assert.deepEqual([...mc.clustersOf(second).keys()], [""]);
  assert.equal(mc.clustersOf({ entities: {}, states: {} }).size, 0);
});

test("both integrations tell the same cluster", () => {
  const [a, b] = [read({ source: "sensors" }), read({ source: "objects" })];
  for (const c of [a, b]) {
    assert.equal(c.pods.length, 51);
    assert.deepEqual(plain(c.nodes.map((n) => [n.name, n.pods.length, n.level, n.pressures])), [["node-1", 19, "ok", []], ["node-2", 17, "warn", ["memory"]], ["node-3", 15, "ok", []]]);
    assert.deepEqual(plain(c.failing.map((p) => [p.name, p.ns, p.node, p.reason, p.last, p.restarts])), [
      ["photos-worker-6f9d", "media", "node-2", "CrashLoopBackOff", "OOMKilled", 14],
      ["wiki-7c9f", "tools", "node-3", "ImagePullBackOff", null, 0],
    ].map((x, i) => (c === b && i === 1 ? [...x.slice(0, 4), undefined, 0].map((v) => v ?? null) : x)));
    assert.deepEqual(plain(c.short.map((l) => [l.name, l.ready, l.desired, l.stalled])), [["photos-worker", 0, 1, false], ["wiki", 1, 2, true]]);
  }
  // The load comes with the sensors only.
  assert.deepEqual([a.nodes[1].cpu, a.nodes[1].ram, b.nodes[1].cpu], [61, 91, null]);
});

test("the namespaces: those with a problem first, those of the cluster last, what their workloads use", () => {
  const { spaces } = read();
  assert.deepEqual(plain(spaces.map((s) => s.name)), ["media", "tools", "home", "monitoring", "network", "kube-system"]);
  assert.deepEqual([spaces[0].cpu, spaces[0].ram, spaces[0].ready, spaces[0].total], [820, 6300, 5, 6]);
  assert.equal(read({ source: "objects" }).spaces[0].cpu, null);
  assert.ok(!read({}, { exclude: ["media"] }).pods.some((p) => p.ns === "media"));
  assert.ok(read({}, { system_namespaces: ["network"] }).pods.filter((p) => p.ns === "network").every((p) => p.system));
});

test("a load goes to the workload with the longest name that fits", () => {
  const hass = mockHass();
  const on = { platform: "kubernetes", device_id: "homelab-home" };
  hass.entities["sensor.homelab_home_broker_ui"] = { entity_id: "sensor.homelab_home_broker_ui", name: "broker-ui", translation_key: "workload_status", ...on };
  hass.states["sensor.homelab_home_broker_ui"] = { state: "Ready", attributes: { namespace: "home", replicas: 1, ready_replicas: 1 } };
  hass.entities["sensor.homelab_home_broker_ui_cpu_usage"] = { entity_id: "sensor.homelab_home_broker_ui_cpu_usage", name: "broker-ui CPU Usage", translation_key: "workload_cpu", ...on };
  hass.states["sensor.homelab_home_broker_ui_cpu_usage"] = { state: "77", attributes: {} };
  const { loads } = mc.readCluster(hass, mc.clustersOf(hass).get("homelab"));
  assert.deepEqual([loads.find((l) => l.name === "broker-ui").cpu, loads.find((l) => l.name === "broker").cpu], [77, 30]);
});

test("a pod that ended its work is no problem, one that starts is waiting", () => {
  const hass = mockHass({ state: "ok" });
  const ids = Object.keys(hass.states).filter((id) => hass.entities[id].translation_key === "pod");
  Object.assign(hass.states[ids[0]].attributes, { phase: "Succeeded", ready_containers: 0 });
  Object.assign(hass.states[ids[1]].attributes, { phase: "Pending", ready_containers: 0 });
  const c = mc.readCluster(hass, mc.clustersOf(hass).get("homelab"));
  assert.equal(c.pods.length, 50);
  assert.deepEqual(plain(c.pods.filter((p) => p.level !== "ok").map((p) => p.level)), ["warn"]);
  assert.equal(c.failing.length, 0);
});

test("a node that no longer answers, or takes no new pod", () => {
  const hass = mockHass({ state: "ok" });
  hass.states["sensor.homelab_node_1"].state = "NotReady";
  hass.states["sensor.homelab_node_3"].attributes.schedulable = false;
  const el = card(mc.KubernetesCard, {}, hass);
  const said = text(render(el));
  assert.match(said, /No longer answers/);
  assert.match(said, /takes no new pod/);
  assert.equal(el._level(), "alert");
  assert.match(said, /2 things to look at/);
});

test("the full card: what fails and why, the asides, the nodes", () => {
  const said = text(render(card(mc.KubernetesCard)));
  for (const s of ["homelab", "2 pods failing", "3 nodes", "51 pods", "Stops as soon as it starts · out of memory (OOMKilled)", "14 restarts", "Image not found or refused (ImagePullBackOff)", "22 min waiting", "Update stalled · 1 of 2 copies ready", "Job failed at 03:00", "17 pods · 1 failing · memory under pressure", "6 namespaces", "2 with a problem"]) assert.ok(said.includes(s), `${s} in ${said}`);
  // The workload of the failing pod is not told twice.
  assert.doesNotMatch(said, /0 of 1 copies/);
});

test("a reason the card does not know is told as Kubernetes says it, an exit code with it", () => {
  const el = card(mc.KubernetesCard);
  assert.equal(el._why({ reason: "SomethingNew" }), "SomethingNew");
  assert.equal(el._why({ reason: "CrashLoopBackOff", last: "Error", exit: 1 }), "Stops as soon as it starts (CrashLoopBackOff, exit 1)");
  assert.deepEqual(["Evicted", "Unschedulable", "ErrImagePull", undefined].map(mc.reasonKey), ["evicted", "place", "image", null]);
});

test("all is well: the figures, no problem", () => {
  const said = text(render(card(mc.KubernetesCard, {}, mockHass({ state: "ok" }))));
  for (const s of ["All running", "51 pods ready", "27 / 27 workloads", "1 restart", "19 pods · all ready", "Everything is ready"]) assert.ok(said.includes(s), `${s} in ${said}`);
});

test("the namespaces unfold, with what they use", () => {
  const el = card(mc.KubernetesCard);
  render(el);
  assert.doesNotMatch(text(el._render()), /820 m/);
  click(el, "fold", "spaces");
  const said = text(el._render());
  for (const s of ["photos-worker-6f9d is failing", "5 / 6", "820 m", "6.2 GiB", "400 MiB"]) assert.ok(said.includes(s), `${s} in ${said}`);
});

test("long lists are cut, a button shows the rest", () => {
  const hass = mockHass({ state: "ok" });
  const ids = Object.keys(hass.states).filter((id) => hass.entities[id].translation_key === "pod").slice(0, 7);
  for (const id of ids) Object.assign(hass.states[id].attributes, { problem: true, problem_reason: "Error" });
  const el = card(mc.KubernetesCard, {}, hass);
  const count = (html) => (html.match(/class="tile hot fail/g) || []).length;
  assert.equal(count(render(el)), 4);
  assert.match(text(el._render()), /3 more/);
  click(el, "whole", "fails");
  assert.equal(count(el._render()), 7);
});

test("no cluster, a cluster that does not answer", () => {
  assert.match(text(render(card(mc.KubernetesCard, {}, { ...mockHass(), entities: {} }))), /No cluster found/);
  assert.match(text(render(card(mc.KubernetesCard, { cluster: "other" }))), /No cluster found/);
  const off = card(mc.KubernetesCard, {}, mockHass({ state: "off" }));
  assert.match(text(render(off)), /Offline .*The cluster does not answer/);
});

test("the mini card: the first problem, nothing when all is well", () => {
  assert.match(text(render(card(mc.KubernetesMiniCard))), /photos-worker-6f9d 14 restarts/);
  assert.doesNotMatch(render(card(mc.KubernetesMiniCard, {}, mockHass({ state: "ok" }))), /class="row one/);
});

test("a click opens the entity", () => {
  const el = card(mc.KubernetesCard);
  render(el);
  click(el, "more", "sensor.homelab_node_1");
  assert.equal(el.events[0].detail.entityId, "sensor.homelab_node_1");
});

test("names are escaped", () => {
  const hass = mockHass();
  for (const e of Object.values(hass.entities)) if (e.translation_key === "pod" || e.translation_key === "node") e.name = `<img src=x>${e.name}`;
  assert.doesNotMatch(render(card(mc.KubernetesCard, { title: "<b>x" }, hass)), /<img|<b>x/);
});

test("the scene: two states by day and by night, no id, no text to translate", () => {
  const nodes = [{ cpu: 34, ram: 58 }, { cpu: 61, ram: 91 }];
  const all = ["bad", "ok"].flatMap((s) => [mc.sceneSvg(s, false, { count: 2, nodes }), mc.sceneSvg(s, true)]);
  assert.equal(new Set(all).size, 4);
  for (const s of all) {
    assert.doesNotMatch(s, / id="|NaN|undefined/);
    assert.deepEqual([...s.matchAll(/<text[^>]*>([^<]+)/g)].map((m) => m[1]).filter((x) => !/^\d+$/.test(x)), []);
  }
  for (const state of ["bad", "ok"])
    for (const night of [false, true]) {
      const images = [...mc.sceneStyle(state, night).matchAll(/url\("data:image\/svg\+xml,([^"]+)"\)/g)].map((m) => decodeURIComponent(m[1]));
      assert.equal(images.length, 3);
      for (const svg of images) {
        assert.doesNotMatch(svg, /undefined|\[object/);
        const ids = new Set([...svg.matchAll(/ id='(\w+)'/g)].map((m) => m[1]));
        for (const [, id] of svg.matchAll(/url\(#(\w+)\)/g)) assert.ok(ids.has(id), id);
      }
    }
});

test("every language has every text, with the same placeholders", () => {
  const en = mc.STRINGS.en;
  const base = (k) => k.replace(/_(zero|one|two|few|many|other)$/, "");
  const vars = (s) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();
  assert.equal(Object.keys(mc.STRINGS).length, 22);
  for (const [l, table] of Object.entries(mc.STRINGS)) {
    for (const k of Object.keys(en)) assert.ok(k in table, `${l}.${k}`);
    for (const [k, v] of Object.entries(table)) assert.equal(vars(v), vars(en[k] ?? en[`${base(k)}_other`]), `${l}.${k}`);
  }
});

test("the editor names every field", () => {
  const ed = new mc.KubernetesMiniCardEditor();
  ed.appendChild = () => {};
  ed._hass = mockHass();
  ed._config = { type: "custom:kubernetes-mini-card", cluster: "homelab" };
  ed._render();
  const fields = ed._form.schema.flatMap((x) => x.schema ?? [x]);
  for (const name of ["zoom", "cluster", "show_nodes"]) assert.ok(fields.some((s) => s.name === name), name);
  for (const s of fields) assert.notEqual(ed._form.computeLabel(s), s.name);
});
