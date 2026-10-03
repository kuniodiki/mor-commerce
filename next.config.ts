import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fija la raíz del proyecto: existe otro package-lock.json en el directorio
  // del usuario y Next.js podría inferir una raíz equivocada.
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
