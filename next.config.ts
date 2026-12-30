import type { NextConfig } from "next";
import { copyPdfjs } from "./scripts/pdfjs.mjs";
import { buildThmanyah } from "./scripts/thmanyah.mjs";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  env: {
    // Address of the script that registers the site's typeface, or "" to use the fallback font.
    THMANYAH_SRC: buildThmanyah(),
    // Folder with the files PDF.js loads by itself.
    PDFJS_FILES: copyPdfjs(),
    // Previews use the live database, so opening one must not count as a visit (src/lib/usage.ts).
    COUNT_USAGE: process.env.VERCEL_ENV === "preview" ? "no" : "yes",
  },
  async headers() {
    // Their addresses change with their content, so browsers can keep them.
    const headers = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
    return [{ source: "/type/:file", headers }, { source: "/pdfjs/:path*", headers }];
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
