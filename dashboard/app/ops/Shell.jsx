"use client";
import { useEffect, useState } from "react";
import { hhmm } from "./model";

// The shell of the three pages: the title block (as on a drawing sheet: project, drawing, sheet,
// status, time) with the page tabs, and under it the alarm banner, which every control-room system
// keeps in view. The theme choice stays in this browser (visr.theme).
export function useTheme() {
  const [theme, setTheme] = useState("light");
  useEffect(() => {
    try { const t = localStorage.getItem("visr.theme"); if (t === "dark" || t === "light") setTheme(t); } catch { /* default */ }
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  const set = (t) => { setTheme(t); try { localStorage.setItem("visr.theme", t); } catch { /* not kept */ } };
  return [theme, set];
}

// The query string, so a link to another page keeps the dev review state (?mock=).
export function useQuery() {
  const [q, setQ] = useState("");
  useEffect(() => { setQ(window.location.search); }, []);
  return q;
}

function useClock() {
  const [t, setT] = useState(null);
  useEffect(() => {
    const f = () => setT(new Date().toLocaleTimeString("en-IN", { hour12: false, timeZone: "Asia/Kolkata" }));
    f();
    const i = setInterval(f, 1000);
    return () => clearInterval(i);
  }, []);
  return t;
}

const PAGES = [["plant", "/", "Plant"], ["model", "/model", "3D model"], ["engine", "/engine", "Causal engine"]];

export default function Shell({ page, status, alarms = [], stale, children }) {
  const [theme, setTheme] = useTheme();
  const q = useQuery();
  const clock = useClock();
  const shown = alarms.slice(0, 2);
  const sheet = PAGES.findIndex(([id]) => id === page) + 1;
  return (
    <div className={`shell page-${page}`}>
      <header className="tblock">
        <div className="tb-mark"><a href={`/${q}`}>VISR</a></div>
        <div className="tb-field tb-project"><span>Project</span><b>Root-cause analysis, plant floor</b></div>
        <nav className="tb-tabs" aria-label="Pages">
          {PAGES.map(([id, href, label]) => (
            <a key={id} href={`${href}${q}`} className={id === page ? "on" : ""} aria-current={id === page ? "page" : undefined}>{label}</a>
          ))}
        </nav>
        <div className={`tb-field tb-status ${status.level}`} role="status"><span>Status</span><b>{status.text}</b></div>
        <div className="tb-field"><span>Sheet</span><b>{sheet} of 3</b></div>
        <div className="tb-field tb-theme">
          <span>View</span>
          <b className="themes" role="group" aria-label="Theme">
            <button className={theme === "light" ? "on" : ""} onClick={() => setTheme("light")}>Light</button>
            <button className={theme === "dark" ? "on" : ""} onClick={() => setTheme("dark")}>Dark</button>
          </b>
        </div>
        <div className="tb-field tb-time"><span>{stale ? "Feed delayed" : "Live, IST"}</span><b>{clock}</b></div>
      </header>

      <section className={`abanner ${shown.length ? shown[0].level : "none"}`} aria-label="Alarm banner" aria-live="polite">
        <div className="ab-rows">
          {shown.length === 0 && <div className="ab-row quiet">No active alarms</div>}
          {shown.map((a, i) => (
            <div key={i} className={`ab-row ${a.level}`}>
              <span className="ab-mk" aria-hidden="true" />
              <span className="ab-t">{a.ts ? hhmm(a.ts) : "now"}</span>
              <span className="ab-tag">{a.asset}</span>
              <span className="ab-title">{a.title}</span>
              <span className="ab-text">{a.text}</span>
              {a.zone && <span className="ab-zone">zone {a.zone}</span>}
            </div>
          ))}
        </div>
        <div className="ab-side">
          <span className="ab-count">{alarms.length} active</span>
          {alarms.some((a) => a.level === "alarm") && page !== "engine" && <a className="btn sm" href={`/engine${q}`}>Open the causal engine</a>}
        </div>
      </section>

      {children}
    </div>
  );
}
