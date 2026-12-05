import type { MetadataRoute } from "next";
import { PLACES, POPULAR, slugify } from "@/lib/places";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const popular = new Set(POPULAR.map((p) => p.name));
  const pages = ["", "/destinations", "/host", "/help", "/about", "/terms", "/privacy"].map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: path === "" ? ("daily" as const) : ("monthly" as const),
    priority: path === "" ? 1 : 0.5,
  }));
  const towns = PLACES.map((p) => ({
    url: `${SITE_URL}/tonight/${slugify(p.name)}`,
    changeFrequency: "daily" as const,
    priority: popular.has(p.name) ? 0.9 : 0.7,
  }));
  return [...pages, ...towns];
}
