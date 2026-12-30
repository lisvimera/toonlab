"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { SepiaBrushCanvas } from "@/components/SepiaBrushCanvas";
import { ToonLabLoader } from "@/components/ToonLabLoader";
import PolaroidLineCarousel, {
  type Slide,
} from "@/components/ui/polaroid-line-carousel";

const PRELOAD_ASSETS = [
  "/LNA.webp",
  "/Cat.png",
  "/insta-mini.png",
  "/Prints.png",
  "/Julio.jpg",
  "/cat-white.png",
];

type Lang = "es" | "en";
type Theme = "dark" | "light";

const STORAGE_KEY = "toonlab-lang";
const THEME_STORAGE_KEY = "toonlab-theme";

const SLIDES: Record<Lang, Slide[]> = {
  es: [
    {
      image: "/Cat.png",
      title: "Ilustración Cat",
      caption: "Boceto y estudio de personaje análogo en libreta de taller.",
      alt: "ToonLab — Ilustración Cat",
    },
    {
      image: "/insta-mini.png",
      title: "Miniatura en ladrillo",
      caption: "Escultura en miniatura fotografiada en entorno natural.",
      alt: "ToonLab — Miniatura en ladrillo",
    },
    {
      image: "/Prints.png",
      title: "Edición de Prints",
      caption: "Selección de láminas impresas en papel de archivo.",
      alt: "ToonLab — Edición de Prints",
    },
    {
      image: "/Julio.jpg",
      title: "Serie Julio",
      caption: "Exploración de forma, volumen y textura hecha a mano.",
      alt: "ToonLab — Serie Julio",
    },
    {
      image: "/cat-white.png",
      title: "Cat White",
      caption: "Variación monocromática de personaje en porcelanicrón.",
      alt: "ToonLab — Cat White",
    },
  ],
  en: [
    {
      image: "/Cat.png",
      title: "Cat Illustration",
      caption: "Analog character study and ink sketch from the studio journal.",
      alt: "ToonLab — Cat Illustration",
    },
    {
      image: "/insta-mini.png",
      title: "Brick Miniature",
      caption: "Miniature sculpture photographed in a natural setting.",
      alt: "ToonLab — Brick Miniature",
    },
    {
      image: "/Prints.png",
      title: "Print Edition",
      caption: "Curated selection of fine art prints on archival paper.",
      alt: "ToonLab — Print Edition",
    },
    {
      image: "/Julio.jpg",
      title: "Julio Series",
      caption: "Handmade exploration of form, volume, and texture.",
      alt: "ToonLab — Julio Series",
    },
    {
      image: "/cat-white.png",
      title: "Cat White",
      caption: "Monochrome character variation sculpted in cold porcelain.",
      alt: "ToonLab — Cat White",
    },
  ],
};

const COPY: Record<
  Lang,
  {
    logoAria: string;
    logoSubtitle: string;
    paintHint: string;
    toLightAria: string;
    toDarkAria: string;
    copyright: string;
  }
> = {
  es: {
    logoAria: "LNA Artes Plásticas",
    logoSubtitle: "ARTES PLÁSTICAS",
    paintHint: "Mueve el cursor para pintar",
    toLightAria: "Cambiar a tema claro",
    toDarkAria: "Cambiar a tema oscuro",
    copyright: `ToonLab © ${new Date().getFullYear()} - Bitácora de Artes Plásticas`,
  },
  en: {
    logoAria: "LNA Plastic Arts",
    logoSubtitle: "PLASTIC ARTS",
    paintHint: "Move your cursor to paint",
    toLightAria: "Switch to light theme",
    toDarkAria: "Switch to dark theme",
    copyright: `ToonLab © ${new Date().getFullYear()} - Plastic Arts Journal`,
  },
};

