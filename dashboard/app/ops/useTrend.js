import { useRef } from "react";
import { DEV } from "../lib/api";

// Live trend history for the Operations screen. The console polls /api/plant every 5 s, and each new
// plant snapshot adds one sample per series, so the graphs fill in from the moment the page opens
// (15 min kept). Open the console a few minutes before a demo so the graphs have history.
//
// Dev preview only: the design-review mock is a single frozen snapshot, so the dev build seeds
// 12 min of made-up history that leads into it (a fault that develops over the last 4 min when the
// mock shows an incident). The production build never seeds: it shows only what it measured.
const WINDOW_S = 15 * 60;

function keysOf(plant) {
  const k = {};
  for (const [rn, r] of Object.entries(plant?.rails || {})) k[`r/${rn}`] = r.volts;
  if (plant?.loop) { k.flow = plant.loop.flow; k.supply = plant.loop.t_supply; }
  for (const [dn, d] of Object.entries(plant?.devices || {})) { k[`a/${dn}`] = d.amps; k[`t/${dn}`] = d.temp; }
  return k;
}

// Dev seed: the value each series has before a fault, for the PS1 story of the mock.
const CALM = { "r/psu-a": 386.5, "a/press-1": 42.9, "t/press-1": 57.5, "a/cnc-1": 25.0, "a/qa-scanner-1": 6.0 };
function seed(now, plant, faulty) {
  const cur = keysOf(plant);
  const rows = [];
  const n = 144, step = 5, onset = 48;   // 12 min of samples, the fault starts 4 min ago
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5);
  for (let i = 0; i < n; i++) {
    const t = now - (n - i) * step;
    const left = n - i;                     // samples before now
    const row = { t, calm: !faulty || left > onset };
    for (const [k, v] of Object.entries(cur)) {
      if (v == null) continue;
      const calm = faulty && CALM[k] != null ? CALM[k] : v;
      const f = faulty && left <= onset ? Math.min(1, (onset - left + 6) / onset) ** 0.7 : 0;
      const base = calm + (v - calm) * f;
      const noise = k.startsWith("r/") ? 0.25 : k.startsWith("t/") ? 0.12 : k === "flow" ? 0.4 : Math.max(0.1, v * 0.006);
      const prev = rows.length ? rows[rows.length - 1][k] : null;
      const w = prev == null ? base + rnd() * noise : base + (prev - base) * 0.6 + rnd() * noise;
      row[k] = w;
    }
    rows.push(row);
  }
  return rows;
}

export default function useTrend(plant, faulty) {
  const rows = useRef([]);
  const seen = useRef(null);
  if (plant && plant !== seen.current) {
    seen.current = plant;
    const now = Date.now() / 1000;
    if (DEV && !rows.current.length) rows.current = seed(now, plant, faulty);
    rows.current.push({ t: now, calm: !faulty, ...keysOf(plant) });
    while (rows.current.length && rows.current[0].t < now - WINDOW_S) rows.current.shift();
  }
  return rows.current;
}

export const series = (rows, key) => rows.filter((r) => r[key] != null).map((r) => [r.t, r[key]]);
