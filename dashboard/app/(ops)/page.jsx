"use client";
import { useState } from "react";
import Shell from "../ops/Shell";
import Sld from "../ops/Sld";
import Faceplate from "../ops/Faceplate";
import TrendChart from "../ops/TrendChart";
import useView from "../ops/useView";
import { series } from "../ops/useTrend";
import { events, hhmm, plantLayout, railName, roleOf, v1 } from "../ops/model";

// Page 1, Plant: the SCADA overview. The single-line diagram drawn as a drawing sheet, the faceplate
// of the machine in focus (the root cause, or the one the operator picked), and embedded trends.
const LINE_CLS = ["s1", "s2", "s3", "s4"];

export default function Plant() {
  const { d, r, status, alarms, rows, bands } = useView();
  const [picked, setPicked] = useState(null);
  const p = d.plant;
  const L = plantLayout(p);
  const focus = picked || r.root || null;
  const focusRail = (focus && p?.devices?.[focus]?.rail) || r.rootRail || L.rails[0] || "psu-a";
  const onRail = L.byRail[focusRail] || [];
  const cls = (name, k) => { const role = roleOf(name, r); return role === "ok" ? LINE_CLS[k % 4] : role; };
  const last = (key) => { const s = series(rows, key); return s.length ? v1(s[s.length - 1][1]) : null; };
  const trip = p?.devices?.[onRail.find((m) => p.devices[m].trip_c)]?.trip_c;
  const ev = events(d, 5);

  return (
    <Shell page="plant" status={status} alarms={alarms} stale={!!d.feedErr}>
      <main className="plant">
        <section className="sheet-wrap" aria-label="Single-line diagram">
          <Sld d={d} r={r} bands={bands} selected={focus} onSelect={setPicked} />
        </section>

        <aside className="rail-side">
          <section className="pane">
            <header className="pane-h">
              <h2>Faceplate</h2>
              {picked && <button className="linkbtn" onClick={() => setPicked(null)}>{r.root ? "Back to the root cause" : "Clear"}</button>}
            </header>
            {focus
              ? <Faceplate name={focus} d={d} r={r} rows={rows} bands={bands} auto={!picked && focus === r.root} />
              : (
                <div className="fp-empty">
                  <p className="fp-big">Every machine is in its normal range.</p>
                  <p className="muted">Pick a machine on the drawing to open its faceplate. When the causal engine names a root cause, its faceplate opens here by itself.</p>
                </div>
              )}
          </section>
          <section className="pane log">
            <header className="pane-h"><h2>Event log</h2></header>
            {ev.length === 0 && <p className="muted">No events yet</p>}
            <ul>{ev.map((e, i) => <li key={i} className={e.level}><span>{hhmm(e.ts)}</span>{e.text}</li>)}</ul>
          </section>
        </aside>

        <section className="trends" aria-label="Trends, last 15 minutes">
          <TrendChart title="Rail voltage" unit="V" minSpan={8} band={bands[`r/${focusRail}`]}
            lines={L.rails.map((rn, k) => ({ label: railName(rn), data: series(rows, `r/${rn}`), cls: roleOf(rn, r) === "ok" ? LINE_CLS[k] : "warn", last: last(`r/${rn}`) }))} />
          <TrendChart title={`Current on ${railName(focusRail)}`} unit="A" minSpan={10} band={focus ? bands[`a/${focus}`] : null}
            lines={onRail.map((m, k) => ({ label: m, data: series(rows, `a/${m}`), cls: cls(m, k), last: last(`a/${m}`) }))} />
          <TrendChart title={`Temperature on ${railName(focusRail)}`} unit="°C" minSpan={10}
            limit={trip ? { value: trip, label: `trip ${trip} °C` } : null}
            lines={onRail.filter((m) => p?.devices?.[m]?.temp != null).map((m, k) => ({ label: m, data: series(rows, `t/${m}`), cls: cls(m, k), last: last(`t/${m}`) }))} />
          <TrendChart title={`Coolant flow, ${p?.loop?.name || "loop"}`} unit="L/min" minSpan={10} band={bands.flow}
            lines={[{ label: "flow", data: series(rows, "flow"), cls: "s1", last: last("flow") }]} />
        </section>
      </main>
    </Shell>
  );
}
