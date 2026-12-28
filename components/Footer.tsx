"use client";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-10 border-t border-zinc-300/70 py-4 text-center text-xs text-zinc-600">
      <div className="mx-auto max-w-5xl px-4">
        <p className="font-medium text-zinc-700" suppressHydrationWarning>
          ToonLab © {currentYear} - Bitácora de Artes Plásticas
        </p>
      </div>
    </footer>
  );
}
