import type { MetadataRoute } from "next";

/**
 * Installable PWA metadata. The app is server-rendered and session-authenticated;
 * a service worker is intentionally deferred until its caching rules can exclude
 * every authenticated response (Stage 10), so installing gives an app window, not
 * offline data.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NEXUS AI — Personal Intelligence",
    short_name: "NEXUS",
    description:
      "Private single-owner intelligence platform: chat, voice and authorised agent tasks over connected applications.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#04060c",
    theme_color: "#04060c",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
