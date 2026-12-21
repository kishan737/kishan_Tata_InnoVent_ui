import localFont from "next/font/local";
import "../ops/ops.css";

// Barlow (SIL Open Font License): a grotesque drawn after the DIN-style lettering of industrial
// signage and equipment plates. Self-hosted, so the console works with no internet.
const barlow = localFont({
  src: [
    { path: "../fonts/barlow-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/barlow-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/barlow-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/barlow-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-ui",
  display: "swap",
});

// Barlow Condensed: annotations on the drawing sheet (tags, ratings, zone references).
const cond = localFont({
  src: [
    { path: "../fonts/barlow-condensed-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/barlow-condensed-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-cond",
  display: "swap",
});

export default function OpsLayout({ children }) {
  return <div className={`ops-root ${barlow.variable} ${cond.variable}`}>{children}</div>;
}
