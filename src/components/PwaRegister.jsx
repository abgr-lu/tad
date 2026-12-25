// src/components/PwaRegister.jsx
"use client";
import { useEffect } from "react";

export default function PwaRegister() {
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      process.env.NODE_ENV === "production"
    ) {
      navigator.serviceWorker
        .register("/sw.js")
        .catch((err) => console.error("Error registrando Service Worker:", err));
    }
  }, []);

  return null;
}