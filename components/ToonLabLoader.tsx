"use client";

import { useEffect, useState } from "react";

interface ToonLabLoaderProps {
  assets: string[];
  minDurationMs?: number;
}

export function ToonLabLoader({
  assets,
  minDurationMs = 850,
}: ToonLabLoaderProps) {
  const [percent, setPercent] = useState(0);
  const [fading, setFading] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const start = performance.now();
    const uniqueAssets = Array.from(new Set(assets));
    const total = Math.max(1, uniqueAssets.length);
    let loaded = 0;
    let targetPercent = 0;
    let currentPercent = 0;
    let rafId = 0;
    let doneScheduled = false;

    const finish = () => {
      if (cancelled || doneScheduled) return;
      doneScheduled = true;
      setPercent(100);
      window.setTimeout(() => {
        if (cancelled) return;
        setFading(true);
        window.setTimeout(() => {
          if (!cancelled) setGone(true);
        }, 480);
      }, 120);
    };

    const markOne = () => {
      loaded += 1;
      targetPercent = Math.min(100, Math.round((loaded / total) * 100));
    };

    uniqueAssets.forEach((src) => {
      const img = new Image();
      img.onload = markOne;
      img.onerror = markOne;
      img.src = src;
      if (img.complete) {
        markOne();
      }
    });

    const safetyTimeout = window.setTimeout(() => {
      targetPercent = 100;
    }, 3800);

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = now - start;
      const timeCap = Math.min(100, (elapsed / minDurationMs) * 100);
      const effectiveTarget = Math.min(targetPercent, timeCap);

      currentPercent += (effectiveTarget - currentPercent) * 0.22;
      if (effectiveTarget - currentPercent < 0.6) {
        currentPercent = effectiveTarget;
      }

      const display = Math.min(100, Math.round(currentPercent));
      setPercent(display);

      if (display >= 100 && loaded >= total && elapsed >= minDurationMs) {
        finish();
        return;
      }
      if (elapsed >= 4000) {
        finish();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(safetyTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (gone) return null;

  const fg = "#3b3833";
  const inner = "#f4f0e8";

  return (
    <div
      role="status"
      aria-label="Cargando ToonLab"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center transition-opacity duration-500 ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      style={{ backgroundColor: "#f4f0e8" }}
    >
      <style>{`
        @keyframes toonlab-hop {
          0%, 100% { transform: none; }
          15% { transform: scale(1.08, 0.9); }
          45% { transform: translateY(-30px) scale(0.95, 1.06); }
          75% { transform: translateY(0) scale(1, 1); }
          85% { transform: scale(1.06, 0.93); }
        }
        @keyframes toonlab-hop-shadow {
          0%, 100% { transform: none; opacity: 1; }
          45% { transform: scale(0.6); opacity: 0.45; }
        }
        .toonlab-loader-char {
          transform-origin: 50% 90%;
          animation: toonlab-hop 0.95s ease-in-out infinite;
        }
        .toonlab-loader-shadow {
          animation: toonlab-hop-shadow 0.95s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .toonlab-loader-char,
          .toonlab-loader-shadow {
            animation: none;
          }
        }
      `}</style>

      <div className="toonlab-loader-char w-[150px] sm:w-[164px]">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 519.24 330.7"
          className="block w-full h-auto"
          aria-hidden="true"
        >
          <g fill={fg}>
            <path d="M272.69,0q2.06.25,4.12.36c30.69,1.67,60.83,10.51,87.69,25.95,52.22,30.65,86.03,80.72,92.9,141.27,22.14,3.53,42.02,19.02,52.66,38.36,4.54,8.36,7.57,17.12,9.18,26.21l-.12,24.17c-2.79,17.47-11.23,33.24-24.96,44.59-11.97,9.89-26.81,14.87-42.41,13.67-23.78-1.66-44.18-16.83-54.87-37.87l-236.42,15.7c-5.45.36-10.38.33-15.67.11-14.38,24.22-39.5,38.86-67.6,38.15-29.72-.75-56.59-17.85-69.82-44.38-10.25-21.03-9.88-45.93,1.57-66.39,10.38-18.55,28.56-31.38,49.79-34.76,5.19-67.14,43.65-123.86,101.55-157.16C189.28,11.31,221.55,1.89,254.63.19L272.69,0Z" />
            <path
              fill={inner}
              d="M89.93,244.16c-10.43,1-19.5,5.39-23.98,15-.96,2.05-.12,4.14,1.72,4.95,1.98.86,3.97.04,4.88-2.02,2.7-6.15,7.96-9.14,14.49-10.48,3.87,16.63,14.52,28.8,30.51,35.39-21.03,23.48-58.14,19.59-77.01-4.18-17.26-21.76-11.94-53.1,12.69-66.81,8.33-4.64,17.69-6.42,27.2-5.79,1.98.13,3.46-1.31,3.57-3.07.1-1.61-1.09-3.43-3.04-3.57-10.54-.76-20.97,1.12-30.29,6.17-28.39,15.39-35.19,50.96-16.38,76,12.73,16.95,33.63,25.78,54.72,23.26,14.09-1.69,26.58-8.76,35.39-19.79l11.7,2.61c-12.88,19.41-34.3,31.33-57.71,31.16-38.45-.29-71.69-31.88-70.62-70.49.86-31.31,24.47-56.89,55.53-60.22,1.41-.15,2.85-1.61,2.94-3.22,3.22-56.6,32.22-107.3,77.61-140.9C202.55,4.7,280.74-5.24,347.19,26.34c52.6,24.99,90.66,72.89,100.74,130.54,1.95,11.19,2.73,22.24,2.75,33.51,0,2.3,1.41,4.27,3.77,4.47,15.16,1.28,28.12,11.29,34.98,24.76,9.53,18.73,7.78,42.97-7.72,58.12-17.19,16.8-44.07,12.37-58.19-7.48,12.85-5.96,22.14-16.81,26.01-30.68,6.32.77,12.24,4.56,14.51,10.65.86,2.31,2.94,3.27,4.87,2.55,2.46-.93,2.82-3.26,1.81-5.44-4.51-9.72-13.74-14.92-24.35-15.34-1.81-.07-3.24,1.49-3.59,3.16-2.9,13.7-12.35,24.3-25.34,29.43-7.79,3.08-15.73,4.12-24.25,4.68l-236.49,15.6c-8.78.58-17.33-.25-25.73-1.96-18.8-3.84-33.94-15.89-36.75-35.29C93.91,245.44,92.21,243.95,89.93,244.16Z"
            />
            <path
              fill={inner}
              d="M417.09,272.83c5.37,8.04,12.49,14.05,21.11,18.16,21.36,9.31,44.23,1.41,56.09-18.34,13.32-22.17,8.84-53.44-10.14-71.23-7.31-6.69-15.84-11.29-25.68-13.03l-.36-12.78c12.18,2.61,22.58,8.52,31.51,16.59,19.58,18.21,27.39,46.07,19.86,71.79-5.7,19.5-20.95,36.63-40.87,41.4-12.83,3.07-25.98,1.29-37.73-4.63-10.79-5.73-19.56-14.21-25.5-24.88L417.09,272.83Z"
            />
            <path d="M82.57,297.8c-.46,1.11-1.05,1.72-1.94,1.79-1,.08-1.87-.55-2.14-1.66l-2.28-9.57-3.43,8.14c-.49,1.18-1.37,1.9-2.61,1.36-.94-.41-1.35-1.5-.82-2.71l5.9-13.46c.33-.74,1.07-.97,1.68-.93.71.05,1.52.45,1.7,1.36l2.1,10.34,3.98-9.14c.44-1,1.04-1.56,2.12-1.38.83.13,1.75,1.24,1.29,2.36L82.57,297.8Z" />
            <path d="M99.62,296.17c-.25.89-1.07,1.39-1.7,1.49-.81.14-1.7-.19-2.06-1.04l-3.21-7.42-2.9,8.83c-.37,1.14-1.52,1.3-2.28,1.01-.93-.35-1.38-1.32-1.02-2.45l4.06-12.81c.28-.87,1.02-1.31,1.71-1.37.83-.09,1.48.32,1.86,1.16l3.3,7.34Z" />
            <path d="M65.3,295.9l-8.98-2.94c-.83-.27-1.4-.87-1.57-1.54s-.03-1.49.49-2.17l8.79-11.35c.71-.92,1.8-.87,2.44-.29.71.65.93,1.62.24,2.52l-7.61,9.98,7.63,2.68c.96.34,1.13,1.39.95,2.06C67.39,295.91,66.46,296.28,65.3,295.9Z" />
            <path d="M247.97,218.2c-.79,1.55-1.58,2.01-2.98,1.48-.93-.36-1.48-1.72-.84-2.97l28.69-55.95c.53-1.03,1.71-1.13,2.43-.9.93.3,1.75,1.55,1.13,2.75L247.97,218.2Z" />
            <path d="M235.05,213.52c-.73,1.42-2.1,1.36-2.88.92-1.05-.61-1.27-1.72-.64-2.94l23.65-46.16c.6-1.18,1.36-1.63,2.42-1.39.96.21,2.05,1.47,1.42,2.72L235.05,213.52Z" />
            <path d="M264.83,215.32c-.71,1.38-1.78,1.69-2.75,1.28-.89-.37-1.64-1.62-1.06-2.76l23.71-46.14c.61-1.18,1.66-1.64,2.73-1.16.96.44,1.53,1.52.91,2.73L264.83,215.32Z" />
            <path d="M226.15,203.42c-.71,1.39-1.42,2.02-2.53,1.76-1.26-.3-2.09-1.62-1.4-2.96l17.1-33.43c.61-1.19,1.56-1.56,2.65-1.19.92.32,1.63,1.61,1.03,2.78L226.15,203.42Z" />
            <path d="M279.35,212.97c-.68,1.33-2.12,1.38-2.93.87-.92-.58-1.19-1.72-.6-2.88l16.51-32.34c.61-1.18,1.67-1.63,2.73-1.21.94.37,1.58,1.59.97,2.78L279.35,212.97Z" />
            <path d="M222.31,186.88c-.6,1.2-1.73,1.56-2.78,1.12-.93-.39-1.4-1.65-.81-2.81l7.23-14.17c.49-.95,1.62-.96,2.23-.75.93.32,1.79,1.51,1.25,2.56L222.31,186.88Z" />
            <path d="M291.87,209.52c-.66,1.31-1.73,1.77-2.76,1.41s-1.6-1.78-1.02-2.91l5.57-10.86c.52-1.01,1.69-1.37,2.51-1.03,1.08.44,1.59,1.72,1.01,2.88L291.87,209.52Z" />
            <path d="M106.2,164.65c10.91-10.29,24.51-16.19,39.27-17.79,33.31-3.6,65.85,16.26,71.33,50.23,3.2,23.15-7.02,42.21-27.13,54.72l146.54-10.16c-19.42-7.98-33.04-23.02-35.29-44.32-3.82-37.47,25.01-67.22,61.89-69.32,34.73-1.97,65.4,21.85,67.29,57.13,1.26,23.45-10.79,42.87-31.23,53.81-9.58,5.12-19.9,7.16-30.77,7.91l-210.17,14.55c-21.55,1.49-44.31-4.54-58.31-21.24C80.96,217.91,85.06,184.58,106.2,164.65Z" />
            <path
              fill={inner}
              d="M408.83,223.44c-17.31,16.92-43.39,20.05-66.09,13.2-17.32-5.23-30.99-17.91-34.44-35.93-4.17-21.8,5.31-43.51,23.8-55.79,20.57-13.67,48.69-13.95,69.22.56,13.62,9.62,21.56,24.71,22.09,41.39C423.84,200.8,418.77,213.72,408.83,223.44Z"
            />
            <circle cx="365.18" cy="188.33" r="40.53" />
            <path
              fill={inner}
              d="M193.11,241.08c-17.53,14.04-42.5,16.89-63.7,10.5-17.38-5.25-31.04-18.13-34.1-36.35-2.62-15.58,2.09-31.14,12.7-42.84,20.63-22.74,57.87-25.62,82.39-7,14.03,10.66,21.87,27.6,19.93,45.2C208.99,222.74,202.61,233.47,193.11,241.08Z"
            />
            <circle cx="152.34" cy="205.05" r="39.75" />
          </g>
        </svg>
      </div>

      <div
        className="toonlab-loader-shadow mt-2 h-[10px] w-[76px] rounded-full"
        style={{
          backgroundColor: "rgba(59, 56, 51, 0.14)",
        }}
      />

      <div
        className="mt-4 font-mono text-xs font-medium tracking-[0.2em]"
        style={{ color: fg }}
        aria-live="polite"
      >
        {percent}%
      </div>
    </div>
  );
}
