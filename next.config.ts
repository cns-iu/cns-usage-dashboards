import type { NextConfig } from "next";

// GitHub Pages serves project sites from /<repo>, so the base path is set at
// build time (see .github/workflows/deploy.yml). Leave unset for local dev.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
