"use client";
import { useState } from "react";
import Shell from "../../ops/Shell";
import ActionBox from "../../ops/ActionBox";
import useView from "../../ops/useView";
import { getJSON } from "../../lib/api";
import { events, hhmm, railName, ranking, reliefs, v1 } from "../../ops/model";

// Page 3, Causal engine: the engine's own output. Every machine that moved, ranked by how well it
// explains the others (confidence, link strength, evidence, timing), the evidence behind the
// leading cause in plain words, then the local model's verdict, the action and the measured recovery.
const EVIDENCE = [
  ["write", "Its own load moved first", "The machine's current rose before anything around it changed."],
  ["rail", "Shares a power rail", "Cause and effects hang on the same supply, so a heavy load pulls the others down."],
  ["loop", "Shares the coolant loop", "Cause and effects are cooled by the same loop."],
  ["net", "Shares a network segment", "Cause and effects talk over the same field network."],
  ["temporal", "Order in time agrees", "The cause changed before every effect, never after."],
  ["stat", "Readings move together", "The signals rise and fall together (correlation alone, the weakest kind)."],
  ["common_mode", "Whole medium moved", "Every member of the shared medium moved at once."],
  ["forecast", "Fitted temperature curve", "A curve fitted to the temperature predicts the trip."],
];
const EV_WORD = Object.fromEntries(EVIDENCE.map(([k, w]) => [k, w]));
const ROLE = { root: "Root cause", candidate: "Possible cause", effect: "Effect" };
const SECTION_ORDER = ["headline", "origin", "driver", "chain", "actions", "evidence", "forecast", "suggestion"];

function Ask() {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [a, setA] = useState(null);
  async function go(e) {
    e.preventDefault();
    if (!q.trim() || busy) return;
    setBusy(true); setA(null);
    try { setA(await getJSON(`/api/ask?q=${encodeURIComponent(q.trim())}`)); }
    catch (err) { setA({ answer: String(err.message || err) }); }
    finally { setBusy(false); }
  }
  return (
    <form className="ask" onSubmit={go}>
      <label htmlFor="ask-q">Ask the local model about this incident</label>
      <div className="row">
        <input id="ask-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Why is cnc-1 affected?" maxLength={300} />
        <button className="btn" disabled={busy || !q.trim()}>{busy ? "Thinking…" : "Ask"}</button>
      </div>
      {a && <p className="ans">{a.answer}</p>}
    </form>
  );
}

function Bar({ v, cls }) {
  if (v == null) return <span className="nil">—</span>;
  return <span className={`cbar ${cls || ""}`}><span className="trk"><i style={{ width: `${Math.round(Math.min(1, v) * 100)}%` }} /></span><b>{v.toFixed(2)}</b></span>;
}

