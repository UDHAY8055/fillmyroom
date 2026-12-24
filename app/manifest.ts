import type { MetadataRoute } from "next";

// Lets people "Add to Home screen" and open FillMyRoom like an app
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FillMyRoom · Tonight's empty rooms",
    short_name: "FillMyRoom",
    description: "Rooms still empty tonight at up to half price, across North India. Book and pay securely online.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#A65A35",
    orientation: "portrait",
    categories: ["travel"],
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
