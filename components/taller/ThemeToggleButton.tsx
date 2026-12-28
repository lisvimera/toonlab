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
      className="inline-flex items-center gap-2.5 group focus:outline-none"
    >
      <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#b5b2c9] group-hover:text-white transition-colors">
        Tema
      </span>
      <span className="w-8 h-8 rounded-full border border-white/15 bg-white/5 group-hover:bg-white/10 flex items-center justify-center text-[#b5b2c9] group-hover:text-white transition-colors">
        {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
      </span>
    </button>
  );
}
