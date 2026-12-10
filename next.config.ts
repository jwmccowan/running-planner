import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Memoises components and hooks at build time, so code is written without useMemo, useCallback or memo
  // (REACT.md, Performance). A component that breaks the Rules of React is left as written
  reactCompiler: true,
  // No page is meant to be shown inside another site's frame. Refusing it stops a site laying the consent page's
  // Allow under a button of its own (clickjacking); frame-ancestors for current browsers, X-Frame-Options for older
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
