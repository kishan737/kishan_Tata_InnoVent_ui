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
  return { inc, root, affected, tripped, forecast };
}

export function roleOf(name, r) {
  if (r.tripped.has(name)) return "alarm";
  if (name === r.root) return "alarm";
  if (r.affected.has(name) || r.forecast.has(name)) return "warn";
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
  for (const [rn, rail] of Object.entries(p.rails || {})) {
    if (rail.volts != null && rail.volts < 384) out.push({ level: "warn", asset: rn, title: "Low voltage", text: `${railName(rn)} at ${fmt1(rail.volts)} V`, ts: inc?.opened_ts });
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
