"use client";

import { memo, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  AnimatePresence,
  motion,
  useAnimation,
  useMotionValue,
  useTransform,
} from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

type UseMediaQueryOptions = {
  defaultValue?: boolean;
  initializeWithValue?: boolean;
};

const IS_SERVER = typeof window === "undefined";

export function useMediaQuery(
  query: string,
  {
    defaultValue = false,
    initializeWithValue = true,
  }: UseMediaQueryOptions = {}
): boolean {
  const getMatches = (q: string): boolean => {
    if (IS_SERVER) {
      return defaultValue;
    }
    return window.matchMedia(q).matches;
  };

  const [matches, setMatches] = useState<boolean>(() => {
    if (initializeWithValue) {
      return getMatches(query);
    }
    return defaultValue;
  });

  useIsomorphicLayoutEffect(() => {
    const matchMedia = window.matchMedia(query);
    const handleChange = () => setMatches(matchMedia.matches);
    handleChange();

    matchMedia.addEventListener("change", handleChange);
    return () => {
      matchMedia.removeEventListener("change", handleChange);
    };
  }, [query]);

  return matches;
}

export interface CarouselImage {
  src: string;
  alt: string;
  title?: string;
  description?: string;
}

export interface ThreeDPhotoCarouselProps {
  images?: CarouselImage[];
  className?: string;
  /** Optional height class for the carousel viewport */
  heightClassName?: string;
}

const DEFAULT_IMAGES: CarouselImage[] = [
  {
    src: "/Cat.png",
    alt: "ToonLab — Cat",
    title: "Ilustración Cat",
    description: "Boceto y estudio de personaje análogo en libreta de taller.",
  },
  {
    src: "/insta-mini.png",
    alt: "ToonLab — Insta Mini",
    title: "Miniatura en ladrillo",
    description: "Escultura en miniatura fotografiada en entorno natural.",
  },
  {
    src: "/Prints.png",
    alt: "ToonLab — Prints",
    title: "Edición de Prints",
    description: "Selección de láminas impresas en papel de archivo.",
  },
  {
    src: "/Julio.jpg",
    alt: "ToonLab — Julio",
    title: "Serie Julio",
    description: "Exploración de forma, volumen y textura hecha a mano.",
  },
  {
    src: "/cat-white.png",
    alt: "ToonLab — Cat White",
    title: "Cat White",
    description: "Variación monocromática de personaje en porcelanicrón.",
  },
  {
    src: "/Cat.png",
    alt: "ToonLab — Cat 2",
    title: "Ilustración Cat II",
    description: "Boceto y estudio de personaje análogo en libreta de taller.",
  },
  {
    src: "/insta-mini.png",
    alt: "ToonLab — Insta Mini 2",
    title: "Miniatura en ladrillo II",
    description: "Escultura en miniatura fotografiada en entorno natural.",
  },
  {
    src: "/Prints.png",
    alt: "ToonLab — Prints 2",
    title: "Edición de Prints II",
    description: "Selección de láminas impresas en papel de archivo.",
  },
  {
    src: "/Julio.jpg",
    alt: "ToonLab — Julio 2",
    title: "Serie Julio II",
    description: "Exploración de forma, volumen y textura hecha a mano.",
  },
  {
    src: "/cat-white.png",
    alt: "ToonLab — Cat White 2",
    title: "Cat White II",
    description: "Variación monocromática de personaje en porcelanicrón.",
  },
];

const imageTransition = {
  duration: 0.25,
  ease: [0.32, 0.72, 0, 1] as const,
};

const overlayTransition = {
  duration: 0.35,
  ease: [0.32, 0.72, 0, 1] as const,
};

