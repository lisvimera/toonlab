"use client";

import { useEffect, useState } from "react";

export type TallerTheme = "dark" | "light";

const STORAGE_KEY = "taller_theme";

export function useTallerTheme() {
  const [theme, setTheme] = useState<TallerTheme>("light");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark") {
        setTheme(saved);
      }
    } catch {
      // Ignore storage access errors in restricted contexts
    }
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: TallerTheme = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  };

  return { theme, toggleTheme };
}