export default function Engine() {
  const { d, r, status, alarms } = useView();
  const [pick, setPick] = useState(null);
  const [raw, setRaw] = useState(false);
  const g = d.graph || {};
  const rows = ranking(d, r);
  const sel = rows.find((x) => x.name === pick) || rows[0] || null;
  const inc = r.inc;
  const sections = d.narr?.sections || {};
  const secKeys = SECTION_ORDER.filter((k) => sections[k]);
  const aiDone = secKeys.length > 0 && d.narr?.source !== "steady";
  const rel = reliefs(d);
  const proposals = d.actions?.proposals || [];
  const held = d.actions?.active || [];
  const tags = d.scada?.tags || [];
  const plantSet = d.derived.plantSet;
  const links = (g.edges || []).filter((e) => plantSet.has(e.src) && plantSet.has(e.dst));

  const stages = [
    ["Sense", "done", `${tags.length || "—"} SCADA tags read`],
    ["Detect", rows.length ? "alarm" : "idle", rows.length ? `${rows.length} machine${rows.length === 1 ? "" : "s"} off normal` : "All in range"],
    ["Causal engine", r.root ? "done" : "idle", r.root ? `Root cause: ${r.root}` : "Watching"],
    ["AI verdict", aiDone ? "done" : "idle", aiDone ? "Explained in plain words" : "Ready"],
    ["Act", proposals.length ? "now" : held.length ? "done" : "idle", proposals.length ? "Waiting for the operator" : held.length ? "Setpoint written" : "Nothing to do"],
    ["Verify", rel.length ? "done" : held.length ? "now" : "idle", rel.length ? "Recovery measured" : held.length ? "Measuring" : "—"],
  ];

  return (
    <Shell page="engine" status={status} alarms={alarms} stale={!!d.feedErr}>
      <main className="engine">
        <ol className="pipeline" aria-label="How VISR works, step by step">
          {stages.map(([t, s, sub], i) => (
            <li key={t} className={s}><span className="pn">{i + 1}</span><b>{t}</b><span>{sub}</span></li>
          ))}
        </ol>

        <div className="eng-cols">
          <div className="eng-main">
            <section className="pane">
              <header className="pane-h">
                <h2>Possible causes, ranked</h2>
                <span className="meta">The deterministic engine&apos;s output, before any AI</span>
              </header>
              {rows.length === 0 ? (
                <div className="fp-empty">
                  <p className="fp-big">No machine is off its normal range.</p>
                  <p className="muted">When readings leave their learned range, every machine that moved is listed here. The engine ranks each one by how well its change explains the others: did it move first, does it share a rail, a coolant loop or a network with them, and do the readings agree in time.</p>
                </div>
              ) : (
                <table className="rank">
                  <thead>
                    <tr>
                      <th className="n">#</th><th>Machine</th><th>Engine verdict</th>
                      <th className="c">Confidence</th><th className="c">Link strength</th>
                      <th>Evidence</th><th className="r">Moved</th><th className="r">Explains</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((x, i) => (
                      <tr key={x.name} className={`${x.role} ${sel?.name === x.name ? "sel" : ""}`} onClick={() => setPick(x.name)}
                        tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") setPick(x.name); }} aria-selected={sel?.name === x.name}>
                        <td className="n">{i + 1}</td>
                        <td className="m"><span className={`rk ${x.role}`} aria-hidden="true" />{x.name}</td>
                        <td className="v">{x.role === "effect" && x.causes.size ? `Effect of ${[...x.causes].filter(Boolean).join(", ")}` : ROLE[x.role]}</td>
                        <td className="c"><Bar v={x.confidence} cls={x.role} /></td>
                        <td className="c"><Bar v={x.strength} /></td>
                        <td>{x.evidence.size ? [...x.evidence].map((k) => <span key={k} className="chip" title={EV_WORD[k] || k}>{EV_WORD[k] || k}</span>) : <span className="nil">none as a cause</span>}</td>
                        <td className="r">{x.onset_s != null ? `${Math.round(x.onset_s)} s ago` : "later"}</td>
                        <td className="r">{x.effects.size || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            {sel && sel.role !== "effect" && (
              <section className="pane why">
                <header className="pane-h"><h2>Why {sel.name}</h2><span className="meta">Each check the engine runs, and what it found</span></header>
                <ul className="checks">
                  {EVIDENCE.filter(([k]) => ["write", "rail", "loop", "net", "temporal", "stat"].includes(k)).map(([k, w, long]) => {
                    const on = sel.evidence.has(k);
                    return (
                      <li key={k} className={on ? "on" : "off"}>
                        <span className="ck" aria-hidden="true">{on ? <svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7" /></svg> : <svg viewBox="0 0 16 16"><path d="M4 8h8" /></svg>}</span>
                        <div><b>{w}</b><span>{on ? long : "Not found for this machine."}</span></div>
                      </li>
                    );
                  })}
                </ul>
                {sel.role === "root" && (
                  <div className="chain">
                    <span className="cn root">{sel.name}</span>
                    {d.derived.chain.map((h, i) => (
                      <span key={i} className="hop"><span className="via">through {h.medium?.replace(/^rail (psu-\w)/, (m0, rn) => `${railName(rn)} (${rn})`)}</span>{h.node && <span className="cn">{h.node}</span>}</span>
                    ))}
                    {[...sel.effects].length > 0 && <span className="hop"><span className="via">reaches</span>{[...sel.effects].map((v) => <span key={v} className="cn aff">{v}</span>)}</span>}
                  </div>
                )}
                {links.length > 0 && (
                  <>
                    <button className="btn sm rawbtn" onClick={() => setRaw((v) => !v)} aria-expanded={raw}>{raw ? "Hide" : "Show"} the raw engine output</button>
                    {raw && <pre className="raw">{JSON.stringify({ root: g.root, edges: links, blast_radius: g.blast_radius, findings: g.findings, incipient: g.incipient, meta: g.meta }, null, 2)}</pre>}
                  </>
                )}
              </section>
            )}

            {inc?.phases?.length > 0 && (
              <section className="pane">
                <header className="pane-h"><h2>Timeline</h2><span className="meta">Incident {inc.id}</span></header>
                <ol className="timeline">
                  {inc.phases.map((ph) => <li key={ph.n} className={ph.kind}><span className="at">{hhmm(ph.ts)}</span><span>{ph.text}</span></li>)}
                </ol>
              </section>
            )}
          </div>

          <aside className="eng-side">
            <section className={`pane ai ${aiDone ? "" : "idle"}`}>
              <header className="pane-h"><h2>AI verdict</h2><span className="meta">{d.narr?.source === "llm" ? `${d.narr.model || "local model"}, on the edge box` : aiDone ? "template text" : ""}</span></header>
              {aiDone ? (
                <>
                  <div className="aitext">{secKeys.map((k, i) => <p key={k} className={i === 0 ? "aihead" : ""}>{sections[k]}</p>)}</div>
                  <p className="note">The model only rewords the engine&apos;s facts. A sentence with a number that is not in the engine output is thrown away.</p>
                  <Ask />
                </>
              ) : (
                <p className="muted">When the engine names a root cause, a small language model running on the edge box explains it in plain words. It cannot change the verdict.</p>
              )}
            </section>

            <section className={`pane ${proposals.length ? "now" : ""}`}>
              <header className="pane-h"><h2>Action</h2><span className="meta">The operator confirms every write</span></header>
              <ActionBox actions={d.actions} onChanged={d.fleetChanged} />
            </section>

            <section className="pane">
              <header className="pane-h"><h2>Recovery</h2></header>
              {rel.length === 0 && <p className="muted">After an action, VISR waits a minute and measures the machine&apos;s current and the rail voltage again.</p>}
              {rel.map((e) => {
                const ev = e.evidence || {};
                return (
                  <div key={e.hash || e.ts} className="relief">
                    <b>{hhmm(e.ts)}, {ev.after_s ?? 60} s after the action</b>
                    {ev.amps_before != null && <div className="kv"><span>{e.target} current</span><span>{v1(ev.amps_before)} → <b>{v1(ev.amps_after)} A</b></span></div>}
                    {ev.volts_before != null && <div className="kv"><span>{railName(ev.rail)} voltage</span><span>{v1(ev.volts_before)} → <b>{v1(ev.volts_after)} V</b></span></div>}
                  </div>
                );
              })}
              {events(d, 4).length > 0 && <ul className="mini-log">{events(d, 4).map((e, i) => <li key={i}><span>{hhmm(e.ts)}</span>{e.text}</li>)}</ul>}
            </section>
          </aside>
        </div>
      </main>
    </Shell>
  );
}
