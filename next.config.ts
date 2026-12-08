import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  async rewrites() {
    const configuredApiOrigin = process.env.API_INTERNAL_URL?.replace(/\/+$/, "");
    const apiOrigin =
      configuredApiOrigin ||
      (process.env.NODE_ENV === "production"
        ? "https://content-hunter-be.onrender.com"
        : "http://localhost:8000");
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
};

export default withNextIntl(nextConfig);
