"use client";
import { useState } from "react";
import useConsoleData from "../../lib/useConsoleData";
import { getJSON } from "../../lib/api";
import TopBar from "../../ops/TopBar";
import ActionBox from "../../ops/ActionBox";
import { events, hhmm, plantStatus, railName, reliefs, roles, v1 } from "../../ops/model";

// Screen 2, Analysis: how VISR got from the readings to the action, one step at a time. Each step
// shows what that stage of the pipeline produced, in its own words. Step 3 shows the causal engine's
// output as the engine returns it, before the AI model words it.
const EVIDENCE = {
  write: "Its own load moved first",
  rail: "They share a power rail",
  loop: "They share the coolant loop",
  net: "They share the field network segment",
  temporal: "The order in time agrees",
  common_mode: "Every member of the medium moved together",
  stat: "The readings move together",
  forecast: "A fitted temperature curve",
  ebpf: "Kernel trace of the traffic",
};
const SECTION_ORDER = ["headline", "origin", "driver", "chain", "actions", "evidence", "forecast", "suggestion"];

function Step({ n, title, state, children, wide }) {
  return (
    <section className={`panel step-card ${state || ""} ${wide ? "wide" : ""}`} id={`step-${n}`}>
      <header className="ph"><span className="sn">{n}</span><h2>{title}</h2></header>
      <div className="pb">{children}</div>
    </section>
  );
}

