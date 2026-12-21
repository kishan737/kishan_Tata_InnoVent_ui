"use client";

// The SCADA view of the plant floor: the classic overview a control room shows next to the 3D hall.
// Each power rail is a line with its machines as stations, then the coolant loop and the PLC network.
// Every value is live from /api/plant. Status uses the console's glyph language (ISA-101): a filled
// circle is normal, a triangle is a warning (affected), a square is an alarm (the root cause).
// A click on a station selects the machine, the same as a click on the 3D floor.
const W = 1200, X0 = 300, DX = 240, RAIL_Y = [92, 228, 364], COOL_Y = 500, NET_Y = 600, H = 650;
const ORDER = ["press-1", "press-2", "cnc-1", "qa-scanner-1", "conveyor-1", "compressor-1", "furnace-1", "chiller-1",
  "pack-conveyor-1", "pack-wrapper-1", "pack-labeler-1"];
const n1 = (v) => (v == null ? "—" : (Math.round(v * 10) / 10).toFixed(1));

function Mark({ st, x, y, r = 9 }) {
  if (st === "hot") return <rect x={x - r} y={y - r} width={r * 2} height={r * 2} className="sc-mk hot" />;
  if (st === "strained") return <path d={`M${x} ${y - r - 2} L${x + r + 2} ${y + r} L${x - r - 2} ${y + r} Z`} className="sc-mk strained" />;
  return <circle cx={x} cy={y} r={r - 1} className={`sc-mk ${st === "trip" ? "trip" : "ok"}`} />;
}

export default function Scada({ plant, statusOf, root, sel, onPick }) {
  if (!plant?.devices) return <div className="sc-empty">waiting for the plant feed</div>;
  const dev = plant.devices;
  const rails = Object.keys(plant.rails || {}).sort();
  const names = Object.keys(dev).sort((a, b) => ((ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99)) || a.localeCompare(b));
  const byRail = Object.fromEntries(rails.map((r) => [r, names.filter((n) => dev[n].rail === r)]));
  const cooled = names.filter((n) => dev[n].cooled);
  const cells = Object.values(plant.cells || {});
  const rootRail = root ? dev[root]?.rail : null;
  const st = (n) => (dev[n]?.tripped ? "trip" : statusOf(n) || "ok");
  const pick = (n) => () => onPick("asset", n);
  const spread = (k, count) => X0 + 20 + k * ((W - X0 - 90) / Math.max(count - 1, 1));

  return (
    <svg className="scada" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="SCADA overview of the plant floor">
      <text x="30" y="34" className="sc-sec">Power</text>
      {rails.map((rn, i) => {
        const y = RAIL_Y[i] ?? RAIL_Y[2] + (i - 2) * 136;
        const rail = plant.rails[rn];
        const ms = byRail[rn];
        const hot = rn === rootRail || statusOf(rn);
        const xEnd = X0 + (Math.max(ms.length, 1) - 1) * DX + 60;
        return (
          <g key={rn}>
            <rect x="30" y={y - 30} width="190" height="60" rx="3" className={`sc-box${hot ? " strained" : ""}`} />
            <text x="44" y={y - 8} className="sc-lbl">rail {rn}</text>
            <text x="44" y={y + 20} className="sc-big">{n1(rail.volts)}<tspan className="sc-u"> V</tspan></text>
            {hot && <Mark st="strained" x={200} y={y - 13} r={6} />}
            <line x1="220" y1={y} x2={xEnd} y2={y} className={`sc-line${hot ? " strained" : ""}`} />
            {ms.map((m, k) => {
              const x = X0 + k * DX, d = dev[m], s = st(m);
              const temp = d.temp != null;
              return (
                <g key={m} className={`sc-st ${s}${sel === m ? " sel" : ""}`} onClick={pick(m)} role="button" tabIndex={0}
                  onKeyDown={(e) => { if (e.key === "Enter") pick(m)(); }} aria-label={`${m}, ${n1(d.amps)} amps`}>
                  <rect x={x - 60} y={y - 40} width="200" height="96" className="sc-hit" />
                  <text x={x} y={y - 18} className="sc-name">{m}{m === root ? "  root cause" : ""}</text>
                  <Mark st={s} x={x} y={y} />
                  <text x={x - 4} y={y + 34} className="sc-big">{n1(d.amps)}<tspan className="sc-u"> A</tspan></text>
                  <text x={x + 92} y={y + 34} className="sc-val">{temp ? `${n1(d.temp)} °C` : `${Math.round(d.throughput ?? 0)} %`}</text>
                  {d.speed_pct != null && d.speed_pct < 100 && d.kind !== "compressor" && d.kind !== "chiller" &&
                    <text x={x - 4} y={y + 52} className="sc-note">held at {Math.round(d.speed_pct)} %</text>}
                </g>
              );
            })}
          </g>
        );
      })}

      {plant.loop && (
        <g>
          <text x="30" y={COOL_Y - 46} className="sc-sec">Cooling</text>
          <rect x="30" y={COOL_Y - 30} width="190" height="60" rx="3" className="sc-box" />
          <text x="44" y={COOL_Y - 8} className="sc-lbl">loop {plant.loop.name}</text>
          <text x="44" y={COOL_Y + 20} className="sc-big">{n1(plant.loop.flow)}<tspan className="sc-u"> L/min</tspan></text>
          <line x1="220" y1={COOL_Y} x2={spread(cooled.length - 1, cooled.length) + 40} y2={COOL_Y} className="sc-line pipe" />
          {cooled.map((m, k) => {
            const x = spread(k, cooled.length), d = dev[m];
            const near = d.trip_c && d.temp >= d.trip_c - 8;
            const s = near ? "strained" : st(m);
            return (
              <g key={m} className={`sc-st ${s}${sel === m ? " sel" : ""}`} onClick={pick(m)}>
                <rect x={x - 70} y={COOL_Y - 36} width="140" height="78" className="sc-hit" />
                <text x={x} y={COOL_Y - 16} className="sc-name" textAnchor="middle">{m}</text>
                <Mark st={s} x={x} y={COOL_Y} r={7} />
                <text x={x} y={COOL_Y + 28} className="sc-val" textAnchor="middle">{n1(d.temp)} °C</text>
                <text x={x} y={COOL_Y + 45} className="sc-note" textAnchor="middle">{d.trip_c ? `trips at ${d.trip_c} °C` : "no trip"}</text>
              </g>
            );
          })}
        </g>
      )}

      {cells.length > 0 && (
        <g>
          <text x="30" y={NET_Y + 6} className="sc-sec">PLCs</text>
          <line x1="220" y1={NET_Y} x2={spread(cells.length - 1, cells.length) + 40} y2={NET_Y} className="sc-line net" />
          {cells.map((c, k) => {
            const x = spread(k, cells.length);
            return (
              <g key={c.plc}>
                <rect x={x - 7} y={NET_Y - 7} width="14" height="14" className={`sc-plc${c.connected === false ? " hot" : ""}`} />
                <text x={x} y={NET_Y - 14} className="sc-name sm" textAnchor="middle">{c.plc}</text>
                <text x={x} y={NET_Y + 26} className="sc-note" textAnchor="middle">{c.connected === false ? "link lost" : c.mode || "run"}</text>
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
}
