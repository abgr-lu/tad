// src/app/manifest.js
export default function manifest() {
  return {
    name: "Ourios Analytics",
    short_name: "Ourios",
    description: "Institutional Financial Modeling & Equity Valuation for Maritime Shipping and Mining.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#050E1C",
    theme_color: "#07162C",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable",
      },
    ],
  };
}