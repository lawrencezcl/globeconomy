import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  // Next 16 blocks cross-origin / mismatched host hydration in dev unless listed.
  // Allow both localhost and 127.0.0.1 so preview + publish screenshots hydrate.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // Keep MVP stable; Cache Components can be re-enabled once data layer lands.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
