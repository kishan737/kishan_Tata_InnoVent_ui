"use client";
import { plantLayout, railName, roleOf, v1 } from "./model";

// The plant as a SCADA overview (ISA-101 style): a single-line power diagram, the coolant loop and
// the control network. Gray is normal. Colour appears only on an abnormal item: red square for an
// alarm (the root cause, a trip), amber triangle for a warning (affected, forecast).
const RAIL_Y0 = 64, RAIL_DY = 112, X0 = 372, DX = 212, BW = 190, BH = 80;

function Glyph({ level, x, y }) {
  if (level === "alarm") return <rect x={x - 6} y={y - 6} width="12" height="12" className="g-alarm" />;
  if (level === "warn") return <path d={`M${x} ${y - 7} L${x + 7} ${y + 6} L${x - 7} ${y + 6} Z`} className="g-warn" />;
  return null;
}

// A small analog indicator: the track, the trip limit, and the present value as a pointer.
function Indicator({ x, y, w, value, max, warnAt }) {
  if (value == null || !max) return null;
  const f = Math.max(0, Math.min(1, value / max));
  const level = value >= max ? "alarm" : warnAt != null && value >= warnAt ? "warn" : "ok";
  return (
    <g>
      <rect x={x} y={y} width={w} height="6" className="ind-track" />
      {warnAt != null && <rect x={x + (warnAt / max) * w} y={y} width={w - (warnAt / max) * w} height="6" className="ind-high" />}
      <rect x={x} y={y} width={f * w} height="6" className={`ind-fill ${level}`} />
      <line x1={x + w} x2={x + w} y1={y - 3} y2={y + 9} className="ind-trip" />
    </g>
  );
}

function Machine({ name, dev, role, isRoot, x, y }) {
  const derated = dev.commanded && dev.speed_pct != null && dev.speed_pct < 100 && dev.kind !== "compressor" && dev.kind !== "chiller";
  return (
    <g className={`mc ${role}`}>
      <rect x={x} y={y} width={BW} height={BH} className="mc-box" />
      {isRoot && <rect x={x} y={y} width={BW} height="22" className="mc-rootband" />}
      {isRoot
        ? <text x={x + 10} y={y + 16} className="mc-rootlbl">Root cause</text>
        : null}
      <text x={x + 10} y={y + (isRoot ? 40 : 22)} className="mc-name">{name}</text>
      {!isRoot && <Glyph level={role === "ok" ? null : role} x={x + BW - 14} y={y + 16} />}
      <text x={x + 10} y={y + (isRoot ? 64 : 52)} className="mc-val">{v1(dev.amps)}<tspan className="mc-u"> A</tspan></text>
      <text x={x + BW - 10} y={y + (isRoot ? 64 : 52)} className="mc-sub" textAnchor="end">
        {dev.temp != null ? `${v1(dev.temp)} °C` : `${Math.round(dev.throughput ?? dev.speed_pct ?? 0)} %`}
      </text>
      {!isRoot && dev.temp != null && dev.trip_c && <Indicator x={x + 10} y={y + 64} w={BW - 20} value={dev.temp} max={dev.trip_c} warnAt={dev.trip_c - 10} />}
      {!isRoot && dev.temp == null && <text x={x + 10} y={y + 72} className="mc-cap">{derated ? `derated to ${Math.round(dev.speed_pct)} %` : dev.kind === "compressor" || dev.kind === "chiller" ? "load" : "throughput"}</text>}
      {derated && dev.temp != null && !isRoot && <text x={x + BW - 10} y={y + 22} className="mc-cap" textAnchor="end">derated {Math.round(dev.speed_pct)} %</text>}
    </g>
  );
}

