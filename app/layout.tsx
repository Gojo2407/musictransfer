import type { ReactNode } from "react";
import "./globals.css";

export const metadata = { title: "Music Tracker", description: "Synchro d'une playlist Spotify vers son miroir" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
