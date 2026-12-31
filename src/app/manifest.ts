import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gestionale Sky Corso Mazzini",
    short_name: "Gestionale",
    start_url: "/",
    display: "standalone",
    background_color: "#f2f4f7",
    theme_color: "#14213d",
    icons: [{ src: "/apple-icon", sizes: "180x180", type: "image/png" }],
  };
}
