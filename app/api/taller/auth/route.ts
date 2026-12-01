import {
  clearTallerSessionCookie,
  createTallerSessionCookie,
  isAuthConfigured,
  isDatabaseConfigured,
  isTallerAuthenticated,
  verifyMasterPassword,
} from "@/lib/taller/auth";
import { jsonNoStore, parseJsonBody } from "@/lib/taller/api-helpers";

export async function GET() {
  const authenticated = await isTallerAuthenticated();
  return jsonNoStore({
    authenticated,
    authConfigured: isAuthConfigured(),
    dbConfigured: isDatabaseConfigured(),
  });
}

export async function POST(req: Request) {
  if (!isAuthConfigured()) {
    return jsonNoStore(
      { error: "Falta configurar TALLER_ACCESS_PASSWORD en variables de entorno." },
      503
    );
  }

  const body = await parseJsonBody<{ password?: string }>(req);
  const candidate = typeof body?.password === "string" ? body.password : "";

  if (!candidate || !verifyMasterPassword(candidate)) {
    // Pequeña espera fija para frenar fuerza bruta sin complicar arquitectura.
    await new Promise((resolve) => setTimeout(resolve, 250));
    return jsonNoStore({ error: "Contraseña incorrecta." }, 401);
  }

  const forwardedProto = req.headers.get("x-forwarded-proto");
  const isHttps =
    forwardedProto === "https" || new URL(req.url).protocol === "https:";
  await createTallerSessionCookie(isHttps);
  return jsonNoStore({
    authenticated: true,
    authConfigured: true,
    dbConfigured: isDatabaseConfigured(),
  });
}

export async function DELETE() {
  await clearTallerSessionCookie();
  return jsonNoStore({ authenticated: false });
}
