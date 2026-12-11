import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "우리 셀러",
    short_name: "셀러",
    description: "둘이 함께 마신 와인을 기록하는 노트",
    start_url: "/",
    display: "standalone",
    background_color: "#e7ebe4",
    theme_color: "#e7ebe4",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
