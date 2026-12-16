import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typedRoutes: true,
  devIndicators: false,
  experimental: {
    optimizePackageImports: ["@getpapillon/papicons", "lucide-react", "motion", "radix-ui"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  serverExternalPackages: [
    "@blockshub/pawnote-lts",
    "@blockshub/blocksdirecte",
    "skolengojs",
    "playwright-core",
  ],
};

export default nextConfig;
