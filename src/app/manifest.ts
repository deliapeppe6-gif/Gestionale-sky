import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gestionale Sky Corso Mazzini",
    short_name: "Gestionale",
    start_url: "/?avvio=1",
    display: "standalone",
    background_color: "#f2f4f7",
    theme_color: "#f3f4f6",
    icons: [{ src: "/icona-192.png", sizes: "192x192", type: "image/png" }, { src: "/icona-512.png", sizes: "512x512", type: "image/png" }, { src: "/icona-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
  };
}
