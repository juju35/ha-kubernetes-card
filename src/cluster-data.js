// ---------------------------------------------------------------------------
// The clusters: what the entities of the two Kubernetes integrations say, in one shape
// ---------------------------------------------------------------------------
import { num, unavailableState } from "./helpers.js";

// Namespaces that run the cluster itself; the `system_namespaces` option adds to them.
const SYSTEM = /^(kube-|cattle-|calico-|tigera-)|^(metallb|longhorn|cert-manager|cilium|flannel|ingress-nginx|traefik|rook-ceph|openebs|flux|argocd|gatekeeper|local-path-storage)(-system)?$/;
const PRESSURES = { node_memory_pressure: "memory", node_disk_pressure: "disk", node_pid_pressure: "pid", node_network_unavailable: "network" };
const DAY = 86400000;
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
const known = (v) => (v === undefined || v === null || v === "" || v === "N/A" ? null : v);
const time = (v) => {
  const ms = Date.parse(known(v) ?? "");
  return Number.isFinite(ms) ? ms : null;
};

// The entities of the integrations, by cluster: { id, name, list }. One names its entities by their translation key, under
// a device per cluster or per namespace; the other gives the objects of Kubernetes themselves, without a device.
export const clustersOf = (hass) => {
  const clusters = new Map();
  for (const e of Object.values(hass.entities || {})) {
    if (e.platform !== "kubernetes") continue;
    const device = hass.devices?.[e.device_id];
    const top = hass.devices?.[device?.via_device_id] ?? device;
    const id = top?.id ?? "";
    if (!clusters.has(id)) clusters.set(id, { id, name: top?.name_by_user || top?.name || "", list: [] });
    clusters.get(id).list.push(e);
  }
  // A cluster without anything to count (its entities disabled) is left out.
  for (const [id, c] of clusters) if (!c.list.some((e) => e.translation_key || hass.states?.[e.entity_id]?.attributes?.kind)) clusters.delete(id);
  return clusters;
};

// Why a pod fails, as the texts of the card know it.
const REASONS = [
  ["crash", /^CrashLoopBackOff$/],
  ["oom", /^OOMKilled$/],
  ["image", /^(ImagePullBackOff|ErrImagePull|InvalidImageName|ErrImageNeverPull|RegistryUnavailable|ImageInspectError)$/],
  ["place", /^Unschedulable$/],
  ["config", /^(CreateContainerConfigError|CreateContainerError|RunContainerError)$/],
  ["evicted", /^Evicted$/],
  ["lost", /^(NodeLost|Unknown)$/],
  ["error", /^(Error|Failed|ContainerCannotRun|StartError|DeadlineExceeded|PostStartHookError)$/],
];
export const reasonKey = (reason) => REASONS.find(([, r]) => r.test(reason ?? ""))?.[0] ?? null;

const pod = (e, { ns, name, node, phase, ready, total, restarts, reason, last, exit, problem, created }, system) => {
  const over = phase === "Succeeded" || phase === "Completed";
  const failing = !over && (problem || phase === "Failed" || phase === "Unknown");
  const waiting = !over && !failing && (phase === "Pending" || (total > 0 && ready < total));
  return { id: e.entity_id, ns, name, node, restarts: restarts || 0, reason: failing ? reason || phase : null, last, exit, created, over, level: failing ? "alert" : waiting ? "warn" : "ok", system: system(ns) };
};

const load = (e, { ns, name, desired, ready, stalled, reason }) => ({ id: e.entity_id, ns, name, desired, ready, stalled, reason, level: !desired ? "na" : !ready ? "alert" : ready < desired || stalled ? "warn" : "ok", cpu: null, ram: null });

