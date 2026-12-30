/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: {
    "/*": ["./database/supabase-ca.crt"]
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "ykonosdelmar.com",
        pathname: "/wp-content/uploads/**"
      }
    ]
  }
};

export default nextConfig;
