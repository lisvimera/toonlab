"use client";

import { Moon, Sun } from "lucide-react";
import { TallerTheme } from "@/lib/taller/useTallerTheme";

interface ThemeToggleButtonProps {
  theme: TallerTheme;
  onToggle: () => void;
}

export function ThemeToggleButton({ theme, onToggle }: ThemeToggleButtonProps) {
  const isLight = theme === "light";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isLight ? "Cambiar a tema oscuro" : "Cambiar a tema claro"}
      title={isLight ? "Tema oscuro" : "Tema claro"}
      className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 inline-flex items-center justify-center text-[#b5b2c9] hover:text-white transition-colors focus:outline-none"
    >
      {isLight ? (
        <Moon className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
      ) : (
        <Sun className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
      )}
    </button>
  );
}
