import type { NextConfig } from "next";

const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
  : undefined;

// Only on Vercel: `npm start` on http://localhost must keep working.
const isProd = process.env.NODE_ENV === "production" && process.env.VERCEL === "1";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    formats: ["image/webp"],
    remotePatterns: [
      // Supabase Storage (cover and inline images).
      ...(supabaseHost
        ? [
            {
              protocol: "https" as const,
              hostname: supabaseHost,
              pathname: "/storage/v1/object/public/**",
            },
          ]
        : []),
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          ...(isProd
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains",
                },
                // Narrow CSP that can't break ads or embeds: no plugins, no <base> hijacking, no framing
                // by other sites, and every request upgraded to HTTPS.
                {
                  key: "Content-Security-Policy",
                  value:
                    "base-uri 'self'; object-src 'none'; frame-ancestors 'self'; upgrade-insecure-requests",
                },
              ]
            : []),
        ],
      },
    ];
  },
};

export default nextConfig;
