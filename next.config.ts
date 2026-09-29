import type { NextConfig } from "next";

/**
 * Images are pre-sized static WebP files in /public, never optimised on demand
 * (`architectureplan.md` §3). Myntra's only production flakes were cold-cache
 * timeouts in Next's image optimiser; not using it removes the failure mode.
 */
const nextConfig: NextConfig = {
  images: { unoptimized: true },
};

export default nextConfig;
