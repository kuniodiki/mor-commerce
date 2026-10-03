import path from "node:path";
import type { NextConfig } from "next";

/** Host de Supabase (fotografías públicas de catálogo en Storage). */
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;
const supabaseIsLocal = supabaseUrl ? ["127.0.0.1", "localhost"].includes(supabaseUrl.hostname) : false;

const nextConfig: NextConfig = {
  // Fija la raíz del proyecto: existe otro package-lock.json en el directorio
  // del usuario y Next.js podría inferir una raíz equivocada.
  turbopack: {
    root: path.resolve(__dirname),
  },
  images: {
    // Solo el bucket público de catálogo del proyecto Supabase configurado.
    remotePatterns: supabaseUrl
      ? [
          {
            protocol: supabaseUrl.protocol.replace(":", "") as "http" | "https",
            hostname: supabaseUrl.hostname,
            port: supabaseUrl.port,
            pathname: "/storage/v1/object/public/product-images/**",
          },
        ]
      : [],
    // Supabase local (Docker) sirve desde 127.0.0.1: solo se permite en desarrollo.
    dangerouslyAllowLocalIP: supabaseIsLocal && process.env.NODE_ENV !== "production",
  },
  experimental: {
    serverActions: {
      // Subida de fotografías de producto (límite del bucket: 8 MB).
      bodySizeLimit: "8mb",
    },
  },
};

export default nextConfig;
