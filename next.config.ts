import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // tornare su una pagina appena vista è immediato; ogni salvataggio svuota comunque questa memoria
  experimental: { staleTimes: { dynamic: 20 } },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ],
    }];
  },
};
export default config;
