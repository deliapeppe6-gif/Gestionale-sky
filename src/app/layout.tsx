import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gestionale Sky Corso Mazzini",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Gestionale" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f3f4f6" }, { media: "(prefers-color-scheme: dark)", color: "#161b22" }] };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
