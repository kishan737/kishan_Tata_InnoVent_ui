"use client";

// The SCADA view of the plant floor, drawn the way the plant is actually wired:
// - power: each rail is a busbar fed from the 400 V incomer, and every machine hangs off it on its
//   own branch, in parallel (a heavy load on one branch pulls the rail down for all of them)
// - cooling: one loop. chiller-1 (a load on Rail B) feeds a header under each rail, and a stub runs
//   to every cooled machine, whatever rail it is on, so the loop couples the rails
// - control: the PLC that runs each machine, and the PLC network they share
// Only links the plant model has are drawn. In a fault the root cause is a red square, the affected
// machines amber triangles, and the medium the fault travels through turns amber.
// A click on a machine selects it, the same as a click on the 3D floor.
const W = 1200, H = 660;
const RAIL_Y = [74, 250, 426], X0 = 320, DX = 228, BUS_X = 196, RISER_X = 1160, NET_Y = 628;
const ORDER = ["press-1", "press-2", "cnc-1", "qa-scanner-1", "conveyor-1", "compressor-1", "furnace-1", "chiller-1",
  "pack-conveyor-1", "pack-wrapper-1", "pack-labeler-1"];
const n1 = (v) => (v == null ? "—" : (Math.round(v * 10) / 10).toFixed(1));
const railLetter = (rn) => (/^psu-([a-z])$/.test(rn) ? `Rail ${rn.slice(-1).toUpperCase()}` : rn);

function Mark({ st, x, y }) {
  if (st === "hot" || st === "trip") return <rect x={x - 5} y={y - 5} width="10" height="10" className="sc-mk hot" />;
  if (st === "strained") return <path d={`M${x} ${y - 6} L${x + 6} ${y + 5} L${x - 6} ${y + 5} Z`} className="sc-mk strained" />;
  return null;
}

// The load symbol: a motor (circle with M), a heater (box with a zigzag), or a sensor/packer (box).
function Load({ kind, x, y, st }) {
  const cls = `sc-load ${st || "ok"}`;
  if (kind === "furnace") return <g className={cls}><rect x={x - 14} y={y - 11} width="28" height="22" /><path d={`M${x - 9} ${y + 4} l4 -8 l4 8 l4 -8 l4 8`} /></g>;
  if (kind === "box") return <g className={cls}><rect x={x - 13} y={y - 11} width="26" height="22" /><circle cx={x} cy={y} r="4" /></g>;
  if (kind === "chiller") return <g className={cls}><circle cx={x} cy={y} r="15" /><path d={`M${x - 7} ${y - 7} l14 14 M${x + 7} ${y - 7} l-14 14 M${x} ${y - 10} v20 M${x - 10} ${y} h20`} /></g>;
  return <g className={cls}><circle cx={x} cy={y} r="15" /><text x={x} y={y + 5} textAnchor="middle" className="sc-m">M</text></g>;
}
const kindOf = (n, d) => (d.kind === "furnace" || /^furnace/.test(n) ? "furnace" : d.kind === "chiller" || /^chiller/.test(n) ? "chiller"
  : /scanner|labeler/.test(n) ? "box" : "motor");

