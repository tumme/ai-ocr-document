import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "@napi-rs/canvas",
    "sharp",
    "tesseract.js",
  ],
};

export default nextConfig;
