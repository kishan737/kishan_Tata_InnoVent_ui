"use client";
import { plantLayout, railName, roleOf, v1 } from "./model";

// The plant as an electrical drawing sheet: an IEC single-line diagram of the incoming feeder, the
// three rails and their loads, then the coolant loop and the PLC network. A border frame carries zone
// references (columns 1 to 8, rows A to D), so an alarm can point at a place on the sheet.
// Gray ink is normal. An abnormal item takes the alarm colour with its shape and words.
export const SHEET = { W: 1400, H: 700, M: 30 };
const RAIL_Y = [112, 258, 404], DROP_X0 = 336, DROP_DX = 282, COOL_Y = 540, NET_Y = 656;

export function zoneOf(x, y) {
  const col = Math.min(8, Math.max(1, Math.floor(x / (SHEET.W / 8)) + 1));
  const row = "ABCD"[Math.min(3, Math.max(0, Math.floor(y / (SHEET.H / 4))))];
  return `${row}${col}`;
}

// Where each machine sits on the sheet (its load symbol), for zones and for the alarm text.
export function sheetPositions(plant) {
  const L = plantLayout(plant);
  const pos = {};
  L.rails.forEach((rn, i) => {
    const y = RAIL_Y[i] ?? RAIL_Y[RAIL_Y.length - 1] + (i - RAIL_Y.length + 1) * 150;
    pos[rn] = { x: 220, y };
    L.byRail[rn].forEach((m, k) => { pos[m] = { x: DROP_X0 + k * DROP_DX, y: y + 56 }; });
  });
  return pos;
}

const Breaker = ({ x, y, v }) => (v
  ? <g className="sym"><line x1={x} y1={y - 8} x2={x} y2={y + 8} /><path d={`M${x - 5} ${y - 5} l10 10 M${x + 5} ${y - 5} l-10 10`} /></g>
  : <g className="sym"><line x1={x - 8} y1={y} x2={x + 8} y2={y} /><path d={`M${x - 5} ${y - 5} l10 10 M${x + 5} ${y - 5} l-10 10`} /></g>);

function Load({ kind, x, y, cls }) {
  if (kind === "furnace") {
    return (
      <g className={`sym load ${cls}`}>
        <rect x={x - 17} y={y - 12} width="34" height="24" />
        <path d={`M${x - 11} ${y + 8} l6 -16 M${x - 3} ${y + 8} l6 -16 M${x + 5} ${y + 8} l6 -16`} />
      </g>
    );
  }
  if (kind === "scanner" || kind === "packager-l") {
    return <g className={`sym load ${cls}`}><rect x={x - 17} y={y - 13} width="34" height="26" /><circle cx={x} cy={y} r="5" /></g>;
  }
  return (
    <g className={`sym load ${cls}`}>
      <circle cx={x} cy={y} r="17" />
      <text x={x} y={y + 6} className="sym-m" textAnchor="middle">M</text>
    </g>
  );
}
const kindOf = (n, dev) => (dev.kind === "furnace" || /^furnace/.test(n) ? "furnace" : /scanner|labeler/.test(n) ? "scanner" : "motor");

// A value in a box, the way a SCADA graphic shows a live reading.
function ValBox({ x, y, w = 78, text, unit, cls = "" }) {
  return (
    <g className={`vbox ${cls}`}>
      <rect x={x} y={y} width={w} height="24" />
      <text x={x + w - 6} y={y + 17} textAnchor="end">{text}<tspan className="vu"> {unit}</tspan></text>
    </g>
  );
}

function Mark({ level, x, y }) {
  if (level === "alarm") return <rect x={x} y={y - 11} width="12" height="12" className="mk-alarm" />;
  if (level === "warn") return <path d={`M${x + 6} ${y - 12} l7 12 h-14 z`} className="mk-warn" />;
  return null;
}

