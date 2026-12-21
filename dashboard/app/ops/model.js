// The view-model shared by the Operations and Analysis screens. It reads the same snapshot as the
// classic console (lib/useConsoleData.js) and answers the questions the two screens ask:
// which machine is the root cause, which are affected, which alarms are open, and how to name things.

export const RAIL_NAME = { "psu-a": "Rail A", "psu-b": "Rail B", "psu-c": "Rail C" };
export const railName = (r) => RAIL_NAME[r] || r;

// The plant as the schematic draws it: the rails in order, then the machines on each rail in the
// order of the line. Machines the API reports that are not listed here are appended at the end of
// their rail, so a new machine (Add PLC in the classic console) still shows.
const ORDER = ["press-1", "press-2", "cnc-1", "qa-scanner-1", "conveyor-1", "compressor-1", "furnace-1", "chiller-1",
  "pack-conveyor-1", "pack-wrapper-1", "pack-labeler-1"];

export function plantLayout(plant) {
  const devices = plant?.devices || {};
  const rails = Object.keys(plant?.rails || {}).sort();
  const names = Object.keys(devices).sort((a, b) => {
    const ia = ORDER.indexOf(a), ib = ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
  const byRail = Object.fromEntries(rails.map((r) => [r, names.filter((n) => devices[n].rail === r)]));
  const cooled = names.filter((n) => devices[n].cooled);
  const plcs = Object.entries(plant?.cells || {}).map(([cell, c]) => ({ cell, ...c }));
  return { rails, byRail, cooled, plcs, names };
}

// Roles: root (the incident's driver), affected (the chain and the victims), tripped, forecast.
export function roles(d) {
  const inc = d.incident?.active || null;
  const g = d.graph || {};
  const root = inc?.driver?.asset || inc?.origin?.asset || g.root?.[0]?.pod || null;
  const affected = new Set([...(inc?.chain || []), ...(inc?.victims || []), ...(g.blast_radius || []).map((b) => b.pod)]);
  if (root) affected.delete(root);
  const tripped = new Set(inc?.tripped || []);
  const forecast = new Set([...(g.incipient || []).map((f) => f.pod), ...(inc?.cards || []).map((c) => c.pod)]);
  return { inc, root, affected, tripped, forecast, rootRail: root ? d.plant?.devices?.[root]?.rail || null : null };
}

export function roleOf(name, r) {
  if (r.tripped.has(name)) return "alarm";
  if (name === r.root) return "alarm";
  if (r.affected.has(name) || r.forecast.has(name)) return "warn";
  if (r.root && RAIL_NAME[name] && r.rootRail === name) return "warn";
  return "ok";
}

// The plant status in one line, for the top bar.
export function plantStatus(d, r) {
  const st = d.narr?.status || (r.inc ? "active" : "steady");
  if (r.root) return { level: "alarm", text: `Fault: ${r.root} is the root cause` };
  if (r.inc?.integrity?.length) return { level: "alarm", text: "Integrity alarm: a setpoint changed with no record" };
  if (r.inc?.blind) return { level: "alarm", text: "The SCADA view is blind" };
  if (r.forecast.size) return { level: "warn", text: `Early warning: ${[...r.forecast][0]} is heading for a limit` };
  if (st === "recovering") return { level: "warn", text: "Recovering" };
  return { level: "ok", text: "Plant running normally" };
}

const fmt1 = (v) => (v == null ? "—" : (Math.round(v * 10) / 10).toFixed(1));
export const v1 = fmt1;
export const hhmm = (ts) => new Date(ts * 1000).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });

// Open alarms, newest first. Each is one line a plant operator would recognise.
export function alarms(d, r) {
  const out = [];
  const p = d.plant || {};
  const dev = p.devices || {};
  const inc = r.inc;
  const at = (asset) => (inc?.origin?.asset === asset ? inc.origin.ts : inc?.opened_ts) || null;
  if (r.root) {
    const x = dev[r.root];
    const reason = inc?.origin?.asset === r.root ? inc.origin.reason : null;
    out.push({ level: "alarm", asset: r.root, title: "Root cause", text: reason || `${r.root} draws ${fmt1(x?.amps)} A`, ts: at(r.root) });
  }
  for (const n of r.tripped) out.push({ level: "alarm", asset: n, title: "Tripped", text: `${n} tripped on high temperature`, ts: inc?.opened_ts });
  // a rail is in warning when the engine puts it on the fault's path (the root's rail, or a rail in
  // the chain): the engine judges deviation from the learned baseline, not a fixed volt limit
  for (const [rn, rail] of Object.entries(p.rails || {})) {
    if (r.affected.has(rn) || (r.root && dev[r.root]?.rail === rn)) out.push({ level: "warn", asset: rn, title: "Voltage sag", text: `${railName(rn)} (${rn}) at ${fmt1(rail.volts)} V`, ts: inc?.opened_ts });
  }
  for (const n of r.affected) {
    if (!dev[n]) continue;
    out.push({ level: "warn", asset: n, title: "Affected", text: `${n} is affected by the fault on ${railName(dev[n].rail)}`, ts: inc?.opened_ts });
  }
  for (const f of d.graph?.incipient || []) {
    const s = f.eta_s != null ? ` in about ${Math.round(f.eta_s)} s` : "";
    out.push({ level: "warn", asset: f.pod, title: "Forecast", text: `${f.pod} heads for its ${f.limit ?? ""}${f.signal === "coolant_temp" ? " °C" : ""} limit${s}`, ts: null });
  }
  if (p.loop && p.loop.flow_nominal && p.loop.flow < 0.8 * p.loop.flow_nominal) {
    out.push({ level: "warn", asset: p.loop.name, title: "Low flow", text: `Coolant loop ${p.loop.name} at ${fmt1(p.loop.flow)} L/min`, ts: null });
  }
  for (const f of inc?.integrity || []) out.push({ level: "alarm", asset: f.tag, title: "Integrity", text: `${String(f.tag).split(".").slice(-2).join(".")} changed with no signed record`, ts: inc?.opened_ts });
  return out;
}

