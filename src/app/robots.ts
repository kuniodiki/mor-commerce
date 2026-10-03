import type { MetadataRoute } from "next";
import { isDemoMode } from "@/config/demo";

/** El panel nunca se indexa. Durante el modo demo no se indexa nada. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: isDemoMode ? { userAgent: "*", disallow: "/" } : { userAgent: "*", allow: "/", disallow: "/panel" },
  };
}
