"use client";
import { useEffect, useState } from "react";

// The bar at the top of both screens: the product, the two screens, the plant status, the theme and
// the clock. The theme choice stays in this browser (visr.theme).
export function useTheme() {
  const [theme, setTheme] = useState("light");
  useEffect(() => {
    try { const t = localStorage.getItem("visr.theme"); if (t === "dark" || t === "light") setTheme(t); } catch { /* default */ }
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  const set = (t) => { setTheme(t); try { localStorage.setItem("visr.theme", t); } catch { /* not kept */ } };
  return [theme, set];
}

// The query string, so a link to the other screen keeps the dev review state (?mock=).
export function useQuery() {
  const [q, setQ] = useState("");
  useEffect(() => { setQ(window.location.search); }, []);
  return q;
}

function Clock() {
  const [t, setT] = useState(null);
  useEffect(() => {
    const f = () => setT(new Date().toLocaleTimeString("en-IN", { hour12: false, timeZone: "Asia/Kolkata" }));
    f();
    const i = setInterval(f, 1000);
    return () => clearInterval(i);
  }, []);
  return <span className="clock">{t}</span>;
}

export default function TopBar({ screen, status, stale }) {
  const [theme, setTheme] = useTheme();
  const q = useQuery();
  return (
    <header className="topbar">
      <a className="brand" href={`/${q}`}>VISR</a>
      <nav className="screens" aria-label="Screens">
        <a href={`/${q}`} className={screen === "ops" ? "on" : ""} aria-current={screen === "ops" ? "page" : undefined}>Operations</a>
        <a href={`/analysis${q}`} className={screen === "analysis" ? "on" : ""} aria-current={screen === "analysis" ? "page" : undefined}>Analysis</a>
      </nav>
      <div className={`status ${status.level}`} role="status">
        <span className="dot" />{status.text}
      </div>
      <div className="right">
        {stale && <span className="stale">Feed delayed</span>}
        <span className="themes" role="group" aria-label="Theme">
          <button className={theme === "light" ? "on" : ""} onClick={() => setTheme("light")}>Light</button>
          <button className={theme === "dark" ? "on" : ""} onClick={() => setTheme("dark")}>Dark</button>
        </span>
        <Clock />
      </div>
    </header>
  );
}
