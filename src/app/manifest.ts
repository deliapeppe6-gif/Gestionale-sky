import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gestionale Sky Corso Mazzini",
    short_name: "Gestionale",
    start_url: "/?avvio=1",
    display: "standalone",
    background_color: "#f2f4f7",
    theme_color: "#f3f4f6",
    icons: [{ src: "/apple-icon", sizes: "180x180", type: "image/png" }],
  };
}
