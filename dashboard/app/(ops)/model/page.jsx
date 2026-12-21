"use client";
import { useState } from "react";
import Shell from "../../ops/Shell";
import Faceplate from "../../ops/Faceplate";
import Floor from "../../Floor";
import useView from "../../ops/useView";
import { railName } from "../../ops/model";

// Page 2, 3D model: the same plant as a scale model of the hall, so the jury can see where the
// machines stand and how a fault on one rail reaches its neighbours. Drag to turn, right-drag to
// move, the wheel to zoom, a click to open a machine's faceplate.
export default function Model() {
  const { d, r, status, alarms, rows, bands } = useView();
  const [picked, setPicked] = useState(null);
  const [view, setViewReq] = useState({ mode: "3d", n: 0 });
  const setView = (mode) => setViewReq((v) => ({ mode, n: v.n + 1 }));
  const focus = picked || r.root || null;
  const inc = r.inc;
  const victims = (inc?.victims || []).filter((v) => d.plant?.devices?.[v]);

  return (
    <Shell page="model" status={status} alarms={alarms} stale={!!d.feedErr}>
      <main className="model">
        <section className="model-view" aria-label="3D model of the hall">
          <div className="mv-tools">
            <div className="seg" role="group" aria-label="Camera">
              <button className={view.mode === "3d" ? "on" : ""} onClick={() => setView("3d")}>3D view</button>
              <button className={view.mode === "plan" ? "on" : ""} onClick={() => setView("plan")}>Top view</button>
            </div>
            <span className="mv-help">Drag to turn, right-drag to move, scroll to zoom, click a machine</span>
            <span className="legend">
              <span><i className="k-alarm" />Root cause</span>
              <span><i className="k-warn" />Affected</span>
              <span><i className="k-ok" />Normal</span>
            </span>
          </div>
          <div className="mv-canvas">
            <Floor plant={d.plant} graph={d.graph} selected={focus} view={view} look="model"
              onPick={(kind, id) => { if (kind === "asset") setPicked(id); }} />
          </div>
        </section>

        <aside className="rail-side">
          {r.root && (
            <section className="pane spread">
              <header className="pane-h"><h2>How the fault spreads</h2></header>
              <ol className="spread-list">
                <li className="alarm"><b>{r.root}</b> draws too much current.</li>
                <li className="warn"><b>{railName(r.rootRail)}</b> sags, because every machine on it shares one supply.</li>
                {victims.length > 0 && <li className="warn"><b>{victims.join(", ")}</b> {victims.length === 1 ? "feels" : "feel"} the low voltage.</li>}
              </ol>
            </section>
          )}
          <section className="pane">
            <header className="pane-h">
              <h2>Faceplate</h2>
              {picked && <button className="linkbtn" onClick={() => setPicked(null)}>{r.root ? "Back to the root cause" : "Clear"}</button>}
            </header>
            {focus
              ? <Faceplate name={focus} d={d} r={r} rows={rows} bands={bands} auto={!picked && focus === r.root} />
              : <div className="fp-empty"><p className="fp-big">Every machine is in its normal range.</p><p className="muted">Click a machine in the model to open its faceplate.</p></div>}
          </section>
        </aside>
      </main>
    </Shell>
  );
}
