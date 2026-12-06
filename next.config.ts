import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** Statically export the whole site — the GitHub Pages target. */
  output: "export",
  /** Hosted under a subpath: mahdilamb.github.io/outsavvy-explorer/ */
  basePath: "/outsavvy-explorer",
  /** No image optimizer on Pages; the cards use plain <img>. */
  images: { unoptimized: true },
};

export default nextConfig;
