import type { NextConfig } from "next";

// Safety check: the "Test as" switcher must never be on for the real site.
// Vercel sets VERCEL_ENV to "production" for the production deployment.
if (process.env.TEST_LOGIN_ENABLED === "true" && process.env.VERCEL_ENV === "production") {
  throw new Error(
    "TEST_LOGIN_ENABLED is on for a production build. Remove it from the Production environment in Vercel.",
  );
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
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
