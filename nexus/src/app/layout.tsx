import type { Metadata, Viewport } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "NEXUS AI",
    template: "%s · NEXUS AI",
  },
  description:
    "NEXUS AI — a private personal intelligence platform for prioritising communications, tasks and connected applications.",
  applicationName: "NEXUS AI",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#04060c" },
    { media: "(prefers-color-scheme: light)", color: "#f2f5fb" },
  ],
};

/**
 * Runs before first paint to apply the stored theme, preventing a flash of the
 * wrong palette. Dark is the default when nothing has been chosen yet.
 */
const themeBootstrap = `(function(){try{var stored=localStorage.getItem('nexus-theme');var dark=stored?stored==='dark':true;document.documentElement.classList.toggle('dark',dark);}catch(_){document.documentElement.classList.add('dark');}})();`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body className="min-h-dvh bg-canvas text-fg antialiased">{children}</body>
    </html>
  );
}
