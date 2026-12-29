import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Klozt — Digital Wardrobe & AI Stylist",
    short_name: "Klozt",
    description:
      "Minimalist digital wardrobe with AI auto-tagging, outfit recommendations, and wear insights.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5f2",
    theme_color: "#111110",
    icons: [
      {
        src: "/items/cream-tee.jpg",
        sizes: "512x512",
        type: "image/jpeg",
      },
    ],
  };
}