function Ask() {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [a, setA] = useState(null);
  async function go(e) {
    e.preventDefault();
    if (!q.trim() || busy) return;
    setBusy(true); setA(null);
    try { setA(await getJSON(`/api/ask?q=${encodeURIComponent(q.trim())}`)); }
    catch (err) { setA({ answer: String(err.message || err), source: "error" }); }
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

export default function Analysis() {
  const d = useConsoleData();
  const r = roles(d);
  const status = plantStatus(d, r);
  const [raw, setRaw] = useState(false);
  const g = d.graph || {};
  const inc = r.inc;
  const live = !!(r.root || inc || (g.incipient || []).length);
  const plantSet = d.derived.plantSet;
  const links = (g.edges || []).filter((e) => plantSet.has(e.src) && plantSet.has(e.dst))
    .sort((a, b) => (b.confidence ?? Math.abs(b.r || 0)) - (a.confidence ?? Math.abs(a.r || 0)));
  const cands = g.root || [];
  const tags = d.scada?.tags || [];
  const good = tags.filter((t) => t.quality === "GOOD").length;
  const plcs = d.fleet?.plcs || [];
  const sections = d.narr?.sections || {};
  const secKeys = SECTION_ORDER.filter((k) => sections[k]);
  const rel = reliefs(d);
  const held = d.actions?.active || [];
  const proposals = d.actions?.proposals || [];
  const evUsed = [...new Set(links.flatMap((e) => e.evidence || []))];

  // the state of each step: done (it produced something), now (the operator's turn), idle
  const st = {
    detect: live ? "alarm" : "idle",
    engine: r.root ? "done" : "idle",
    ai: secKeys.length && d.narr?.source !== "steady" ? "done" : "idle",
    act: proposals.length ? "now" : held.length ? "done" : "idle",
    verify: rel.length ? "done" : held.length ? "now" : "idle",
  };

  return (
    <div className="screen analysis">
      <TopBar screen="analysis" status={status} stale={!!d.feedErr} />

      <nav className="steps" aria-label="How VISR works">
        {[["1", "Sense", "done", `${tags.length || "—"} SCADA tags`], ["2", "Detect", st.detect, live ? "Off its normal band" : "All in normal band"],
          ["3", "Causal engine", st.engine, r.root ? `Root: ${r.root}` : "Standing by"], ["4", "AI verdict", st.ai, st.ai === "done" ? "In plain words" : "Ready"],
          ["5", "Act through PLC", st.act, proposals.length ? "Waiting for operator" : held.length ? "Action held" : "Nothing to do"],
          ["6", "Verify", st.verify, rel.length ? "Recovery measured" : held.length ? "Measuring" : "—"]].map(([n, t, s, sub]) => (
          <a key={n} href={`#step-${n}`} className={`st ${s}`}><span className="n">{n}</span><b>{t}</b><span className="sub">{sub}</span></a>
        ))}
      </nav>

      <div className="acols">
        <div className="acol">
          <Step n="1" title="Sense: read the plant" state="done">
            <p>VISR reads every SCADA tag from the PLCs, the way a control room does. Nothing is installed on the machines.</p>
            <dl className="facts two">
              <div><dt>SCADA tags</dt><dd>{tags.length || "—"}</dd></div>
              <div><dt>Good quality</dt><dd>{tags.length ? `${good} of ${tags.length}` : "—"}</dd></div>
              <div><dt>PLCs online</dt><dd>{plcs.filter((c) => c.state === "RUN").length} of {plcs.length || "—"}</dd></div>
              <div><dt>Historian</dt><dd>{d.scada?.historian?.rows_per_s ? `${v1(d.scada.historian.rows_per_s)} rows/s` : "—"}</dd></div>
            </dl>
            <p className="small">Protocols: {[...new Set(plcs.map((c) => c.protocol?.kind).filter(Boolean))].join(", ") || "—"}. Every reading is checked against a band learned from normal running.</p>
          </Step>

          <Step n="2" title="Detect: what changed" state={st.detect}>
            {!live && <p>Every machine, rail and the coolant loop are inside their learned bands. Nothing to explain.</p>}
            {inc?.origin && <p className="lead red">{inc.origin.reason}.</p>}
            {(g.incipient || []).map((f) => (
              <p key={f.pod} className="lead warn">{f.pod} heads for its {f.limit} limit{f.eta_s != null ? ` in about ${Math.round(f.eta_s)} s` : ""} ({v1(f.value)} now).</p>
            ))}
            {inc?.phases?.length > 0 && (
              <>
                <h3>Timeline</h3>
                <ol className="timeline">
                  {inc.phases.map((ph) => <li key={ph.n} className={ph.kind}><span className="at">{hhmm(ph.ts)}</span><span>{ph.text}</span></li>)}
                </ol>
              </>
            )}
          </Step>
        </div>

        <Step n="3" title="Causal engine: find the root cause" state={st.engine} wide>
          <p className="small">The raw output of the deterministic engine, before any AI. It tests which machine's change explains the others,
            using what they share (a power rail, the coolant loop, a network segment) and the order in time.</p>
          {!r.root && <p className="lead">No root cause open. The engine has {g.meta?.accepted_edges ?? 0} accepted causal links right now.</p>}
          {cands.length > 0 && (
            <>
              <h3>Root cause candidates</h3>
              <table className="tbl">
                <thead><tr><th>Machine</th><th className="bar"></th><th className="num" title="The root's share of all candidate scores">Share</th><th className="num">Started</th></tr></thead>
                <tbody>
                  {cands.map((c, i) => (
                    <tr key={c.pod} className={i === 0 ? "top" : ""}>
                      <td>{c.pod}</td>
                      <td className="bar"><span className="track"><i style={{ width: `${Math.round(Math.min(1, c.score) * 100)}%` }} /></span></td>
                      <td className="num">{c.score?.toFixed(2)}</td>
                      <td className="num">{c.onset_s != null ? `${Math.round(c.onset_s)} s ago` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {links.length > 0 && (
            <>
              <h3>Causal links</h3>
              <table className="tbl">
                <thead><tr><th>Cause</th><th>Effect</th><th>Signal</th><th>Evidence</th><th className="num">Link r</th><th className="num">Confidence</th></tr></thead>
                <tbody>
                  {links.map((e, i) => (
                    <tr key={i} className={e.src === r.root && i === 0 ? "top" : ""}>
                      <td>{e.src}</td><td>{railName(e.dst)}</td>
                      <td>{(e.signal || "").replace(/_/g, " ")}</td>
                      <td>{(e.evidence || []).map((x) => <span key={x} className="chip" title={EVIDENCE[x] || x}>{x}</span>)}</td>
                      <td className="num">{e.r?.toFixed(2)}</td>
                      <td className="num">{e.confidence?.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <ul className="evlist">
                {evUsed.map((x) => <li key={x}><span className="chip">{x}</span>{EVIDENCE[x] || x}</li>)}
              </ul>
            </>
          )}
          {r.root && (
            <>
              <h3>Chain</h3>
              <div className="chain">
                <span className="cn root">{r.root}</span>
                {d.derived.chain.map((h, i) => (
                  <span key={i} className="hop">
                    <span className="via">via {h.medium}</span>
                    {h.node && <span className="cn">{h.node}</span>}
                  </span>
                ))}
                {(inc?.victims || []).length > 0 && (
                  <span className="hop"><span className="via">reaches</span>{inc.victims.map((v) => <span key={v} className="cn aff">{v}</span>)}</span>
                )}
              </div>
            </>
          )}
          <button className="btn rawbtn" onClick={() => setRaw((x) => !x)} aria-expanded={raw}>{raw ? "Hide" : "Show"} the engine's raw JSON</button>
          {raw && <pre className="raw">{JSON.stringify({ root: g.root, edges: links, blast_radius: g.blast_radius, findings: g.findings, incipient: g.incipient, meta: g.meta }, null, 2)}</pre>}
        </Step>

        <div className="acol">
          <Step n="4" title="AI verdict: explain it" state={st.ai}>
            {st.ai === "done" ? (
              <>
                <div className="aitext">
                  {secKeys.map((k, i) => <p key={k} className={i === 0 ? "aihead" : ""}>{sections[k]}</p>)}
                </div>
                <p className="small">
                  {d.narr?.source === "llm" ? `Written by ${d.narr.model || "the local model"}, running on the edge box. ` : d.narr?.source === "mixed" ? "Partly written by the local model. " : "Template text: the model was not reachable. "}
                  The model only rewords the engine's facts. A sentence with a number that is not in the engine output is rejected.
                </p>
                <Ask />
              </>
            ) : (
              <p>When the engine finds a root cause, a small language model running on the edge box explains it in plain words for the operator. It cannot change the verdict.</p>
            )}
          </Step>

          <Step n="5" title="Act through the PLC" state={st.act}>
            <ActionBox actions={d.actions} onChanged={d.fleetChanged} />
            <p className="small">The operator confirms every write. SCADA writes one bounded setpoint over the PLC protocol, and the signed audit ledger records it with the evidence it cites.</p>
          </Step>

          <Step n="6" title="Verify the recovery" state={st.verify}>
            {rel.length === 0 && <p>After an action, VISR measures the machine's current and the rail voltage again and records the change.</p>}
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
            {events(d, 4).length > 0 && (
              <ul className="mini-log">{events(d, 4).map((e, i) => <li key={i}><span className="at">{hhmm(e.ts)}</span>{e.text}</li>)}</ul>
            )}
          </Step>
        </div>
      </div>
    </div>
  );
}
