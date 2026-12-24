// Mock cluster for the screenshots and the tests: a fictional homelab of three nodes on a fixed clock (NOW), as one
// integration or the other gives it.
export const NOW = Date.parse("2026-06-23T14:22:00+02:00");
const MIN = 60000;
const iso = (ms) => new Date(ms).toISOString();
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_");

// [namespace, workload, kind, copies, node of each copy, CPU (m), RAM (MiB)]
const LOADS = [
  ["media", "photos-server", "Deployment", 2, [1, 2], 320, 2200],
  ["media", "photos-worker", "Deployment", 1, [2], 180, 1900],
  ["media", "photos-db", "StatefulSet", 1, [1], 90, 900],
  ["media", "films", "Deployment", 3, [1, 2, 3], 210, 1100],
  ["media", "music", "Deployment", 2, [1, 3], 15, 120],
  ["media", "books", "Deployment", 1, [2], 5, 80],
  ["tools", "wiki", "Deployment", 2, [3, 1], 40, 420],
  ["tools", "git", "StatefulSet", 1, [2], 90, 760],
  ["tools", "notes", "Deployment", 2, [1, 2], 20, 240],
  ["tools", "feeds", "Deployment", 1, [1], 10, 130],
  ["tools", "office", "Deployment", 2, [2, 3], 60, 620],
  ["tools", "mail", "StatefulSet", 1, [1], 20, 280],
  ["home", "zigbee", "Deployment", 1, [1], 40, 210],
  ["home", "broker", "StatefulSet", 3, [1, 2, 3], 30, 150],
  ["home", "cameras", "Deployment", 2, [2, 3], 220, 2500],
  ["home", "voice", "Deployment", 1, [2], 20, 210],
  ["monitoring", "metrics", "StatefulSet", 2, [1, 2], 110, 1300],
  ["monitoring", "charts", "Deployment", 1, [1], 30, 300],
  ["monitoring", "alerts", "StatefulSet", 2, [2, 3], 10, 160],
  ["monitoring", "agent", "DaemonSet", 3, [1, 2, 3], 30, 330],
  ["monitoring", "logs", "Deployment", 1, [3], 20, 170],
  ["network", "proxy", "Deployment", 3, [1, 2, 3], 40, 260],
  ["network", "tunnel", "Deployment", 2, [1, 3], 20, 140],
  ["kube-system", "coredns", "Deployment", 2, [1, 3], 10, 90],
  ["kube-system", "kube-proxy", "DaemonSet", 3, [1, 2, 3], 10, 120],
  ["kube-system", "network-agent", "DaemonSet", 3, [1, 2, 3], 60, 540],
  ["kube-system", "storage", "DaemonSet", 3, [1, 2, 3], 30, 310],
];
const NODES = [["node-1", 34, 58], ["node-2", 61, 91], ["node-3", 22, 47]];
const HEALTHY = [["node-1", 31, 55], ["node-2", 38, 64], ["node-3", 20, 46]];

