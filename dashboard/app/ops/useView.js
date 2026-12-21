import { useMemo } from "react";
import useConsoleData from "../lib/useConsoleData";
import useTrend from "./useTrend";
import { alarms, learnedBand, plantStatus, roles } from "./model";
import { sheetPositions, zoneOf } from "./Sld";

// Everything the three pages share: the console data, the roles the engine gives each asset, the
// plant status, the alarms (with their zone on the drawing sheet), the trend history, and the
// normal ranges learned from it.
export default function useView() {
  const d = useConsoleData();
  const r = roles(d);
  const status = plantStatus(d, r);
  const rows = useTrend(d.plant, status.level !== "ok");
  const pos = useMemo(() => (d.plant ? sheetPositions(d.plant) : {}), [d.plant]);
  const al = alarms(d, r).map((a) => (pos[a.asset] ? { ...a, zone: zoneOf(pos[a.asset].x, pos[a.asset].y) } : a));
  const keys = rows.length ? Object.keys(rows[rows.length - 1]).filter((k) => k !== "t" && k !== "calm") : [];
  const bands = Object.fromEntries(keys.map((k) => [k, learnedBand(rows, k)]).filter(([, b]) => b));
  return { d, r, status, alarms: al, rows, bands };
}
