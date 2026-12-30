"use client";

import { useEffect, useRef, useState } from "react";

interface SepiaBrushCanvasProps {
  src: string;
  theme?: "dark" | "light";
  clearSignal?: number;
  className?: string;
}

interface Point {
  x: number;
  y: number;
}

function getCoverRect(
  imgW: number,
  imgH: number,
  viewW: number,
  viewH: number
) {
  const scale = Math.max(viewW / imgW, viewH / imgH);
  const w = imgW * scale;
  const h = imgH * scale;
  return {
    x: (viewW - w) / 2,
    y: (viewH - h) / 2,
    w,
    h,
  };
}

export function SepiaBrushCanvas({
  src,
  theme = "dark",
  clearSignal = 0,
  className = "",
}: SepiaBrushCanvasProps) {
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sepiaCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const colorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const revealCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const lastPointRef = useRef<Point | null>(null);
  const themeRef = useRef<"dark" | "light">(theme);
  themeRef.current = theme;
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const coverRef = useRef({ x: 0, y: 0, w: 1, h: 1 });
  const [isLoaded, setIsLoaded] = useState(false);

  // Exact left edge of the drawn artwork in LNA.webp (normalized image X: 0.462 at top -> 0.487 at bottom)
  const getArtworkEdgeX = (canvasY: number) => {
    const c = coverRef.current;
    const tY = c.h > 0 ? (canvasY - c.y) / c.h : 0;
    const normX = 0.462 + 0.025 * tY;
    return c.x + c.w * normX;
  };

  const renderComposite = () => {
    const display = displayCanvasRef.current;
    const sepia = sepiaCanvasRef.current;
    const color = colorCanvasRef.current;
    const mask = maskCanvasRef.current;
    const reveal = revealCanvasRef.current;
    if (!display || !sepia || !color || !mask || !reveal) return;

    const ctx = display.getContext("2d");
    const revealCtx = reveal.getContext("2d");
    if (!ctx || !revealCtx) return;

    const { width, height, dpr } = sizeRef.current;
    const pxW = display.width;
    const pxH = display.height;

    revealCtx.save();
    revealCtx.setTransform(1, 0, 0, 1, 0, 0);
    revealCtx.clearRect(0, 0, pxW, pxH);
    revealCtx.drawImage(color, 0, 0);
    revealCtx.globalCompositeOperation = "destination-in";
    revealCtx.drawImage(mask, 0, 0);
    revealCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pxW, pxH);
    ctx.drawImage(sepia, 0, 0);
    ctx.drawImage(reveal, 0, 0);

    // Slanted left-side gradient sheared to match the exact artwork edge from top to bottom
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const fadeRgb = themeRef.current === "light" ? "244, 240, 232" : "12, 12, 16";
    const topEdgeX = Math.max(width * 0.3, getArtworkEdgeX(0));
    const botEdgeX = Math.max(width * 0.3, getArtworkEdgeX(height));
    const skewX = height > 0 ? (botEdgeX - topEdgeX) / height : 0;
    const fadeEnd = topEdgeX + 8;

    ctx.save();
    ctx.transform(1, 0, skewX, 1, 0, 0);
    const leftFade = ctx.createLinearGradient(0, 0, fadeEnd, 0);
    leftFade.addColorStop(0, `rgba(${fadeRgb}, 0.96)`);
    leftFade.addColorStop(0.72, `rgba(${fadeRgb}, 0.92)`);
    leftFade.addColorStop(0.92, `rgba(${fadeRgb}, 0.55)`);
    leftFade.addColorStop(1, `rgba(${fadeRgb}, 0)`);
    ctx.fillStyle = leftFade;
    ctx.fillRect(-Math.abs(botEdgeX - topEdgeX) - 20, 0, fadeEnd + Math.abs(botEdgeX - topEdgeX) + 24, height);
    ctx.restore();

    ctx.restore();

    // Keep reference to logical dimensions used by dpr
    void (width * height * dpr);
  };

  const paintBaseLayers = () => {
    const img = imageRef.current;
    const display = displayCanvasRef.current;
    if (!img || !display) return;

    const rect = display.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    sizeRef.current = { width, height, dpr };
    const pxW = Math.floor(width * dpr);
    const pxH = Math.floor(height * dpr);

    const ensureCanvas = (ref: React.MutableRefObject<HTMLCanvasElement | null>) => {
      if (!ref.current) {
        ref.current = document.createElement("canvas");
      }
      ref.current.width = pxW;
      ref.current.height = pxH;
      return ref.current;
    };

    display.width = pxW;
    display.height = pxH;

    const sepia = ensureCanvas(sepiaCanvasRef);
    const color = ensureCanvas(colorCanvasRef);
    const mask = ensureCanvas(maskCanvasRef);
    ensureCanvas(revealCanvasRef);

    const cover = getCoverRect(img.naturalWidth, img.naturalHeight, width, height);
    coverRef.current = cover;

    const drawArtwork = (
      targetCtx: CanvasRenderingContext2D,
      isSepia: boolean
    ) => {
      targetCtx.save();
      targetCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      targetCtx.clearRect(0, 0, width, height);

      // Full-bleed edge-to-edge illustration
      targetCtx.filter = isSepia
        ? "grayscale(100%) contrast(105%) brightness(88%)"
        : "contrast(103%) saturate(108%)";
      targetCtx.drawImage(img, cover.x, cover.y, cover.w, cover.h);

      targetCtx.restore();
    };

    const sepiaCtx = sepia.getContext("2d");
    const colorCtx = color.getContext("2d");
    const maskCtx = mask.getContext("2d");
    if (!sepiaCtx || !colorCtx || !maskCtx) return;

    drawArtwork(sepiaCtx, true);
    drawArtwork(colorCtx, false);

    maskCtx.setTransform(1, 0, 0, 1, 0, 0);
    maskCtx.clearRect(0, 0, pxW, pxH);

    renderComposite();
  };

  // Paint an organic painterly brush dab along a segment
  const paintStrokeSegment = (from: Point, to: Point) => {
    const mask = maskCanvasRef.current;
    if (!mask) return;
    const maskCtx = mask.getContext("2d");
    if (!maskCtx) return;

    const { width, height, dpr } = sizeRef.current;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const step = 4;
    const steps = Math.max(1, Math.ceil(dist / step));

    // Slightly narrower when moving fast, wider when moving slow
    const speedFactor = Math.max(0.55, Math.min(1.15, 1 - dist / 240));
    const baseRadius = 34 * speedFactor;

    maskCtx.save();
    maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Diagonal clip locked to exact artwork edge in image coordinates
    const topEdgeX = getArtworkEdgeX(0);
    const botEdgeX = getArtworkEdgeX(height);
    maskCtx.beginPath();
    maskCtx.moveTo(topEdgeX, 0);
    maskCtx.lineTo(width, 0);
    maskCtx.lineTo(width, height);
    maskCtx.lineTo(botEdgeX, height);
    maskCtx.closePath();
    maskCtx.clip();

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = from.x + dx * t;
      const y = from.y + dy * t;

      // Main soft brush core
      const r = baseRadius * (0.85 + Math.random() * 0.3);
      const grad = maskCtx.createRadialGradient(x, y, r * 0.25, x, y, r);
      grad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
      grad.addColorStop(0.72, "rgba(255, 255, 255, 0.55)");
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");

      maskCtx.fillStyle = grad;
      maskCtx.beginPath();
      maskCtx.ellipse(
        x,
        y,
        r * 1.15,
        r * 0.78,
        angle + (Math.random() - 0.5) * 0.25,
        0,
        Math.PI * 2
      );
      maskCtx.fill();

      // Organic bristle dabs around the stroke edge
      for (let b = 0; b < 3; b++) {
        const offset = (Math.random() - 0.5) * baseRadius * 0.95;
        const bx = x + Math.cos(angle + Math.PI / 2) * offset;
        const by = y + Math.sin(angle + Math.PI / 2) * offset;
        const br = baseRadius * (0.22 + Math.random() * 0.28);

        maskCtx.fillStyle = "rgba(255, 255, 255, 0.55)";
        maskCtx.beginPath();
        maskCtx.ellipse(
          bx,
          by,
          br * 1.4,
          br * 0.65,
          angle + (Math.random() - 0.5) * 0.4,
          0,
          Math.PI * 2
        );
        maskCtx.fill();
      }
    }

    maskCtx.restore();
    renderComposite();
  };

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.src = src;
    img.onload = () => {
      if (!active) return;
      imageRef.current = img;
      setIsLoaded(true);
      paintBaseLayers();
    };

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  useEffect(() => {
    const handleResize = () => {
      if (imageRef.current) {
        paintBaseLayers();
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (imageRef.current) {
      renderComposite();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

  useEffect(() => {
    if (clearSignal === 0) return;
    const mask = maskCanvasRef.current;
    if (!mask) return;
    const maskCtx = mask.getContext("2d");
    if (!maskCtx) return;
    maskCtx.setTransform(1, 0, 0, 1, 0, 0);
    maskCtx.clearRect(0, 0, mask.width, mask.height);
    lastPointRef.current = null;
    renderComposite();
  }, [clearSignal]);

  useEffect(() => {
    const getLocalPoint = (clientX: number, clientY: number): Point | null => {
      const display = displayCanvasRef.current;
      if (!display) return null;
      const rect = display.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const pt = getLocalPoint(e.clientX, e.clientY);
      if (!pt) {
        lastPointRef.current = null;
        return;
      }
      const noPaintLimit = getArtworkEdgeX(pt.y);
      if (pt.x < noPaintLimit) {
        lastPointRef.current = null;
        return;
      }
      const prev = lastPointRef.current ?? pt;
      paintStrokeSegment(prev, pt);
      lastPointRef.current = pt;
    };

    const handlePointerLeave = () => {
      lastPointRef.current = null;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#121116] ${className}`}
    >
      <canvas
        ref={displayCanvasRef}
        aria-label="Lienzo interactivo sepia a color"
        className={`block h-full w-full transition-opacity duration-500 ${
          isLoaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
