// The root layout. Each screen brings its own styles: the new operations and analysis screens in
// app/(ops)/layout.jsx, the classic console in app/classic/layout.jsx.
export const metadata = {
  title: "VISR · Root-cause analysis",
  description: "Live root-cause analysis for the plant floor, on the edge.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
