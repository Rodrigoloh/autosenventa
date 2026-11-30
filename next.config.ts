import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow isolated verification while a developer build is already running.
  distDir: process.env.DRVN_BUILD_DIR ?? ".next",
};

export default nextConfig;
