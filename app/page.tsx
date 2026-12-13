"use client";

import { useEffect, useState } from "react";
import { ThreeDPhotoCarousel } from "@/components/ui/3d-carousel";

export default function HomePage() {
  const [showCarousel, setShowCarousel] = useState(false);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; visible?: boolean } | null;
      if (data?.type === "toonlab-section2") {
        setShowCarousel(Boolean(data.visible));
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-black">
      <iframe
        src="/junni-hero/index.html"
        title="ToonLab - LNA Artes Plásticas"
        className="h-full w-full select-none border-0"
        allow="autoplay"
      />

      {/* Positioned over the middle-upper band of section 2, above the social pill links */}
      <div
        aria-hidden={!showCarousel}
        className={`pointer-events-none absolute inset-x-0 top-[76px] bottom-[210px] z-20 flex items-center justify-center transition-opacity duration-500 sm:top-[84px] sm:bottom-[230px] ${
          showCarousel ? "opacity-100" : "opacity-0"
        }`}
      >
        <div
          className={`w-full ${
            showCarousel ? "pointer-events-auto" : "pointer-events-none"
          }`}
        >
          <ThreeDPhotoCarousel />
        </div>
      </div>
    </main>
  );
}