// A tiny moving indicator drawn in sheet units: track, learned normal range, trip zone, pointer.
function MiniInd({ x, y, w, value, min, max, band, trip }) {
  if (value == null) return null;
  const sx = (v) => x + Math.max(0, Math.min(1, (v - min) / (max - min))) * w;
  const lvl = trip != null && value >= trip ? "alarm" : band && (value < band.lo || value > band.hi) ? "warn" : "ok";
  return (
    <g className={`mai ${lvl}`}>
      <rect x={x} y={y} width={w} height="5" className="mai-track" />
      {band && <rect x={sx(band.lo)} y={y} width={Math.max(2, sx(band.hi) - sx(band.lo))} height="5" className="mai-band" />}
      {trip != null && <rect x={sx(trip)} y={y} width={x + w - sx(trip)} height="5" className="mai-trip" />}
      <path d={`M${sx(value)} ${y - 1} l-5 -6 h10 z`} className="mai-ptr" />
    </g>
  );
}

export default function Sld({ d, r, bands, selected, onSelect }) {
  const p = d.plant;
  const { W, H, M } = SHEET;
  if (!p?.devices) return <div className="empty-big">Waiting for the plant feed…</div>;
  const L = plantLayout(p);
  const dev = p.devices;
  const pick = (n) => (e) => { e.stopPropagation(); onSelect?.(n); };
  const key = (n) => (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect?.(n); } };

  return (
    <svg className="sheet" viewBox={`0 0 ${W + 2 * M} ${H + 2 * M}`} role="img" aria-label="Single-line diagram of the plant">
      {/* the drawing frame and its zone references */}
      <rect x="1" y="1" width={W + 2 * M - 2} height={H + 2 * M - 2} className="frame-out" />
      <rect x={M} y={M} width={W} height={H} className="frame-in" />
      {Array.from({ length: 8 }, (_, i) => (
        <g key={`c${i}`}>
          {i > 0 && <><line x1={M + (i * W) / 8} y1="1" x2={M + (i * W) / 8} y2={M} className="frame-tick" /><line x1={M + (i * W) / 8} y1={H + M} x2={M + (i * W) / 8} y2={H + 2 * M} className="frame-tick" /></>}
          <text x={M + ((i + 0.5) * W) / 8} y={M - 10} className="zone" textAnchor="middle">{i + 1}</text>
          <text x={M + ((i + 0.5) * W) / 8} y={H + M + 21} className="zone" textAnchor="middle">{i + 1}</text>
        </g>
      ))}
      {"ABCD".split("").map((l, i) => (
        <g key={l}>
          {i > 0 && <><line x1="1" y1={M + (i * H) / 4} x2={M} y2={M + (i * H) / 4} className="frame-tick" /><line x1={W + M} y1={M + (i * H) / 4} x2={W + 2 * M} y2={M + (i * H) / 4} className="frame-tick" /></>}
          <text x={M / 2} y={M + ((i + 0.5) * H) / 4 + 5} className="zone" textAnchor="middle">{l}</text>
          <text x={W + M + M / 2} y={M + ((i + 0.5) * H) / 4 + 5} className="zone" textAnchor="middle">{l}</text>
        </g>
      ))}

      <g transform={`translate(${M} ${M})`} onClick={() => onSelect?.(null)}>
        {/* incoming feeder */}
        <text x="60" y="46" className="ann" textAnchor="middle">Incoming</text>
        <text x="60" y="64" className="ann strong" textAnchor="middle">400 V</text>
        <line x1="60" y1="76" x2="60" y2={RAIL_Y[Math.min(L.rails.length, 3) - 1]} className="bus" />
        <circle cx="60" cy="76" r="3.5" className="dot" />

        {L.rails.map((rn, i) => {
          const y = RAIL_Y[i] ?? RAIL_Y[2];
          const rail = p.rails[rn];
          const ms = L.byRail[rn];
          const xEnd = DROP_X0 + (Math.max(ms.length, 1) - 1) * DROP_DX + 40;
          const lvl = roleOf(rn, r);
          return (
            <g key={rn}>
              <line x1="60" y1={y} x2="94" y2={y} className="wire" />
              <Breaker x={104} y={y} />
              <line x1="112" y1={y} x2="130" y2={y} className="wire" />
              <g className="sym psu">
                <rect x="130" y={y - 18} width="36" height="36" />
                <line x1="130" y1={y + 18} x2="166" y2={y - 18} />
                <text x="138" y={y - 5} className="sym-s">~</text>
                <text x="157" y={y + 14} className="sym-s">=</text>
              </g>
              <line x1="166" y1={y} x2="196" y2={y} className="wire" />
              <line x1="196" y1={y} x2={xEnd} y2={y} className={`busbar ${lvl}`} />
              <text x="204" y={y - 12} className="tag">{railName(rn)}<tspan className="ann"> {rn}</tspan></text>
              <Mark level={lvl === "ok" ? null : lvl} x={182} y={y - 12} />
              <ValBox x={204} y={y + 10} w={86} text={v1(rail.volts)} unit="V" cls={lvl} />
              <MiniInd x={204} y={y + 44} w={86} value={rail.volts} min={rail.v_src * 0.93} max={rail.v_src} band={bands[`r/${rn}`]} />

              {ms.map((m, k) => {
                const x = DROP_X0 + k * DROP_DX;
                const dv = dev[m];
                const role = roleOf(m, r);
                const isRoot = m === r.root;
                const sel = selected === m;
                const sy = y + 56;
                const tempTrip = dv.trip_c ?? null;
                return (
                  <g key={m} className={`ld ${role} ${sel ? "sel" : ""}`} onClick={pick(m)} onKeyDown={key(m)} tabIndex={0} role="button" aria-label={`${m}, ${v1(dv.amps)} amps${role !== "ok" ? `, ${isRoot ? "root cause" : "warning"}` : ""}`}>
                    <rect x={x - 26} y={y + 8} width={DROP_DX - 30} height="112" className="hit" />
                    <circle cx={x} cy={y} r="3.5" className="dot" />
                    <line x1={x} y1={y} x2={x} y2={y + 12} className={`wire ${role}`} />
                    <Breaker x={x} y={y + 20} v />
                    <line x1={x} y1={y + 28} x2={x} y2={sy - 17} className={`wire ${role}`} />
                    <Load kind={kindOf(m, dv)} x={x} y={sy} cls={role} />
                    <text x={x + 30} y={y + 32} className="tag">{m}</text>
                    <Mark level={isRoot ? "alarm" : role === "ok" ? null : role} x={x + 30 + m.length * 8.6 + 6} y={y + 32} />
                    {isRoot && <text x={x + 30 + m.length * 8.6 + 24} y={y + 32} className="root-lbl">Root cause</text>}
                    <ValBox x={x + 30} y={y + 42} w={82} text={v1(dv.amps)} unit="A" cls={isRoot ? "alarm" : ""} />
                    {dv.temp != null
                      ? <ValBox x={x + 118} y={y + 42} w={82} text={v1(dv.temp)} unit="°C" cls={tempTrip && dv.temp >= tempTrip - 10 ? "warn" : ""} />
                      : <ValBox x={x + 118} y={y + 42} w={82} text={String(Math.round(dv.throughput ?? dv.speed_pct ?? 0))} unit="%" />}
                    <MiniInd x={x + 30} y={y + 80} w={82} value={dv.amps} min={0} max={Math.max(100, dv.amps * 1.2)} band={bands[`a/${m}`]} />
                    {dv.temp != null && tempTrip && <MiniInd x={x + 118} y={y + 80} w={82} value={dv.temp} min={20} max={tempTrip + 5} band={bands[`t/${m}`]} trip={tempTrip} />}
                    {dv.speed_pct != null && dv.speed_pct < 100 && dv.kind !== "compressor" && dv.kind !== "chiller" &&
                      <text x={x + 30} y={y + 104} className="ann warn-t">derated to {Math.round(dv.speed_pct)} %</text>}
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* coolant loop */}
        {p.loop && (() => {
          const lp = p.loop;
          const xs = L.cooled.map((_, k) => 470 + k * ((W - 560) / Math.max(L.cooled.length - 1, 1)));
          const low = lp.flow_nominal && lp.flow < 0.8 * lp.flow_nominal;
          return (
            <g>
              <text x="40" y={COOL_Y - 48} className="sec">Coolant loop {lp.name}</text>
              <g className={`sym ${low ? "warn" : ""}`}>
                <circle cx="70" cy={COOL_Y} r="16" />
                <path d={`M60 ${COOL_Y - 9} L83 ${COOL_Y} L60 ${COOL_Y + 9}`} />
              </g>
              <text x="70" y={COOL_Y + 36} className="ann" textAnchor="middle">{lp.chiller?.name || "pump"}</text>
              <line x1="86" y1={COOL_Y} x2={xs[xs.length - 1] + 30} y2={COOL_Y} className={`pipe ${low ? "warn" : ""}`} />
              <ValBox x={110} y={COOL_Y + 12} w={104} text={v1(lp.flow)} unit="L/min" cls={low ? "warn" : ""} />
              {lp.t_supply != null && <ValBox x={222} y={COOL_Y + 12} w={86} text={v1(lp.t_supply)} unit="°C" />}
              <text x="110" y={COOL_Y - 10} className="ann">flow, supply</text>
              {L.cooled.map((m, k) => {
                const dv = dev[m];
                const role = roleOf(m, r);
                const hot = dv.trip_c && dv.temp >= dv.trip_c - 10;
                return (
                  <g key={m} className={`ld ${role} ${selected === m ? "sel" : ""}`} onClick={pick(m)}>
                    <rect x={xs[k] - 50} y={COOL_Y - 36} width="100" height="84" className="hit" />
                    <circle cx={xs[k]} cy={COOL_Y} r="7" className={`hx ${hot ? "warn" : role}`} />
                    <text x={xs[k]} y={COOL_Y - 16} className="tag sm" textAnchor="middle">{m}</text>
                    <ValBox x={xs[k] - 41} y={COOL_Y + 12} w={82} text={v1(dv.temp)} unit="°C" cls={hot ? "warn" : ""} />
                    <text x={xs[k]} y={COOL_Y + 52} className="ann" textAnchor="middle">{dv.trip_c ? `trips at ${dv.trip_c} °C` : "no trip limit"}</text>
                  </g>
                );
              })}
            </g>
          );
        })()}

        {/* control network */}
        {L.plcs.length > 0 && (() => {
          const xs = L.plcs.map((_, k) => 470 + k * ((W - 560) / Math.max(L.plcs.length - 1, 1)));
          return (
            <g>
              <text x="40" y={NET_Y - 28} className="sec">Control network</text>
              <line x1="40" y1={NET_Y} x2={xs[xs.length - 1] + 30} y2={NET_Y} className="net" />
              <text x="110" y={NET_Y + 22} className="ann">SCADA polls every PLC over S7comm and Modbus TCP</text>
              {L.plcs.map((c, k) => {
                const bad = c.connected === false;
                return (
                  <g key={c.plc} className={bad ? "alarm" : ""}>
                    <rect x={xs[k] - 18} y={NET_Y - 10} width="36" height="20" className={`plc ${bad ? "alarm" : ""}`} />
                    <text x={xs[k]} y={NET_Y + 4} className="sym-s" textAnchor="middle">PLC</text>
                    <text x={xs[k]} y={NET_Y - 18} className="tag sm" textAnchor="middle">{c.plc}</text>
                    <text x={xs[k]} y={NET_Y + 28} className="ann" textAnchor="middle">{bad ? "link lost" : `${c.machines?.length || 0} machine${c.machines?.length === 1 ? "" : "s"}, ${railName(c.rail)}`}</text>
                  </g>
                );
              })}
            </g>
          );
        })()}
      </g>
    </svg>
  );
}
