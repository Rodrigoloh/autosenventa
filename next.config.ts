import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  // Allow isolated verification while a developer build is already running.
  distDir: process.env.DRVN_BUILD_DIR ?? ".next",
};

export default nextConfig;
