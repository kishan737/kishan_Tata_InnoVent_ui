"use client";
import { useEffect, useState } from "react";
import Boot from "./Boot";
import Console from "./Console";
import useConsoleData from "./lib/useConsoleData";
import { getJSON } from "./lib/api";

// VISR operator console. The Boot overlay runs its real self-check on every full load (2D-1),
// and the console renders under it, so the data is ready when the operator enters.
export default function Page() {
  const d = useConsoleData();
  const [booting, setBooting] = useState(true);
  // Light or dark: the operator's choice stays in this browser (visr.theme). Dark is the default.
  const [theme, setThemeState] = useState("dark");
  useEffect(() => { try { const t = localStorage.getItem("visr.theme"); if (t === "light" || t === "dark") setThemeState(t); } catch { /* default */ } }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  const setTheme = (t) => { setThemeState(t); try { localStorage.setItem("visr.theme", t); } catch { /* not kept */ } };
  return (
    <>
      {booting && <Boot getJSON={getJSON} onDone={() => setBooting(false)} />}
      <Console d={d} look={theme === "dark" ? "dark" : "light"} theme={{ theme, setTheme }} />
    </>
  );
}
