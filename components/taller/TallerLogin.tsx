"use client";

import { useState } from "react";
import { Lock, AlertTriangle, Loader2 } from "lucide-react";
import { TallerTheme } from "@/lib/taller/useTallerTheme";
import { ThemeToggleButton } from "./ThemeToggleButton";

interface TallerLoginProps {
  authConfigured: boolean;
  dbConfigured: boolean;
  theme: TallerTheme;
  onToggleTheme: () => void;
  onSuccess: () => void;
}

export function TallerLogin({
  authConfigured,
  dbConfigured,
  theme,
  onToggleTheme,
  onSuccess,
}: TallerLoginProps) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/taller/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "No se pudo iniciar sesión.");
        return;
      }

      setPassword("");
      onSuccess();
    } catch {
      setError("Error de conexión al validar el acceso.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-theme={theme}
      className="taller-root min-h-screen flex items-center justify-center px-4 py-10 bg-[#181a24] relative"
    >
      <div className="absolute top-4 right-4">
        <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
      </div>
      <div className="w-full max-w-sm rounded-2xl border border-white/12 bg-[#222533] p-6 shadow-2xl">
        <div className="flex items-center gap-3 mb-5">
          <div className="h-11 w-11 rounded-xl bg-[#c8c3f2]/15 border border-[#c8c3f2]/30 flex items-center justify-center text-[#c8c3f2]">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-white">Central de Materiales</h1>
            <p className="text-xs text-[#b5b2c9]">
              Control de materiales y presupuestos
            </p>
          </div>
        </div>

        {(!authConfigured || !dbConfigured) && (
          <div className="mb-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-1">
            <div className="flex items-center gap-1.5 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Configuración pendiente en servidor</span>
            </div>
            {!authConfigured && (
              <p>Falta definir `TALLER_ACCESS_PASSWORD` en `.env.local`.</p>
            )}
            {!dbConfigured && (
              <p>Falta definir `DATABASE_URL` de Neon en `.env.local`.</p>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="taller-password"
              className="block text-xs font-medium text-[#b5b2c9] mb-1.5"
            >
              Contraseña de acceso
            </label>
            <input
              id="taller-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ingresa tu clave del taller"
              disabled={!authConfigured || submitting}
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3.5 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#c8c3f2]"
            />
          </div>

          {error && (
            <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!authConfigured || submitting || !password.trim()}
            className="w-full rounded-xl bg-[#c8c3f2] text-[#010103] font-semibold py-3 text-sm hover:bg-[#d8d4f7] active:scale-[0.99] transition disabled:opacity-40 flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Validando...
              </>
            ) : (
              "Entrar al taller"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
