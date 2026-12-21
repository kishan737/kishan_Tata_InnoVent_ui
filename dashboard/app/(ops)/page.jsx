"use client";
import useConsoleData from "../lib/useConsoleData";
import TopBar, { useQuery } from "../ops/TopBar";
import Schematic from "../ops/Schematic";
import TrendChart from "../ops/TrendChart";
import ActionBox from "../ops/ActionBox";
import useTrend, { series } from "../ops/useTrend";
import { alarms, events, headline, hhmm, plantLayout, plantStatus, railName, roleOf, roles, v1 } from "../ops/model";

// Screen 1, Operations: what a plant operator watches. The SCADA overview, the open alarms, the
// verdict in one line with its action, and live trends. The step-by-step explanation is on screen 2.
const LINE_CLS = ["s1", "s2", "s3", "s4"];

export default function Operations() {
  const d = useConsoleData();
  const r = roles(d);
  const status = plantStatus(d, r);
  const rows = useTrend(d.plant, !!r.root);
  const al = alarms(d, r);
  const p = d.plant;
  const L = plantLayout(p);
  const focusRail = (r.root && p?.devices?.[r.root]?.rail) || L.rails[0] || "psu-a";
  const onRail = L.byRail[focusRail] || [];
  const cls = (name, k) => {
    const role = roleOf(name, r);
    return role === "ok" ? LINE_CLS[k % 4] : role;
  };
  const last = (key) => { const s = series(rows, key); return s.length ? v1(s[s.length - 1][1]) : null; };
  const trip = p?.devices?.[onRail.find((m) => p.devices[m].trip_c)]?.trip_c;
  const fault = status.level !== "ok";
  const q = useQuery();

  return (
    <div className="screen ops">
      <TopBar screen="ops" status={status} stale={!!d.feedErr} />

      <section className="panel overview">
        <header className="ph">
          <h2>Plant overview</h2>
          <span className="legend">
            <span><i className="k-alarm" />Alarm</span>
            <span><i className="k-warn" />Warning</span>
            <span><i className="k-ok" />Normal</span>
          </span>
        </header>
        <div className="pb"><Schematic d={d} r={r} /></div>
      </section>

      <aside className="side">
        <section className={`panel verdict ${status.level}`}>
          <header className="ph"><h2>Verdict</h2>{r.inc && <span className="meta">since {hhmm(r.inc.opened_ts)}</span>}</header>
          <div className="pb">
            {fault ? (
              <>
                <p className="vd-head">{headline(d) || status.text}</p>
                <ActionBox actions={d.actions} onChanged={d.fleetChanged} compact />
                <a className="btn wide" href={`/analysis${q}`}>See how VISR found it</a>
              </>
            ) : (
              <>
                <p className="vd-head">No fault</p>
                <p className="muted">Every machine, rail and the coolant loop are inside the range VISR learned for them.</p>
                <dl className="facts">
                  <div><dt>SCADA tags</dt><dd>{d.scada?.tags?.length ?? "—"}</dd></div>
                  <div><dt>PLCs online</dt><dd>{(d.fleet?.plcs || []).filter((c) => c.state === "RUN").length || "—"}</dd></div>
                  <div><dt>Last incident</dt><dd>{d.incident?.recent?.[0] ? `${d.incident.recent[0].origin?.asset || ""}, ${hhmm(d.incident.recent[0].opened_ts)}` : "none"}</dd></div>
                </dl>
                <a className="btn wide" href={`/analysis${q}`}>How VISR works</a>
              </>
            )}
          </div>
        </section>

        <section className="panel alarms">
          <header className="ph"><h2>Alarms</h2><span className="meta">{al.length} active</span></header>
          <div className="pb">
            {al.length === 0 && <p className="muted">No alarms</p>}
            <ul>
              {al.map((a, i) => (
                <li key={i} className={a.level}>
                  <span className="ag" aria-hidden="true" />
                  <div>
                    <b>{a.title}<span className="at">{a.ts ? hhmm(a.ts) : ""}</span></b>
                    <span>{a.text}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="panel events">
          <header className="ph"><h2>Event log</h2></header>
          <div className="pb">
            {events(d).length === 0 && <p className="muted">No events yet</p>}
            <ul>
              {events(d).map((e, i) => (
                <li key={i} className={e.level}><span className="at">{hhmm(e.ts)}</span><span>{e.text}</span></li>
              ))}
            </ul>
          </div>
        </section>
      </aside>

      <section className="trends">
        <TrendChart title="Rail voltage" unit="V" minSpan={8}
          lines={L.rails.map((rn, k) => ({ label: railName(rn), data: series(rows, `r/${rn}`), cls: rn === focusRail && fault ? "warn" : LINE_CLS[k], last: last(`r/${rn}`) }))} />
        <TrendChart title={`Current, ${railName(focusRail)}`} unit="A" minSpan={10}
          lines={onRail.map((m, k) => ({ label: m, data: series(rows, `a/${m}`), cls: cls(m, k), last: last(`a/${m}`) }))} />
        <TrendChart title={`Temperature, ${railName(focusRail)}`} unit="°C" minSpan={10}
          limit={trip ? { value: trip, label: `trip ${trip} °C` } : null}
          lines={onRail.filter((m) => p?.devices?.[m]?.temp != null).map((m, k) => ({ label: m, data: series(rows, `t/${m}`), cls: cls(m, k), last: last(`t/${m}`) }))} />
        <TrendChart title={`Coolant loop ${p?.loop?.name || ""}`} unit="L/min" minSpan={10}
          lines={[{ label: "flow", data: series(rows, "flow"), cls: p?.loop && p.loop.flow < 0.8 * (p.loop.flow_nominal || 0) ? "warn" : "s1", last: last("flow") }]} />
      </section>
    </div>
  );
}
