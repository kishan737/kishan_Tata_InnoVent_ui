import localFont from "next/font/local";
import "../globals.css";
import "../plain.css";   // the plain theme: the original layout without the hologram look

// Barlow (SIL Open Font License), self-hosted so the console works with no internet.
const ui = localFont({
  src: [
    { path: "../fonts/barlow-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/barlow-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/barlow-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/barlow-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-ui",
  display: "swap",
});

export default function MainLayout({ children }) {
  return <div className={`plain-root ${ui.variable}`}>{children}</div>;
}
