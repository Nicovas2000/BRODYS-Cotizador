import "server-only";
import type { NextRequest } from "next/server";
import { getSupabaseClient } from "@/lib/shared-config";

type RateLimit = { scope: string; max: number; windowSeconds: number };

export const LOGIN_LIMIT: RateLimit = { scope: "login", max: 5, windowSeconds: 15 * 60 };
export const QUOTE_REQUEST_LIMIT: RateLimit = { scope: "quote", max: 30, windowSeconds: 10 * 60 };

// Respaldo por instancia: se usa solo si Supabase no responde o falta ejecutar schema.sql.
const memoryAttempts = new Map<string, { attempts: number; expiresAt: number }>();

function getKey(request: NextRequest, limit: RateLimit): string {
  // Vercel sobrescribe estos encabezados, así que el visitante no puede falsificarlos allí.
  const ip =
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  return `${limit.scope}:${ip}`;
}

function registerInMemory(key: string, limit: RateLimit): number {
  const now = Date.now();
  for (const [storedKey, entry] of memoryAttempts) {
    if (entry.expiresAt <= now) memoryAttempts.delete(storedKey);
  }

  const entry = memoryAttempts.get(key) ?? {
    attempts: 0,
    expiresAt: now + limit.windowSeconds * 1000,
  };
  entry.attempts += 1;
  memoryAttempts.set(key, entry);
  return entry.attempts > limit.max ? Math.max(1, Math.ceil((entry.expiresAt - now) / 1000)) : 0;
}

/** Registra un intento. Devuelve 0 si se permite, o los segundos que faltan para reintentar. */
export async function registerAttempt(request: NextRequest, limit: RateLimit): Promise<number> {
  const key = getKey(request, limit);
  try {
    const { data, error } = await getSupabaseClient().rpc("register_rate_limit_attempt", {
      p_key: key,
      p_max: limit.max,
      p_window_seconds: limit.windowSeconds,
    });
    if (error) throw new Error(error.message);
    if (typeof data !== "number") throw new Error("Respuesta inesperada del límite de intentos.");
    return data;
  } catch (error) {
    console.error("Rate limit: se usa el respaldo en memoria. ¿Falta ejecutar supabase/schema.sql?", error);
    return registerInMemory(key, limit);
  }
}

export async function clearAttempts(request: NextRequest, limit: RateLimit): Promise<void> {
  const key = getKey(request, limit);
  memoryAttempts.delete(key);
  try {
    const { error } = await getSupabaseClient().from("rate_limit_attempts").delete().eq("key", key);
    if (error) throw new Error(error.message);
  } catch (error) {
    console.error("No fue posible reiniciar el límite de intentos:", error);
  }
}
