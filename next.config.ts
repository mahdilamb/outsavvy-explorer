import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** Statically export the whole site — the GitHub Pages target. */
  output: "export",
  /** No image optimizer on Pages; the cards use plain <img>. */
  images: { unoptimized: true },
};

export default nextConfig;
