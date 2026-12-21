"use client";
import { useState } from "react";
import { send } from "../lib/api";

// The recommended action and its confirmation. The API re-checks the proposal against the current
// verdict (a changed verdict answers 409), the SCADA server writes one setpoint over the PLC
// protocol, and the audit ledger records it. "held" rows can be restored to 100 %.
export default function ActionBox({ actions, onChanged, compact }) {
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const proposals = actions?.proposals || [];
  const active = actions?.active || [];
  const blocked = actions?.blocked || [];

  async function run(fn, doing, done) {
    setBusy(true); setMsg(doing);
    try { await fn(); setMsg(done); } catch (e) { setMsg(String(e.message || e)); }
    finally { setBusy(false); setConfirm(null); onChanged?.(); }
  }
  const execute = (p) => run(() => send("POST", "/api/actions/execute", { id: p.id }), "Writing the setpoint…", `Done: ${p.asset} set to ${p.to} %. VISR measures the recovery next.`);
  const restore = (a) => run(() => send("POST", "/api/actions/restore", { asset: a.asset }), `Restoring ${a.asset}…`, `${a.asset} restored to 100 %.`);

  if (!proposals.length && !active.length && !blocked.length) {
    return msg ? <p className="act-msg">{msg}</p> : <p className="muted">No action needed.</p>;
  }
  return (
    <div className="actions">
      {blocked.map((b) => (
        <div key={b.asset} className="act blocked">
          <div><b>No action through {b.plc} for {b.asset}</b><p>{b.reason}</p></div>
        </div>
      ))}
      {proposals.map((p) => (
        <div key={p.id} className="act">
          <div>
            <b>{p.verb === "derate" ? "Derate" : p.verb === "stop" ? "Stop" : p.verb} {p.asset} to {p.to} %</b>
            <p>Through {p.plc}. Expected: {p.expected}.</p>
            {confirm === p.id && !compact && (
              <p className="tag">Writes {p.tag}: {p.from} → {p.to}</p>
            )}
          </div>
          {confirm === p.id ? (
            <div className="btns">
              <button className="btn" disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
              <button className="btn cmd" disabled={busy} onClick={() => execute(p)}>{busy ? "Writing…" : "Confirm"}</button>
            </div>
          ) : (
            <button className="btn cmd" disabled={busy || actions?.write !== "enabled"} onClick={() => setConfirm(p.id)}>Execute</button>
          )}
        </div>
      ))}
      {active.map((a) => (
        <div key={a.tag} className="act held">
          <div><b>{a.asset} held at {Math.round(a.value)} %</b><p>By {a.plc}{a.signed === false ? ". No signed record for this write." : "."}</p></div>
          <button className="btn" disabled={busy} onClick={() => restore(a)}>Restore</button>
        </div>
      ))}
      {msg && <p className="act-msg">{msg}</p>}
    </div>
  );
}
