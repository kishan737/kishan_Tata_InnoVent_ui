"use client";
import { useEffect, useRef, useState } from "react";
import { hhmm } from "./model";

// One live trend, drawn by the console itself (no Grafana frame). Lines in the ISA-101 manner: gray
// for normal series, the alarm colour only for the series in alarm, a dashed red line for a trip
// limit. The y axis fits the data plus a margin, with an optional floor span so noise stays flat.
const L = 44, R = 10, T = 8, B = 24;

function niceStep(span) {
  const raw = span / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p;
}

// The svg is drawn at the size of its box (measured after mount), so the text never stretches.
function useBox() {
  const ref = useRef(null);
  const [box, setBox] = useState(null);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([e]) => setBox({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, box];
}

export default function TrendChart({ title, unit, lines, limit, band, minSpan = 1, note }) {
  const [ref, box] = useBox();
  const W = box?.w || 400, H = box?.h || 160;
  const pts = lines.flatMap((l) => l.data);
  const now = Date.now() / 1000;
  const t1 = pts.length ? Math.max(...pts.map((p) => p[0]), now - 1) : now;
  const t0 = t1 - 15 * 60;
  let lo = pts.length ? Math.min(...pts.map((p) => p[1])) : 0;
  let hi = pts.length ? Math.max(...pts.map((p) => p[1])) : 1;
  if (limit != null) { hi = Math.max(hi, limit.value); lo = Math.min(lo, limit.value); }
  if (band) { hi = Math.max(hi, band.hi); lo = Math.min(lo, band.lo); }
  if (hi - lo < minSpan) { const c = (hi + lo) / 2; lo = c - minSpan / 2; hi = c + minSpan / 2; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const step = niceStep(hi - lo);
  const x = (t) => L + ((t - t0) / (t1 - t0)) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const ticks = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
  const tticks = [];
  for (let t = Math.ceil(t0 / 300) * 300; t <= t1; t += 300) tticks.push(t);
  const fmt = (v) => (step < 1 ? v.toFixed(1) : Math.round(v));

  return (
    <figure className="trend">
      <figcaption>
        <b>{title}</b><span className="unit">{unit}</span>
        <span className="legend">
          {lines.map((l) => (
            <span key={l.label} className={l.cls}><i />{l.label}{l.last != null && <em>{l.last}</em>}</span>
          ))}
          {band && <span className="nb"><i />normal</span>}
          {limit && <span className="lim"><i />{limit.label}</span>}
        </span>
      </figcaption>
      <div className="tbox" ref={ref}>
      {box && <svg width={W} height={H} role="img" aria-label={`${title} over the last 15 minutes`}>
        {band && <rect x={L} width={W - L - R} y={y(band.hi)} height={Math.max(1, y(band.lo) - y(band.hi))} className="band" />}
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" />
            <text x={L - 6} y={y(v) + 4} className="ax" textAnchor="end">{fmt(v)}</text>
          </g>
        ))}
        {tticks.map((t) => <text key={t} x={x(t)} y={H - 7} className="ax" textAnchor="middle">{hhmm(t).slice(0, 5)}</text>)}
        {limit && <line x1={L} x2={W - R} y1={y(limit.value)} y2={y(limit.value)} className="limit" />}
        {lines.map((l) => (
          <polyline key={l.label} className={`ln ${l.cls}`} fill="none"
            points={l.data.filter((p) => p[0] >= t0).map((p) => `${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ")} />
        ))}
        {!pts.length && <text x={W / 2} y={H / 2} className="ax" textAnchor="middle">waiting for the first readings</text>}
      </svg>}
      </div>
      {note && <div className="tnote">{note}</div>}
    </figure>
  );
}
