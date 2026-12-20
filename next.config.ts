import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Don't announce the framework in every response ("X-Powered-By").
  poweredByHeader: false,
  // Files uploaded to a job go through a Server Action: up to 4 MB each
  // (MAX_FILE_BYTES), plus the form around it. Vercel's limit is 4.5 MB.
  experimental: {
    serverActions: { bodySizeLimit: "4.5mb" },
  },
  async headers() {
    return [
      // Every page: no other site may show it in a frame (clickjacking), files
      // are never "sniffed" into another type, other sites see only our
      // address in the Referer, and no camera, microphone or location.
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      // Uploaded files set their own, stricter policy (sandbox) in
      // src/app/api/files/[id]/route.ts; this one would replace it.
      {
        source: "/((?!api/files/).*)",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'" }],
      },
    ];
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