// `state`: "bad" (two pods fail, a job failed, a node lacks memory), "ok" or "off"; `source`: "sensors" or "objects".
export const mockHass = ({ dark = false, state = "bad", source = "sensors", calls = [] } = {}) => {
  const states = {};
  const entities = {};
  const bad = state === "bad";
  const add = (entity_id, value, attributes, entity = {}) => {
    states[entity_id] = { entity_id, state: state === "off" ? "unavailable" : String(value), attributes, last_changed: iso(NOW - 60 * MIN), last_updated: iso(NOW - MIN) };
    entities[entity_id] = { entity_id, platform: "kubernetes", labels: [], ...entity };
  };
  const sensors = source === "sensors";
  const objects = (kind, ns, name, value, spec, status, created = NOW - 9000 * MIN) =>
    add(`sensor.${slug([kind, ns, name].filter(Boolean).join("_"))}`, value, { api_version: "v1", kind, metadata: { name, namespace: ns, creation_timestamp: iso(created) }, spec, status, friendly_name: name });

  (bad ? NODES : HEALTHY).forEach(([name, cpu, ram], i) => {
    const pressed = bad && i === 1;
    if (!sensors) {
      objects("Node", null, name, "KubeletReady", { unschedulable: null }, { conditions: [{ type: "MemoryPressure", status: pressed ? "True" : "False" }, { type: "Ready", status: "True", reason: "KubeletReady" }] });
      return;
    }
    const base = `homelab_${slug(name)}`;
    const on = { device_id: "homelab" };
    add(`sensor.${base}`, "Ready", { schedulable: true, friendly_name: `homelab ${name}` }, { ...on, name, translation_key: "node" });
    add(`sensor.${base}_cpu_usage_percent`, cpu, { unit_of_measurement: "%" }, { ...on, name: `${name} CPU Usage Percent`, translation_key: "node_cpu_percent" });
    add(`sensor.${base}_memory_usage_percent`, ram, { unit_of_measurement: "%" }, { ...on, name: `${name} Memory Usage Percent`, translation_key: "node_memory_percent" });
    add(`binary_sensor.${base}_memory_pressure`, pressed ? "on" : "off", { device_class: "problem" }, { ...on, name: `${name} Memory Pressure`, translation_key: "node_memory_pressure" });
  });

  for (const [ns, load, kind, copies, places, cpu, ram] of LOADS) {
    const on = { device_id: `homelab-${ns}` };
    const base = `sensor.homelab_${slug(ns)}`;
    let ready = 0;
    places.forEach((n, i) => {
      const crash = bad && load === "photos-worker";
      const image = bad && load === "wiki" && i === 0;
      if (!crash && !image) ready++;
      const name = `${load}-${crash ? "6f9d" : image ? "7c9f" : `${(ns.length * 7 + load.length * 13 + i * 5).toString(16)}b${i}`}`;
      const node = `node-${n}`;
      const created = image ? NOW - 22 * MIN : NOW - 9000 * MIN;
      const restarts = crash ? 14 : load === "films" && i === 0 ? 1 : 0;
      const waiting = crash ? "CrashLoopBackOff" : image ? "ImagePullBackOff" : null;
      if (sensors)
        add(`${base}_${slug(name)}`, image ? "Pending" : "Running", {
          namespace: ns, phase: image ? "Pending" : "Running", ready_containers: waiting ? 0 : 1, total_containers: 1, restart_count: restarts, node_name: node, creation_timestamp: iso(created), owner_name: load,
          container_waiting_reason: waiting, last_terminated_reason: crash ? "OOMKilled" : null, last_terminated_exit_code: crash ? 137 : null, pending_reason: null, problem: !!waiting, problem_reason: waiting, workload_type: "Pod",
        }, { ...on, name, translation_key: "pod" });
      else
        objects("Pod", ns, name, waiting ?? "Running", { node_name: node, containers: [{ name: load }] }, {
          phase: image ? "Pending" : "Running", conditions: [{ type: "PodScheduled", status: "True" }],
          container_statuses: [{ ready: !waiting, restart_count: restarts, state: waiting ? { waiting: { reason: waiting } } : { running: {} }, last_state: { terminated: crash ? { reason: "OOMKilled", exit_code: 137 } : null } }],
        }, created);
    });
    if (sensors) {
      const status = ready === copies ? "Ready" : ready ? "Degraded" : "Not Ready";
      if (kind === "DaemonSet") add(`${base}_${slug(load)}`, status, { namespace: ns, desired: copies, current: copies, ready, available: ready }, { ...on, name: load, translation_key: "daemonset" });
      else add(`${base}_${slug(load)}`, bad && load === "wiki" ? "Rollout Stalled" : status, { namespace: ns, replicas: copies, ready_replicas: ready, available_replicas: ready, updated_replicas: 1, rollout_reason: bad && load === "wiki" ? "ProgressDeadlineExceeded" : null }, { ...on, name: load, translation_key: "workload_status" });
      add(`${base}_${slug(load)}_cpu_usage`, cpu, { unit_of_measurement: "m" }, { ...on, name: `${load} CPU Usage`, translation_key: "workload_cpu" });
      add(`${base}_${slug(load)}_memory_usage`, ram, { unit_of_measurement: "MiB" }, { ...on, name: `${load} Memory Usage`, translation_key: "workload_memory" });
    } else if (kind === "DaemonSet") objects(kind, ns, load, ready, {}, { desired_number_scheduled: copies, number_ready: ready });
    else if (kind === "Deployment") objects(kind, ns, load, ready, { replicas: copies }, { ready_replicas: ready || null, conditions: [{ type: "Progressing", reason: bad && load === "wiki" ? "ProgressDeadlineExceeded" : "NewReplicaSetAvailable" }] });
  }
  if (sensors) {
    const alert = (key, attribute, list) => add(`sensor.homelab_${key}`, list.length, { [attribute]: list }, { device_id: "homelab", name: key, translation_key: key });
    alert("failed_jobs", "jobs", bad ? [{ name: "db-backup-29183", namespace: "tools", cronjob: "db-backup", reason: "BackoffLimitExceeded", failed_at: "2026-06-23T01:00:00+00:00" }] : []);
    alert("certificate_problems", "certificates", []);
    alert("pvc_problems", "pvcs", []);
    alert("restarting_pods", "pods", bad ? [{ name: "photos-worker-6f9d", namespace: "media", restarts: 14 }] : []);
    add("sensor.homelab_pods_count", 50, {}, { device_id: "homelab", name: "Pods Count", translation_key: "pods_count" });
  }
  const spaces = [...new Set(LOADS.map(([ns]) => ns))];
  return {
    language: "en",
    locale: { language: "en", number_format: "language", time_format: "24" },
    themes: { darkMode: dark },
    user: { is_admin: true, name: "Admin" },
    config: { components: ["kubernetes"], time_zone: "Europe/Paris" },
    states,
    entities,
    devices: sensors ? { homelab: { id: "homelab", name: "homelab" }, ...Object.fromEntries(spaces.map((ns) => [`homelab-${ns}`, { id: `homelab-${ns}`, name: `homelab: ${ns}`, via_device_id: "homelab" }])) } : {},
    calls,
    callService: async (...args) => {
      calls.push(args);
    },
    callWS: async (msg) => {
      throw { code: "unknown_command", message: `${msg.type} unknown` };
    },
  };
};