// The objects of Kubernetes themselves, as the second integration gives them (snake case).
const raw = (e, st, out, system) => {
  const { kind, metadata = {}, spec = {}, status = {} } = st.attributes;
  const [name, ns] = [metadata.name, metadata.namespace];
  if (kind === "Pod") {
    const all = [...(status.init_container_statuses || []), ...(status.container_statuses || [])];
    const main = status.container_statuses || [];
    const waiting = all.map((c) => c.state?.waiting?.reason).find((r) => r && !/^(ContainerCreating|PodInitializing)$/.test(r));
    const ended = all.map((c) => c.state?.terminated).find((t) => t && num(t.exit_code) !== 0);
    const last = all.map((c) => c.last_state?.terminated).find(Boolean);
    const place = (status.conditions || []).some((c) => c.type === "PodScheduled" && c.status === "False" && c.reason === "Unschedulable");
    const reason = waiting || (ended && (ended.reason || "Error")) || (place && "Unschedulable") || status.reason || null;
    const problem = !!waiting || !!ended || place;
    out.pods.push(pod(e, { ns, name, node: known(spec.node_name), phase: status.phase, ready: main.filter((c) => c.ready).length, total: main.length || (spec.containers || []).length, restarts: main.reduce((s, c) => s + (num(c.restart_count) || 0), 0), reason, last: last?.reason, exit: num(last?.exit_code), problem, created: time(metadata.creation_timestamp) }, system));
  } else if (kind === "Node") {
    const on = (type) => (status.conditions || []).some((c) => c.type === type && c.status === "True");
    const pressures = [["MemoryPressure", "memory"], ["DiskPressure", "disk"], ["PIDPressure", "pid"], ["NetworkUnavailable", "network"]].filter(([t]) => on(t)).map(([, k]) => k);
    out.nodes.push({ id: e.entity_id, name, ready: on("Ready"), cordoned: !!spec.unschedulable, pressures, cpu: null, ram: null });
  } else if (kind === "Deployment") out.loads.push(load(e, { ns, name, desired: num(spec.replicas) ?? 1, ready: num(status.ready_replicas) || 0, stalled: (status.conditions || []).some((c) => c.type === "Progressing" && c.reason === "ProgressDeadlineExceeded") }));
  else if (kind === "DaemonSet") out.loads.push(load(e, { ns, name, desired: num(status.desired_number_scheduled) || 0, ready: num(status.number_ready) || 0, stalled: false }));
};