export default function HomePage() {
  const [lang, setLang] = useState<Lang>("es");
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    try {
      const savedLang = window.localStorage.getItem(STORAGE_KEY);
      if (savedLang === "es" || savedLang === "en") {
        setLang(savedLang);
      }
      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === "dark" || savedTheme === "light") {
        setTheme(savedTheme);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleSetLang = (next: Lang) => {
    setLang(next);
    document.documentElement.lang = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
  };

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: Theme = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  };

  const isLight = theme === "light";
  const t = COPY[lang];

  return (
    <main
      className={`flex h-screen w-screen flex-col overflow-hidden select-none transition-colors duration-300 ${
        isLight ? "bg-[#f4f0e8] text-[#161513]" : "bg-black text-white"
      }`}
    >
      <ToonLabLoader assets={PRELOAD_ASSETS} />

      {/* Top Header */}
      <header
        className={`relative z-30 flex h-[50px] sm:h-[70px] w-full shrink-0 items-center justify-between px-3 sm:px-[40px] transition-colors duration-300 ${
          isLight
            ? "bg-[#f7f5f0] text-[#161513] border-b border-black/10"
            : "bg-black text-white"
        }`}
      >
        <div className="flex-1" aria-hidden="true" />

        <div className="flex items-center justify-center">
          <svg
            viewBox="0 0 260 90"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            role="img"
            aria-label={t.logoAria}
            className="w-[135px] sm:w-[180px] h-auto"
          >
            <text
              x="130"
              y="54"
              textAnchor="middle"
              fill={isLight ? "#161513" : "white"}
              fontFamily="Arial, sans-serif"
              fontWeight="700"
              fontSize="58"
              letterSpacing="-3"
            >
              LNA
            </text>
            <text
              x="130"
              y="80"
              textAnchor="middle"
              fill={isLight ? "#5a564f" : "#d4d6e0"}
              fontFamily="Arial, sans-serif"
              fontWeight="600"
              fontSize="14"
              letterSpacing="2.5"
            >
              {t.logoSubtitle}
            </text>
          </svg>
        </div>

        <div className="flex-1 flex items-center justify-end gap-3 sm:gap-4">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isLight ? t.toDarkAria : t.toLightAria}
            title={isLight ? t.toDarkAria : t.toLightAria}
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center transition-colors focus:outline-none ${
              isLight
                ? "border-black/15 bg-black/5 text-[#161513] hover:bg-black/10"
                : "border-white/15 bg-white/5 text-[#c8c3f2] hover:bg-white/10 hover:text-white"
            }`}
          >
            {isLight ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>

          <div
            role="group"
            aria-label="Language"
            className="flex items-center gap-1 sm:gap-2 font-sans text-[10px] sm:text-xs font-semibold tracking-wider"
          >
            <button
              type="button"
              onClick={() => handleSetLang("es")}
              aria-pressed={lang === "es"}
              className={`transition-colors ${
                lang === "es"
                  ? isLight
                    ? "text-[#161513]"
                    : "text-white"
                  : isLight
                  ? "text-black/40 hover:text-black/75"
                  : "text-white/45 hover:text-white/80"
              }`}
            >
              ES
            </button>
            <span
              className={isLight ? "text-black/25" : "text-white/35"}
              aria-hidden="true"
            >
              /
            </span>
            <button
              type="button"
              onClick={() => handleSetLang("en")}
              aria-pressed={lang === "en"}
              className={`transition-colors ${
                lang === "en"
                  ? isLight
                    ? "text-[#161513]"
                    : "text-white"
                  : isLight
                  ? "text-black/40 hover:text-black/75"
                  : "text-white/45 hover:text-white/80"
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      {/* Main edge-to-edge canvas + Polaroid Line Carousel + social pills */}
      <div className="relative flex-1 w-full overflow-hidden bg-[#f4f0e8]">
        <div className="absolute inset-0 z-0">
          <SepiaBrushCanvas src="/LNA.webp" theme="light" />
        </div>

        <div className="absolute inset-0 z-20">
          <PolaroidLineCarousel
            slides={SLIDES[lang]}
            height="100%"
            cardWidth={300}
            sag={46}
            background="transparent"
            ink="#161513"
            string="#6b6257"
            hint={t.paintHint}
            ariaLabel={
              lang === "es"
                ? "Galería de obras de ToonLab"
                : "ToonLab artwork gallery"
            }
          />
        </div>

        {/* Social pills above the footer */}
        <div className="pointer-events-none absolute inset-x-0 bottom-[74px] sm:bottom-[84px] z-30 flex items-center justify-center px-4">
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            <a
              href="https://www.instagram.com/anelehonerom/"
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium backdrop-blur-md transition ${
                isLight
                  ? "border-black/15 bg-white/80 text-[#161513] hover:border-black/30 hover:bg-white/95"
                  : "border-white/20 bg-black/80 text-white hover:border-white/45 hover:bg-black"
              }`}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
              </svg>
              <span>Instagram</span>
            </a>

            <a
              href="https://www.youtube.com/@LNA_tubitoonist/shorts"
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium backdrop-blur-md transition ${
                isLight
                  ? "border-black/15 bg-white/80 text-[#161513] hover:border-black/30 hover:bg-white/95"
                  : "border-white/20 bg-black/80 text-white hover:border-white/45 hover:bg-black"
              }`}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
              </svg>
              <span>YouTube</span>
            </a>

            <a
              href="https://www.inprnt.com/gallery/lna/"
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium backdrop-blur-md transition ${
                isLight
                  ? "border-black/15 bg-white/80 text-[#161513] hover:border-black/30 hover:bg-white/95"
                  : "border-white/20 bg-black/80 text-white hover:border-white/45 hover:bg-black"
              }`}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2l2.4 7.4H22l-6 4.6 2.3 7.2L12 16.8 5.7 21.2 8 14 2 9.4h7.6z" />
              </svg>
              <span>INPRNT</span>
            </a>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer
        className={`relative z-30 flex h-[38px] sm:h-[44px] w-full shrink-0 items-center justify-center px-[5%] sm:px-[6%] transition-colors duration-300 ${
          isLight
            ? "bg-[#f7f5f0] text-[#161513] border-t border-black/10"
            : "bg-black text-white"
        }`}
      >
        <div
          className={`text-center font-['Roboto',sans-serif] text-[9px] sm:text-[11px] tracking-[0.03em] sm:tracking-[0.05em] ${
            isLight ? "text-black/60" : "text-white/65"
          }`}
        >
          {t.copyright}
        </div>
      </footer>
    </main>
  );
}