// The verdict in one sentence: the narrator's headline, else the first sentence of its text.
export function headline(d) {
  const s = d.narr?.sections;
  if (s?.headline) return s.headline;
  const t = d.narr?.text || "";
  return t.split(/(?<=\.)\s/)[0] || "";
}

// The recovery rows the API measured after an action (the "relief" rows of the audit ledger).
export function reliefs(d) {
  return (d.audit?.entries || []).filter((e) => e.verb === "relief").slice(-3).reverse();
}

// The audit ledger as plain event lines, newest first.
const scen = (id) => (/^PS\d/.test(String(id)) ? `Scenario ${String(id).slice(2)}` : id);
export function events(d, n = 6) {
  return (d.audit?.entries || []).slice(-n).reverse().map((e) => {
    const ev = e.evidence || {};
    let text;
    if (e.status === "denied") text = `${e.verb} ${scen(e.target)} refused for ${e.actor}`;
    else if (e.verb === "trigger") text = `${scen(e.target)} started`;
    else if (e.verb === "reset") text = `${scen(e.target)} reset`;
    else if (e.verb === "execute") text = `${e.target} set to ${ev.to ?? "?"} % by ${e.actor}`;
    else if (e.verb === "relief") {
      const a = ev.amps_before != null ? `${e.target} ${fmt1(ev.amps_before)} → ${fmt1(ev.amps_after)} A` : "";
      const v = ev.volts_before != null ? `${railName(ev.rail)} ${fmt1(ev.volts_before)} → ${fmt1(ev.volts_after)} V` : "";
      text = `Recovery measured: ${[a, v].filter(Boolean).join(", ")}`;
    } else if (e.verb === "restore") text = `${e.target} restored to ${ev.to ?? 100} %`;
    else if (e.verb === "fleet-create") text = `${e.target} added to the PLC fleet`;
    else text = `${e.verb} ${e.target}`;
    return { ts: e.ts, text, level: e.status === "denied" || e.verb === "unsigned" ? "alarm" : e.verb === "relief" ? "good" : "" };
  });
}

// The normal range of a signal, learned in this browser from the samples taken while no incident was
// open (the 5th to the 95th percentile, padded a little). Null until there are 10 such samples.
export function learnedBand(rows, key) {
  const xs = rows.filter((r) => r.calm && r[key] != null).map((r) => r[key]).sort((a, b) => a - b);
  if (xs.length < 10) return null;
  const q = (f) => xs[Math.min(xs.length - 1, Math.max(0, Math.round(f * (xs.length - 1))))];
  const lo = q(0.05), hi = q(0.95);
  const pad = Math.max((hi - lo) * 0.25, Math.abs((hi + lo) / 2) * 0.01, 0.2);
  return { lo: lo - pad, hi: hi + pad };
}

// The causal engine's view of every machine that moved, ranked: the root cause first, then other
// candidate causes by confidence, then the machines the engine explains as effects of a cause.
const EV_WEIGHT = { write: 1, rail: 1, loop: 1, net: 1, temporal: 1, common_mode: 1, stat: 0.5, forecast: 0.5, ebpf: 1 };
export function ranking(d, r) {
  const g = d.graph || {};
  const plantSet = d.derived?.plantSet || new Set();
  const edges = (g.edges || []).filter((e) => plantSet.has(e.src) && plantSet.has(e.dst));
  const media = d.derived?.mediaNames || new Set();
  const rows = new Map();
  const row = (name) => {
    if (!rows.has(name)) rows.set(name, { name, role: "effect", confidence: null, strength: null, share: null, onset_s: null, evidence: new Set(), effects: new Set(), causes: new Set() });
    return rows.get(name);
  };
  for (const c of g.root || []) { const x = row(c.pod); x.share = c.score; x.onset_s = c.onset_s; }
  for (const e of edges) {
    const s = row(e.src);
    s.confidence = Math.max(s.confidence ?? 0, e.confidence ?? 0);
    s.strength = Math.max(s.strength ?? 0, Math.abs(e.r ?? 0));
    (e.evidence || []).forEach((x) => s.evidence.add(x));
    if (!media.has(e.dst)) s.effects.add(e.dst);
    if (!media.has(e.dst)) row(e.dst).causes.add(e.src);
  }
  for (const n of r.affected) if (!media.has(n) && d.plant?.devices?.[n]) row(n).causes.add(r.root);
  for (const f of g.findings || []) if (plantSet.has(f.pod)) { const x = row(f.pod); if (x.onset_s == null) x.onset_s = f.onset_s; }
  const out = [...rows.values()].filter((x) => !media.has(x.name));
  for (const x of out) {
    if (x.name === r.root) x.role = "root";
    else if (x.confidence != null && x.causes.size === 0) x.role = "candidate";
    else x.role = "effect";
    x.evidenceScore = [...x.evidence].reduce((a, k) => a + (EV_WEIGHT[k] ?? 0.5), 0);
  }
  const rank = { root: 0, candidate: 1, effect: 2 };
  return out.sort((a, b) => rank[a.role] - rank[b.role] || (b.confidence ?? -1) - (a.confidence ?? -1) || a.name.localeCompare(b.name));
}