export default function Schematic({ d, r }) {
  const p = d.plant;
  if (!p?.devices) return <div className="empty-big">Waiting for the plant feed…</div>;
  const L = plantLayout(p);
  const dev = p.devices;
  const lastRailY = RAIL_Y0 + (L.rails.length - 1) * RAIL_DY;
  const coolY = lastRailY + 136, ctlY = coolY + 112;
  const Hh = ctlY + 58;
  const W = X0 + 4 * DX + 6;
  const rootRail = r.root ? dev[r.root]?.rail : null;

  return (
    <svg className="schem" viewBox={`0 0 ${W} ${Hh}`} role="img" aria-label="Plant overview: power rails, coolant loop and PLCs">
      {/* power: the feeder bus and the rails */}
      <text x="8" y="20" className="sec">Power distribution</text>
      <text x="72" y={RAIL_Y0 - 22} className="src-lbl" textAnchor="middle">Feeder</text>
      <text x="72" y={RAIL_Y0 - 6} className="src-v" textAnchor="middle">400 V</text>
      <line x1="72" x2="72" y1={RAIL_Y0} y2={lastRailY} className="bus" />
      {L.rails.map((rn, i) => {
        const y = RAIL_Y0 + i * RAIL_DY;
        const rail = p.rails[rn];
        const low = rail.volts != null && rail.volts < 384;
        const ms = L.byRail[rn];
        const xEnd = X0 + (Math.max(ms.length, 1) - 1) * DX + BW / 2;
        const lvl = low || rn === rootRail ? "warn" : "ok";
        return (
          <g key={rn}>
            <line x1="72" x2={xEnd} y1={y} y2={y} className={`bus ${lvl}`} />
            <rect x="110" y={y + 14} width="214" height="60" className={`rail-box ${lvl}`} />
            <text x="122" y={y + 36} className="mc-name">{railName(rn)}<tspan className="mc-cap"> {rn}</tspan></text>
            <text x="122" y={y + 62} className="mc-val">{v1(rail.volts)}<tspan className="mc-u"> V</tspan></text>
            {low && <Glyph level="warn" x={308} y={y + 30} />}
            {ms.map((m, k) => {
              const x = X0 + k * DX;
              const role = roleOf(m, r);
              return (
                <g key={m}>
                  <line x1={x + BW / 2} x2={x + BW / 2} y1={y} y2={y + 14} className={`drop ${role}`} />
                  <circle cx={x + BW / 2} cy={y} r="3.5" className={`node ${role}`} />
                  <Machine name={m} dev={dev[m]} role={role} isRoot={m === r.root} x={x} y={y + 14} />
                </g>
              );
            })}
          </g>
        );
      })}

      {/* cooling: the loop and the machines it cools */}
      {p.loop && (() => {
        const lp = p.loop;
        const low = lp.flow_nominal && lp.flow < 0.8 * lp.flow_nominal;
        const xs = L.cooled.map((_, k) => X0 + 50 + k * ((W - X0 - 140) / Math.max(L.cooled.length - 1, 1)));
        return (
          <g>
            <text x="8" y={coolY - 40} className="sec">Cooling</text>
            <rect x="110" y={coolY - 30} width="214" height="60" className={`rail-box ${low ? "warn" : "ok"}`} />
            <text x="122" y={coolY - 8} className="mc-name">Loop {lp.name}<tspan className="mc-cap"> {lp.chiller?.name || ""}</tspan></text>
            <text x="122" y={coolY + 18} className="mc-val">{v1(lp.flow)}<tspan className="mc-u"> L/min</tspan></text>
            {lp.t_supply != null && <text x="314" y={coolY + 18} className="mc-sub" textAnchor="end">{v1(lp.t_supply)} °C</text>}
            <line x1="324" x2={xs[xs.length - 1] ?? W - 20} y1={coolY} y2={coolY} className={`pipe ${low ? "warn" : ""}`} />
            {L.cooled.map((m, k) => {
              const dv = dev[m];
              const role = roleOf(m, r);
              const hot = dv.trip_c && dv.temp >= dv.trip_c - 10;
              return (
                <g key={m} className={`stop ${role}`}>
                  <circle cx={xs[k]} cy={coolY} r="6" className={`node ${hot ? "warn" : role}`} />
                  <text x={xs[k]} y={coolY - 14} className="stop-name" textAnchor="middle">{m}</text>
                  <text x={xs[k]} y={coolY + 26} className={`stop-v ${hot ? "warn" : ""}`} textAnchor="middle">{v1(dv.temp)} °C</text>
                  <Indicator x={xs[k] - 50} y={coolY + 36} w={100} value={dv.temp} max={dv.trip_c} warnAt={dv.trip_c ? dv.trip_c - 10 : null} />
                  <text x={xs[k]} y={coolY + (dv.trip_c ? 58 : 44)} className="mc-cap" textAnchor="middle">{dv.trip_c ? `trips at ${dv.trip_c} °C` : "no trip limit"}</text>
                </g>
              );
            })}
          </g>
        );
      })()}

      {/* control: the PLCs that run each cell */}
      <text x="8" y={ctlY - 34} className="sec">Control</text>
      <rect x="110" y={ctlY - 22} width="214" height="44" className="rail-box ok" />
      <text x="122" y={ctlY + 6} className="mc-name">PLC network</text>
      {L.plcs.length > 0 && (() => {
        const xs = L.plcs.map((_, k) => X0 + 50 + k * ((W - X0 - 140) / Math.max(L.plcs.length - 1, 1)));
        return (
          <g>
            <line x1="324" x2={xs[xs.length - 1]} y1={ctlY} y2={ctlY} className="net" />
            {L.plcs.map((c, k) => {
              const bad = c.connected === false;
              return (
                <g key={c.plc}>
                  <rect x={xs[k] - 7} y={ctlY - 7} width="14" height="14" className={`plc ${bad ? "alarm" : ""}`} />
                  <text x={xs[k]} y={ctlY - 14} className="stop-name" textAnchor="middle">{c.plc}</text>
                  <text x={xs[k]} y={ctlY + 26} className={`mc-cap ${bad ? "red" : ""}`} textAnchor="middle">{bad ? "link lost" : `${c.machines?.length || 0} machine${c.machines?.length === 1 ? "" : "s"}, ${railName(c.rail)}`}</text>
                </g>
              );
            })}
          </g>
        );
      })()}
    </svg>
  );
}
