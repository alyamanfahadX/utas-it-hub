import type { NextConfig } from "next";
import { buildThmanyah } from "./scripts/thmanyah.mjs";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Address of the script that registers the site's typeface, or "" to use the fallback font.
  env: { THMANYAH_SRC: buildThmanyah() },
  async headers() {
    // The file name changes with its content, so browsers can keep it.
    return [{ source: "/type/:file", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }];
  },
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
