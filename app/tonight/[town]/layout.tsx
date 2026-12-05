import type { Metadata } from "next";
import { PLACES, findPlace, slugify } from "@/lib/places";

// Pre-build a page for every known place (fast + good for Google)
export function generateStaticParams() {
  return PLACES.map((p) => ({ town: slugify(p.name) }));
}

// Page title + description for Google, e.g. "Rooms tonight in Manali"
export async function generateMetadata({
  params,
}: {
  params: Promise<{ town: string }>;
}): Promise<Metadata> {
  const { town } = await params;
  const place = findPlace(town);
  const name =
    place?.name ??
    town
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  const where = place ? `${name}, ${place.state}` : name;
  return {
    title: `Rooms tonight in ${name} at up to half price`,
    description: `Arriving late in ${where}? Book rooms, homestays, farmhouses and villas still empty tonight, at up to 50% off. Check in late, pay at the property.`,
    alternates: { canonical: `/tonight/${town}` },
  };
}

export default function TownLayout({ children }: { children: React.ReactNode }) {
  return children;
}
