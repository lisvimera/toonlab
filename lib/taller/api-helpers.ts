import { NextResponse } from "next/server";
import {
  isAuthConfigured,
  isDatabaseConfigured,
  isTallerAuthenticated,
} from "./auth";

export function jsonNoStore(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * Valida autenticación y configuración de BD antes de ejecutar un endpoint privado.
 * Retorna una respuesta de error lista para enviar o null si todo está autorizado.
 */
export async function requireTallerSession(): Promise<NextResponse | null> {
  if (!isAuthConfigured()) {
    return jsonNoStore(
      { error: "Falta configurar TALLER_ACCESS_PASSWORD en el servidor." },
      503
    );
  }

  const authenticated = await isTallerAuthenticated();
  if (!authenticated) {
    return jsonNoStore({ error: "No autorizado." }, 401);
  }

  if (!isDatabaseConfigured()) {
    return jsonNoStore(
      { error: "Falta configurar DATABASE_URL de Neon en el servidor." },
      503
    );
  }

  return null;
}

export async function parseJsonBody<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

export function handleApiError(err: unknown, fallbackMessage: string): NextResponse {
  console.error("[Taller API]", err);
  const message =
    err instanceof Error && err.message ? err.message : fallbackMessage;
  return jsonNoStore({ error: message }, 500);
}
