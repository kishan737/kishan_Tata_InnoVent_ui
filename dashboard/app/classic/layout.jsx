import "../globals.css";
import "../scifi.css";   // the digital-twin theme layer: loaded after globals.css, overrides only what it needs
import localFont from "next/font/local";

// The classic console (the pre-redesign VISR screen), kept at /classic as a fallback.
const display = localFont({
  src: [
    { path: "../fonts/IndustryTest-Medium.otf", weight: "500", style: "normal" },
    { path: "../fonts/IndustryTest-Demi.otf", weight: "600", style: "normal" },
    { path: "../fonts/IndustryTest-Bold.otf", weight: "700", style: "normal" },
    { path: "../fonts/IndustryTest-Black.otf", weight: "800", style: "normal" },
  ],
  variable: "--font-display",
  display: "swap",
});

export default function ClassicLayout({ children }) {
  return <div className={display.variable}>{children}</div>;
}
