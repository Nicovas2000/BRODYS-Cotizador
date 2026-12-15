import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE,
  ADMIN_PASSWORD_MIN_LENGTH,
  createAdminSessionToken,
  getAdminAuthConfig,
  isAdminPasswordValid,
  isAdminSessionValid,
} from "@/lib/admin-auth";
import { clearAttempts, LOGIN_LIMIT, registerAttempt } from "@/lib/rate-limit";

const AUTH_CONFIGURATION_ERROR =
  `Configura ADMIN_PASSWORD (mínimo ${ADMIN_PASSWORD_MIN_LENGTH} caracteres) y ADMIN_SESSION_SECRET (mínimo 32 caracteres).`;

function configurationError() {
  return NextResponse.json({ error: AUTH_CONFIGURATION_ERROR }, { status: 503 });
}

function isPasswordPayload(value: unknown): value is { password: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "password" in value &&
    typeof value.password === "string"
  );
}

export async function GET(request: NextRequest) {
  const config = getAdminAuthConfig();
  if (!config) return configurationError();

  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value ?? "";
  return NextResponse.json({
    authenticated: isAdminSessionValid(token, config.sessionSecret),
  });
}

export async function POST(request: NextRequest) {
  const config = getAdminAuthConfig();
  if (!config) return configurationError();

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "La solicitud no tiene un formato válido." }, { status: 400 });
  }

  if (!isPasswordPayload(payload) || payload.password.length > 1024) {
    return NextResponse.json({ error: "Ingresa una contraseña válida." }, { status: 400 });
  }

  // El intento se cuenta antes de validar para que varias solicitudes simultáneas no evadan el límite.
  const retryAfter = await registerAttempt(request, LOGIN_LIMIT);
  if (retryAfter > 0) {
    const minutes = Math.ceil(retryAfter / 60);
    return NextResponse.json(
      { error: `Demasiados intentos. Vuelve a probar en ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.` },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  if (!isAdminPasswordValid(payload.password, config.password)) {
    return NextResponse.json({ error: "La contraseña no es correcta." }, { status: 401 });
  }
  await clearAttempts(request, LOGIN_LIMIT);

  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, createAdminSessionToken(config.sessionSecret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
}