const Carousel = memo(
  ({
    handleClick,
    controls,
    cards,
    isCarouselActive,
  }: {
    handleClick: (img: CarouselImage, index: number) => void;
    controls: ReturnType<typeof useAnimation>;
    cards: CarouselImage[];
    isCarouselActive: boolean;
  }) => {
    const isScreenSizeSm = useMediaQuery("(max-width: 640px)");
    const cylinderWidth = isScreenSizeSm ? 1155 : 1980;
    const faceCount = Math.max(cards.length, 1);
    const faceWidth = cylinderWidth / faceCount;
    const radius = cylinderWidth / (2 * Math.PI);
    const rotation = useMotionValue(0);
    const transform = useTransform(
      rotation,
      (value) => `rotate3d(0, 1, 0, ${value}deg)`
    );

    return (
      <div
        className="flex h-full w-full items-center justify-center"
        style={{
          perspective: "1000px",
          transformStyle: "preserve-3d",
          willChange: "transform",
        }}
      >
        <motion.div
          drag={isCarouselActive ? "x" : false}
          dragElastic={0}
          dragMomentum={false}
          className="relative flex h-full origin-center cursor-grab items-center justify-center active:cursor-grabbing"
          style={{
            transform,
            rotateY: rotation,
            width: cylinderWidth,
            transformStyle: "preserve-3d",
          }}
          onDrag={(_, info) => {
            if (!isCarouselActive) return;
            // Use delta instead of offset so rotation scales linearly with pointer movement.
            rotation.set(rotation.get() + info.delta.x * 0.25);
          }}
          onDragEnd={(_, info) => {
            if (!isCarouselActive) return;
            controls.start({
              rotateY: rotation.get() + info.velocity.x * 0.04,
              transition: {
                type: "spring",
                stiffness: 100,
                damping: 30,
                mass: 0.1,
              },
            });
          }}
          animate={controls}
        >
          {cards.map((item, i) => (
            <motion.button
              type="button"
              key={`${item.src}-${i}`}
              aria-label={`Ver ${item.alt}`}
              className="absolute flex origin-center items-center justify-center rounded-xl p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              style={{
                width: `${faceWidth}px`,
                transform: `rotateY(${
                  i * (360 / faceCount)
                }deg) translateZ(${radius}px)`,
              }}
              onClick={() => handleClick(item, i)}
            >
              <motion.img
                src={item.src}
                alt={item.alt}
                draggable={false}
                className="pointer-events-none aspect-square w-full rounded-xl object-cover shadow-[0_12px_32px_rgba(0,0,0,0.35)] ring-1 ring-white/25"
                initial={{ filter: "blur(4px)" }}
                animate={{ filter: "blur(0px)" }}
                transition={imageTransition}
              />
            </motion.button>
          ))}
        </motion.div>
      </div>
    );
  }
);

Carousel.displayName = "Carousel";

export function ThreeDPhotoCarousel({
  images,
  className,
  heightClassName = "h-[264px] sm:h-[352px] md:h-[418px]",
}: ThreeDPhotoCarouselProps) {
  const [activeItem, setActiveItem] = useState<{
    item: CarouselImage;
    index: number;
  } | null>(null);
  const [isCarouselActive, setIsCarouselActive] = useState(true);
  const controls = useAnimation();

  const cards = useMemo(
    () => (images && images.length > 0 ? images : DEFAULT_IMAGES),
    [images]
  );

  const handleClick = (item: CarouselImage, index: number) => {
    setActiveItem({ item, index });
    setIsCarouselActive(false);
    controls.stop();
  };

  const handleClose = () => {
    setActiveItem(null);
    setIsCarouselActive(true);
  };

  useEffect(() => {
    if (!activeItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeItem]);

  return (
    <motion.div layout className={cn("relative w-full", className)}>
      <AnimatePresence mode="sync">
        {activeItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
            transition={overlayTransition}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={activeItem.item.title || activeItem.item.alt}
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={overlayTransition}
              className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-2xl"
            >
              <div className="relative aspect-square w-full bg-zinc-100">
                <img
                  src={activeItem.item.src}
                  alt={activeItem.item.alt}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Cerrar vista previa"
                  className="absolute top-2.5 right-2.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
                >
                  <X size={16} />
                </button>
              </div>

              {(activeItem.item.title || activeItem.item.description) && (
                <div className="p-6 text-left">
                  {activeItem.item.title && (
                    <h3 className="mb-2 text-xl font-bold text-zinc-900">
                      {activeItem.item.title}
                    </h3>
                  )}
                  {activeItem.item.description && (
                    <p className="text-sm leading-relaxed text-zinc-600">
                      {activeItem.item.description}
                    </p>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={cn("relative w-full overflow-x-clip overflow-y-visible", heightClassName)}>
        <Carousel
          handleClick={handleClick}
          controls={controls}
          cards={cards}
          isCarouselActive={isCarouselActive}
        />
      </div>
    </motion.div>
  );
}