export default function Scada({ plant, statusOf, root, sel, onPick }) {
  if (!plant?.devices) return <div className="sc-empty">waiting for the plant feed</div>;
  const dev = plant.devices;
  const rails = Object.keys(plant.rails || {}).sort();
  const names = Object.keys(dev).sort((a, b) => ((ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99)) || a.localeCompare(b));
  const byRail = Object.fromEntries(rails.map((r) => [r, names.filter((n) => dev[n].rail === r)]));
  const pos = {};
  rails.forEach((rn, i) => byRail[rn].forEach((m, k) => { pos[m] = { x: X0 + k * DX, y: RAIL_Y[i] ?? RAIL_Y[2] }; }));
  const st = (n) => (dev[n]?.tripped ? "trip" : n === root ? "hot" : statusOf(n) || null);
  const rootRail = root ? dev[root]?.rail : null;
  const loop = plant.loop;
  const loopHot = loop && (statusOf(loop.name) || (loop.flow_nominal && loop.flow < 0.8 * loop.flow_nominal));
  const chiller = loop?.chiller?.name || names.find((n) => /^chiller/.test(n));
  const cooledRows = rails.map((rn) => byRail[rn].filter((m) => dev[m].cooled || m === chiller));
  const cellOf = {};
  Object.values(plant.cells || {}).forEach((c) => (c.machines || []).forEach((m) => { cellOf[m] = c.plc; }));
  const plcs = Object.values(plant.cells || {});
  const plcX = (k) => 300 + k * ((1030 - 300) / Math.max(plcs.length - 1, 1));
  const pick = (n) => () => onPick("asset", n);
  const lastY = RAIL_Y[Math.min(rails.length, 3) - 1];

  return (
    <svg className="scada" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Single-line diagram of the plant: power rails, coolant loop and PLCs">
      {/* incomer */}
      <text x={BUS_X} y="26" className="sc-note" textAnchor="middle">Incomer 400 V</text>
      <line x1={BUS_X} y1="34" x2={BUS_X} y2={lastY} className="sc-bus" />

      {/* coolant loop: one header per rail row, joined by a riser; stubs to each cooled machine */}
      {loop && (
        <g className={`sc-cool${loopHot ? " strained" : ""}`}>
          {cooledRows.map((row, i) => {
            if (!row.length) return null;
            const y = (RAIL_Y[i] ?? RAIL_Y[2]) + 132;
            const x1 = Math.min(...row.map((m) => pos[m].x));
            return (
              <g key={i}>
                <line x1={x1} y1={y} x2={RISER_X} y2={y} className="sc-pipe" />
                {row.map((m) => <line key={m} x1={pos[m].x} y1={pos[m].y + 64} x2={pos[m].x} y2={y} className={`sc-pipe${m === chiller ? " supply" : ""}`} />)}
              </g>
            );
          })}
          {(() => {
            const ys = cooledRows.map((row, i) => (row.length ? (RAIL_Y[i] ?? RAIL_Y[2]) + 132 : null)).filter((y) => y != null);
            return ys.length > 1 ? <line x1={RISER_X} y1={Math.min(...ys)} x2={RISER_X} y2={Math.max(...ys)} className="sc-pipe" /> : null;
          })()}
          <text x={RISER_X - 6} y={RAIL_Y[0] + 108} className="sc-lbl" textAnchor="end">Coolant loop {loop.name}</text>
          <text x={RISER_X - 6} y={RAIL_Y[0] + 125} className="sc-val" textAnchor="end">{n1(loop.flow)} L/min{loop.t_supply != null ? `, supply ${n1(loop.t_supply)} °C` : ""}</text>
        </g>
      )}

      {/* power rails and their parallel branches */}
      {rails.map((rn, i) => {
        const y = RAIL_Y[i] ?? RAIL_Y[2];
        const rail = plant.rails[rn];
        const ms = byRail[rn];
        const hot = rn === rootRail || statusOf(rn);
        const xEnd = X0 + (Math.max(ms.length, 1) - 1) * DX + 30;
        return (
          <g key={rn}>
            <line x1={BUS_X} y1={y} x2={xEnd} y2={y} className={`sc-busbar${hot ? " strained" : ""}`} />
            <circle cx={BUS_X} cy={y} r="3.5" className="sc-dot" />
            <rect x="18" y={y - 24} width="150" height="48" className={`sc-box${hot ? " strained" : ""}`} />
            <text x="28" y={y - 6} className="sc-lbl">{railLetter(rn)} <tspan className="sc-note">{rn}</tspan></text>
            <text x="28" y={y + 16} className="sc-big">{n1(rail.volts)}<tspan className="sc-u"> V</tspan></text>
            {hot && <Mark st="strained" x={154} y={y - 12} />}
            {ms.map((m) => {
              const { x } = pos[m], d = dev[m], s = st(m);
              const temp = d.temp != null;
              return (
                <g key={m} className={`sc-st ${s || "ok"}${sel === m ? " sel" : ""}`} onClick={pick(m)} role="button" tabIndex={0}
                  onKeyDown={(e) => { if (e.key === "Enter") pick(m)(); }} aria-label={`${m}, ${n1(d.amps)} amps${s === "hot" ? ", root cause" : s === "strained" ? ", affected" : ""}`}>
                  <rect x={x - 24} y={y + 8} width={DX - 16} height="104" className="sc-hit" />
                  <circle cx={x} cy={y} r="3.5" className="sc-dot" />
                  <line x1={x} y1={y} x2={x} y2={y + 33} className={`sc-branch${s === "hot" ? " hot" : ""}`} />
                  <Load kind={kindOf(m, d)} x={x} y={y + 48} st={s} />
                  <text x={x + 24} y={y + 42} className="sc-name">{m}</text>
                  <Mark st={s} x={x + 32 + m.length * 7.8} y={y + 38} />
                  <text x={x + 24} y={y + 60} className="sc-val"><tspan className="sc-big2">{n1(d.amps)}</tspan> A{temp ? `   ${n1(d.temp)} °C` : `   ${Math.round(d.throughput ?? 0)} %`}</text>
                  <text x={x + 24} y={y + 77} className={`sc-note${s === "hot" ? " red" : ""}`}>
                    {s === "hot" ? "root cause" : d.tripped ? "tripped" : d.speed_pct != null && d.speed_pct < 100 && d.kind !== "compressor" && d.kind !== "chiller" ? `held at ${Math.round(d.speed_pct)} %` : cellOf[m] || ""}
                  </text>
                  {m === chiller && <text x={x + 24} y={y + 94} className="sc-note">drives the coolant loop</text>}
                </g>
              );
            })}
          </g>
        );
      })}

      {/* control network: the PLCs, each with the machines it runs */}
      {plcs.length > 0 && (
        <g>
          <text x="28" y={NET_Y + 4} className="sc-lbl">PLC network</text>
          <line x1="300" y1={NET_Y} x2={plcX(plcs.length - 1) + 40} y2={NET_Y} className="sc-net" />
          {plcs.map((c, k) => (
            <g key={c.plc}>
              <rect x={plcX(k) - 9} y={NET_Y - 7} width="18" height="14" className={`sc-plc${c.connected === false ? " hot" : ""}`} />
              <text x={plcX(k) + 14} y={NET_Y - 3} className="sc-name sm">{c.plc}</text>
              <text x={plcX(k) + 14} y={NET_Y + 12} className="sc-note">{c.connected === false ? "link lost" : (c.machines || []).length > 2 ? `${c.machines.length} machines` : (c.machines || []).join(", ")}</text>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
