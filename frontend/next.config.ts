import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // lets a phone on the same Wi-Fi load the dev server via the laptop's LAN IP
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
