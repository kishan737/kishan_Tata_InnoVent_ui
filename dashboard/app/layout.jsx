import "./globals.css";
import "./win.css";   // the classic Windows engineering-tool theme: loaded after globals.css, in place of the dark scifi.css
import localFont from "next/font/local";

// The interface face is Segoe UI, the Windows system font. Noto Sans (SIL Open Font License) is
// self-hosted as the fallback for machines without Segoe UI, so the static export needs no CDN.
const ui = localFont({
  src: [
    { path: "./fonts/noto-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/noto-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-ui",
  display: "swap",
});

export const metadata = {
  title: "VISR · Root-cause analysis",
  description: "Causal root-cause analysis for a plant floor, on a single-node industrial edge box.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={ui.variable}>
      <body>{children}</body>
    </html>
  );
}
