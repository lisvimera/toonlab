import crypto from "node:crypto";
import { cookies } from "next/headers";

const SESSION_COOKIE_NAME = "toonlab_taller_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 días para cubrir un proyecto mensual

export function isAuthConfigured(): boolean {
  const password = process.env.TALLER_ACCESS_PASSWORD;
  return typeof password === "string" && password.trim().length >= 4;
}

export function isDatabaseConfigured(): boolean {
  const dbUrl = process.env.DATABASE_URL;
  return typeof dbUrl === "string" && dbUrl.trim().length > 0;
}

function getSigningSecret(): string {
  const explicit = process.env.TALLER_SESSION_SECRET?.trim();
  if (explicit) return explicit;

  // Derivación determinística solo si no se definió TALLER_SESSION_SECRET,
  // combinando secretos de servidor para mantener validez entre reinicios.
  const password = process.env.TALLER_ACCESS_PASSWORD ?? "";
  const dbUrl = process.env.DATABASE_URL ?? "";
  return crypto
    .createHash("sha256")
    .update(`toonlab-taller::${password}::${dbUrl}`)
    .digest("hex");
}

function sha256(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

export function verifyMasterPassword(candidate: string): boolean {
  if (!isAuthConfigured()) return false;
  const expected = process.env.TALLER_ACCESS_PASSWORD!.trim();
  return crypto.timingSafeEqual(sha256(candidate), sha256(expected));
}

function signPayload(expiresAtUnix: number): string {
  const payload = String(expiresAtUnix);
  const signature = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${signature}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token || !isAuthConfigured()) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [expiresStr, providedSig] = parts;
  const expiresAt = Number(expiresStr);
  if (!Number.isFinite(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expectedToken = signPayload(expiresAt);
  const expectedSig = expectedToken.split(".")[1];

  try {
    const a = Buffer.from(providedSig, "hex");
    const b = Buffer.from(expectedSig, "hex");
    if (a.length !== b.length || a.length === 0) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function isTallerAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function createTallerSessionCookie(isHttps: boolean): Promise<void> {
  const cookieStore = await cookies();
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const token = signPayload(expiresAt);

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearTallerSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