// What a cluster says: nodes, pods (those that ended their work left out), workloads, and what else needs a look.
export const readCluster = (hass, cluster, config = {}) => {
  const asked = Array.isArray(config.system_namespaces) ? config.system_namespaces : [];
  const hidden = Array.isArray(config.exclude) ? config.exclude : [];
  const system = (ns) => SYSTEM.test(ns ?? "") || asked.includes(ns);
  const out = { nodes: [], pods: [], loads: [], notes: [], gone: true };
  const later = [];
  for (const e of cluster.list) {
    const st = hass.states?.[e.entity_id];
    if (unavailableState(st)) continue;
    out.gone = false;
    const a = st.attributes || {};
    const name = e.name || a.friendly_name;
    if (a.kind && a.metadata) raw(e, st, out, system);
    else if (!e.entity_id.startsWith("sensor.") && !e.entity_id.startsWith("binary_sensor.")) continue;
    else if (e.translation_key === "pod")
      out.pods.push(pod(e, { ns: a.namespace, name, node: known(a.node_name), phase: a.phase || st.state, ready: num(a.ready_containers) || 0, total: num(a.total_containers) || 0, restarts: num(a.restart_count), reason: known(a.problem_reason) || known(a.container_waiting_reason), last: known(a.last_terminated_reason), exit: num(a.last_terminated_exit_code), problem: a.problem === true, created: time(a.creation_timestamp) }, system));
    else if (e.translation_key === "node") out.nodes.push({ id: e.entity_id, name, ready: st.state === "Ready", cordoned: a.schedulable === false, pressures: [], cpu: null, ram: null });
    else if (e.translation_key === "workload_status") out.loads.push(load(e, { ns: a.namespace, name, desired: num(a.replicas) || 0, ready: num(a.ready_replicas) || 0, stalled: st.state === "Rollout Stalled", reason: known(a.rollout_reason) }));
    else if (e.translation_key === "daemonset") out.loads.push(load(e, { ns: a.namespace, name, desired: num(a.desired) || 0, ready: num(a.ready) || 0, stalled: false }));
    else later.push([e, st, a]);
  }
  // Those that speak of a node or a workload, once these are known: the name is in the entity id, the longest one wins.
  const nameIn = (id, list) => list.filter((x) => `_${slug(id)}_`.includes(`_${slug(x.name)}_`)).sort((a, b) => slug(b.name).length - slug(a.name).length);
  for (const [e, st, a] of later) {
    const key = e.translation_key;
    const value = num(st.state);
    if (key === "node_cpu_percent" || key === "node_memory_percent" || PRESSURES[key]) {
      const node = nameIn(e.entity_id, out.nodes)[0];
      if (!node) continue;
      if (PRESSURES[key]) st.state === "on" && node.pressures.push(PRESSURES[key]);
      else node[key === "node_cpu_percent" ? "cpu" : "ram"] = value;
    } else if (key === "workload_cpu" || key === "workload_memory") {
      const all = nameIn(e.entity_id, out.loads);
      const same = all.filter((x) => x.name === all[0]?.name);
      const one = same.find((x) => `_${slug(e.entity_id)}_`.includes(`_${slug(x.ns)}_${slug(x.name)}_`)) ?? (same.length === 1 ? same[0] : null);
      if (one) one[key === "workload_cpu" ? "cpu" : "ram"] = value;
    } else if (key === "failed_jobs") for (const j of a.jobs || []) out.notes.push({ id: e.entity_id, kind: "job", ns: j.namespace, name: j.cronjob || j.name, at: time(j.failed_at) });
    else if (key === "certificate_problems") for (const c of a.certificates || []) out.notes.push({ id: e.entity_id, kind: "cert", ns: c.namespace, name: c.name, reason: c.reason });
    else if (key === "pvc_problems") for (const v of a.pvcs || []) out.notes.push({ id: e.entity_id, kind: "volume", ns: v.namespace, name: v.name, reason: v.reason });
    else if (key === "restarting_pods") for (const p of a.pods || []) out.notes.push({ id: e.entity_id, kind: "loop", ns: p.namespace, name: p.name, n: num(p.restarts) || 0 });
  }
  const seen = (x) => !hidden.includes(x.ns);
  out.pods = out.pods.filter((p) => !p.over && seen(p));
  out.loads = out.loads.filter(seen);
  // A pod already told as failing is not told again as restarting.
  out.notes = out.notes.filter((n) => seen(n) && !(n.kind === "loop" && out.pods.some((p) => p.level === "alert" && p.name === n.name && p.ns === n.ns)));
  const byName = (a, b) => String(a.name).localeCompare(String(b.name), "en", { numeric: true });
  const rank = { alert: 0, warn: 1, ok: 2, na: 3 };
  for (const n of out.nodes) {
    n.pods = out.pods.filter((p) => p.node === n.name).sort((a, b) => a.system - b.system || byName(a, b));
    n.level = !n.ready ? "alert" : n.pressures.length || n.cordoned || (n.ram ?? 0) > 90 || (n.cpu ?? 0) > 90 ? "warn" : "ok";
  }
  out.nodes.sort(byName);
  out.failing = out.pods.filter((p) => p.level === "alert").sort((a, b) => a.system - b.system || b.restarts - a.restarts || byName(a, b));
  out.short = out.loads.filter((l) => l.level === "alert" || l.level === "warn").sort((a, b) => rank[a.level] - rank[b.level] || byName(a, b));
  out.spaces = spacesOf(out).sort((a, b) => rank[a.level] - rank[b.level] || a.system - b.system || byName(a, b));
  return out;
};

const sum = (list, key) => (list.some((x) => x[key] !== null) ? list.reduce((s, x) => s + (x[key] ?? 0), 0) : null);

// The namespaces: their workloads ready, what they use, what is wrong in them.
const spacesOf = ({ pods, loads, notes }) =>
  [...new Set([...pods, ...loads].map((x) => x.ns).filter(Boolean))].map((ns) => {
    const own = loads.filter((l) => l.ns === ns && l.desired > 0);
    const bad = pods.filter((p) => p.ns === ns && p.level === "alert");
    const late = own.filter((l) => l.level !== "ok");
    const note = notes.find((n) => n.ns === ns);
    const mine = pods.filter((p) => p.ns === ns);
    const ready = own.length ? own.filter((l) => l.level === "ok").length : mine.filter((p) => p.level === "ok").length;
    return { name: ns, system: mine.some((p) => p.system), ready, total: own.length || mine.length, cpu: sum(own, "cpu"), ram: sum(own, "ram"), level: bad.length ? "alert" : late.length || note ? "warn" : "ok", bad: bad[0] ?? null, late: late[0] ?? null, note: note ?? null };
  });

export const isToday = (at, now) => at !== null && now - at < DAY;
