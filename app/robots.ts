import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private pages: dashboards, personal bookings, per-device lists
      disallow: ["/owner", "/admin", "/booking/", "/reservation/", "/trips", "/saved"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
