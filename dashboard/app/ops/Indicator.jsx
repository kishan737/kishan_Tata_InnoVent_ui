"use client";

// A moving analog indicator (Hollifield, The High Performance HMI Handbook): a gray track, the normal
// range shaded light blue, the trip zone hatched, and a pointer at the present value. The pointer
// turns amber outside the normal range and red past the trip limit. Learned ranges come from
// model.learnedBand; a signal with no range yet shows the track and the pointer only.
export default function Indicator({ value, min, max, band, trip, width = 120 }) {
  if (value == null || max == null || min == null || max <= min) return null;
  const x = (v) => Math.max(0, Math.min(1, (v - min) / (max - min))) * width;
  const level = trip != null && value >= trip ? "alarm" : band && (value < band.lo || value > band.hi) ? "warn" : "ok";
  return (
    <svg className={`mai ${level}`} width={width} height="16" viewBox={`0 -1 ${width} 17`} aria-hidden="true">
      <rect x="0" y="5" width={width} height="5" className="mai-track" />
      {band && <rect x={x(band.lo)} y="5" width={Math.max(2, x(band.hi) - x(band.lo))} height="5" className="mai-band" />}
      {trip != null && <rect x={x(trip)} y="5" width={width - x(trip)} height="5" className="mai-trip" />}
      <path d={`M${x(value)} 11 l-5 5 h10 z`} className="mai-ptr" />
    </svg>
  );
}
