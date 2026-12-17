import { networkInterfaces } from "node:os";
import { type NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { COVER_CACHE_SECONDS } from "./src/lib/games/cover-image";

// Cover images come from the public `covers` bucket of the Supabase project.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

// YC: need this cause Nextjs1 prevent the javascript chunks to be render in dev, therefore configure this in order to run the js, when mobile access to this ip that run this program in the same network
// Dev only: allow this machine's LAN IPv4 addresses (for phone testing on Wi-Fi).
// Read when the dev server starts, so a new IP is picked up after a restart.
const lanAddresses = Object.values(networkInterfaces())
  .flatMap((infos) => infos ?? [])
  .filter((info) => info.family === "IPv4" && !info.internal)
  .map((info) => info.address);

const nextConfig: NextConfig = {
  allowedDevOrigins: lanAddresses,
  images: {
    // Few widths, so each cover has few resized copies to make and cache.
    // Covers are stored at most 600px wide, so 640 serves every big cover (the
    // resizer never enlarges); the small widths serve list rows and grid tiles.
    deviceSizes: [640],
    imageSizes: [96, 128, 256, 384],
    // Each resized copy is kept 30 days instead of the default 4 hours, so
    // Supabase sends a cover about once a month per width, not per visitor.
    minimumCacheTTL: COVER_CACHE_SECONDS,
    remotePatterns: supabaseUrl
      ? [
          {
            protocol: "https",
            hostname: new URL(supabaseUrl).hostname,
            pathname: "/storage/v1/object/public/covers/**",
          },
        ]
      : [],
  },
  // The page was /top-200 before it grew to 1000 games; old links still land.
  async redirects() {
    return [
      { source: "/top-200", destination: "/top-1000", permanent: true },
      {
        source: "/:locale/top-200",
        destination: "/:locale/top-1000",
        permanent: true,
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    // Spec 0009: the game reads. An edit made in the dashboard shows within
    // 5 minutes; writes made by the app clear the `games` tag at once.
    games: { stale: 300, revalidate: 300, expire: 3600 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default createNextIntlPlugin()(nextConfig);
