"use client";
import { useState } from "react";
import Glyph from "./Glyph";

// Engine: the causal engine's raw output, before the narrator words it. Every machine that moved,
// ranked: the root cause first, then any other candidate cause by confidence, then the machines the
// engine explains as effects. Confidence and link strength are the engine's own numbers. The raw JSON
// of /api/graph is one click away.
const EV = {
  write: "its own load moved first", rail: "shares a power rail", loop: "shares the coolant loop",
  net: "shares a network segment", temporal: "the order in time agrees", stat: "readings move together",
  common_mode: "the whole medium moved", forecast: "fitted temperature curve", ebpf: "kernel trace",
};

function rank(d) {
  const g = d.graph || {};
  const { plantSet, mediaNames, root } = d.derived;
  const rootName = d.incident?.active?.driver?.asset || d.incident?.active?.origin?.asset || root?.pod || null;
  const edges = (g.edges || []).filter((e) => plantSet.has(e.src) && plantSet.has(e.dst));
  const rows = new Map();
  const row = (n) => {
    if (!rows.has(n)) rows.set(n, { name: n, conf: null, r: null, ev: new Set(), effects: new Set(), causes: new Set(), onset: null });
    return rows.get(n);
  };
  for (const c of g.root || []) if (plantSet.has(c.pod)) row(c.pod).onset = c.onset_s;
  for (const e of edges) {
    const s = row(e.src);
    s.conf = Math.max(s.conf ?? 0, e.confidence ?? 0);
    s.r = Math.max(s.r ?? 0, Math.abs(e.r ?? 0));
    (e.evidence || []).forEach((x) => s.ev.add(x));
    if (!mediaNames.has(e.dst)) { s.effects.add(e.dst); row(e.dst).causes.add(e.src); }
  }
  for (const v of d.incident?.active?.victims || []) if (rootName && !mediaNames.has(v)) row(v).causes.add(rootName);
  const out = [...rows.values()].filter((x) => !mediaNames.has(x.name));
  for (const x of out) x.role = x.name === rootName ? "root" : x.conf != null && !x.causes.size ? "candidate" : "effect";
  const order = { root: 0, candidate: 1, effect: 2 };
  return out.sort((a, b) => order[a.role] - order[b.role] || (b.conf ?? -1) - (a.conf ?? -1) || a.name.localeCompare(b.name));
}

export default function Engine({ d }) {
  const [raw, setRaw] = useState(false);
  const rows = rank(d);
  const g = d.graph || {};
  if (!rows.length) {
    return (
      <div className="eng-empty">
        <p>No machine is off its normal band, so the engine has nothing to rank.</p>
        <p className="faint">When readings leave their learned band, every machine that moved is listed here, ranked by how well its change explains the others: did it move first, does it share a rail, the coolant loop or a network with them, and does the order in time agree.</p>
      </div>
    );
  }
  return (
    <div className="eng">
      <div className="eng-h">
        <span className="faint">The causal engine&apos;s output before the AI explains it. Deterministic: the same readings always give the same ranking.</span>
        <button className="btn sm" onClick={() => setRaw((v) => !v)} aria-expanded={raw}>{raw ? "hide raw json" : "raw json"}</button>
      </div>
      {raw ? (
        <pre className="eng-raw">{JSON.stringify({ root: g.root, edges: (g.edges || []).filter((e) => d.derived.plantSet.has(e.src)), blast_radius: g.blast_radius, findings: g.findings, incipient: g.incipient, meta: g.meta }, null, 2)}</pre>
      ) : (
        <table className="eng-t">
          <thead>
            <tr><th>#</th><th>machine</th><th>engine verdict</th><th>confidence</th><th>link r</th><th>evidence</th><th className="r">moved</th></tr>
          </thead>
          <tbody>
            {rows.map((x, i) => (
              <tr key={x.name} className={x.role}>
                <td className="faint">{i + 1}</td>
                <td className="m"><Glyph st={x.role === "root" ? "hot" : x.role === "effect" ? "strained" : "idle"} size={9} />{x.name}</td>
                <td>{x.role === "root" ? "root cause" : x.role === "candidate" ? "possible cause" : `effect of ${[...x.causes].filter(Boolean).join(", ") || "the root"}`}</td>
                <td>{x.conf != null ? <span className="eng-c"><span className={`meter${x.role === "root" ? " hot" : ""}`}><i style={{ width: `${Math.round(x.conf * 100)}%` }} /></span><b>{x.conf.toFixed(2)}</b></span> : <span className="faint">—</span>}</td>
                <td>{x.r != null ? x.r.toFixed(2) : <span className="faint">—</span>}</td>
                <td>{x.ev.size ? <span className="echips">{[...x.ev].map((k) => <span key={k} className="echip" title={EV[k] || k}>{EV[k] || k}</span>)}</span> : <span className="faint">not a cause</span>}</td>
                <td className="r">{x.onset != null ? `${Math.round(x.onset)} s ago` : <span className="faint">after</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
