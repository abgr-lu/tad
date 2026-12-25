// src/app/layout.jsx
import { Inter } from "next/font/google";
import "./globals.css";
import { GoogleAnalytics } from "@next/third-parties/google";
import { LanguageProvider } from "@/context/LanguageContext";
import PwaRegister from "@/components/PwaRegister";

// Añade o fusiona con tu export const metadata existente:
export const metadata = {
  // ...tus campos actuales (title, description, etc.)
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Ourios",
  },
  icons: {
    icon: "/icons/icon-192x192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport = {
  themeColor: "#07162C",
};

const inter = Inter({
  subsets: ["latin", "greek"],
  weight: ["400", "700", "900"],
});

export const metadata = {
  title: "Ourios Analytics",
  description: "Analytics for shipping investors",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.className} bg-slate-50 dark:bg-black text-slate-900 dark:text-slate-100 transition-colors duration-300`}
      >
        <PwaRegister />
        <LanguageProvider>{children}</LanguageProvider>
        <GoogleAnalytics gaId="G-GV6ELQ44YC" />
      </body>
    </html>
  );
}