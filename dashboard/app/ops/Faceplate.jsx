"use client";
import Indicator from "./Indicator";
import ActionBox from "./ActionBox";
import { railName, roleOf, v1 } from "./model";
import { series } from "./useTrend";

const ROLE_WORD = { alarm: "Root cause", warn: "Affected", ok: "Normal" };

// A tiny trend for the faceplate: the last 15 minutes, with the learned normal range shaded.
function Spark({ data, band, w = 300, h = 46, cls = "" }) {
  if (data.length < 2) return <div className="fp-nodata">Collecting history…</div>;
  const ts = data.map((p) => p[0]), vs = data.map((p) => p[1]);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  if (band) { lo = Math.min(lo, band.lo); hi = Math.max(hi, band.hi); }
  if (hi - lo < 1) { hi += 0.5; lo -= 0.5; }
  const t0 = ts[0], t1 = ts[ts.length - 1] || t0 + 1;
  const x = (t) => ((t - t0) / (t1 - t0 || 1)) * w, y = (v) => 3 + (1 - (v - lo) / (hi - lo)) * (h - 6);
  return (
    <svg className={`fp-spark ${cls}`} width="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      {band && <rect x="0" width={w} y={y(band.hi)} height={Math.max(1, y(band.lo) - y(band.hi))} className="band" />}
      <polyline fill="none" points={data.map((p) => `${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ")} />
    </svg>
  );
}

// The faceplate of one machine (an ISA-101 level 3 display): what it is, where it sits, its live
// values against their normal ranges, its recent history, and the action on it when there is one.
export default function Faceplate({ name, d, r, rows, bands, auto }) {
  const dv = d.plant?.devices?.[name];
  if (!dv) return <p className="muted">Pick a machine on the drawing to see its faceplate.</p>;
  const role = roleOf(name, r);
  const rail = d.plant.rails?.[dv.rail];
  const props = (d.actions?.proposals || []).filter((p) => p.asset === name);
  const held = (d.actions?.active || []).filter((a) => a.asset === name);
  const row = (label, val, unit, ind, cls = "") => (
    <div className={`fp-row ${cls}`}>
      <span className="fp-l">{label}</span>
      <span className="fp-v">{val}<small> {unit}</small></span>
      <span className="fp-i">{ind}</span>
    </div>
  );
  return (
    <div className={`faceplate ${role}`}>
      <div className="fp-head">
        <h2>{name}</h2>
        <span className={`fp-role ${role}`}><i aria-hidden="true" />{ROLE_WORD[role]}</span>
      </div>
      <p className="fp-sub">{dv.kind || "machine"} on {railName(dv.rail)}, {dv.controller || "no PLC"}{dv.cooled ? ", cooled" : ""}{auto ? ". Shown because it is the root cause." : ""}</p>
      {row("Current", v1(dv.amps), "A", <Indicator value={dv.amps} min={0} max={Math.max(100, dv.amps * 1.2)} band={bands[`a/${name}`]} width={140} />, role === "alarm" ? "alarm" : "")}
      <Spark data={series(rows, `a/${name}`)} band={bands[`a/${name}`]} cls={role} />
      {dv.temp != null && row("Temperature", v1(dv.temp), "°C", <Indicator value={dv.temp} min={20} max={(dv.trip_c || 80) + 5} band={bands[`t/${name}`]} trip={dv.trip_c} width={140} />, dv.trip_c && dv.temp >= dv.trip_c - 10 ? "warn" : "")}
      {dv.temp != null && <Spark data={series(rows, `t/${name}`)} band={bands[`t/${name}`]} />}
      {row("Throughput", Math.round(dv.throughput ?? 0), "%", null)}
      {dv.speed_pct != null && row("Drive setpoint", Math.round(dv.speed_pct), "%", null, dv.speed_pct < 100 && dv.kind !== "compressor" && dv.kind !== "chiller" ? "warn" : "")}
      {rail && row(`${railName(dv.rail)} voltage`, v1(rail.volts), "V", <Indicator value={rail.volts} min={rail.v_src * 0.93} max={rail.v_src} band={bands[`r/${dv.rail}`]} width={140} />)}
      <p className="fp-note">Blue shading: the normal range this console saw while the plant ran without an incident.</p>
      {(props.length > 0 || held.length > 0) && (
        <div className="fp-act">
          <h3>Action</h3>
          <ActionBox actions={{ ...d.actions, proposals: props, active: held, blocked: [] }} onChanged={d.fleetChanged} />
        </div>
      )}
    </div>
  );
}
