import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  getAdminAuthConfig,
  isAdminSessionValid,
} from "@/lib/admin-auth";
import { DEFAULT_SETTINGS, DEFAULT_SHIRTS, toPublicConfiguration } from "@/lib/pricing";
import {
  isSharedConfiguration,
  readSharedConfiguration,
  saveSharedConfiguration,
} from "@/lib/shared-config";
import { isSheetsWebhookValid } from "@/lib/sheets";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

/** Devuelve la respuesta de error si la solicitud no viene de un administrador; null si está autorizada. */
function rejectUnauthorized(request: NextRequest): NextResponse | null {
  const authConfig = getAdminAuthConfig();
  if (!authConfig) {
    return NextResponse.json(
      { error: "La autenticación del administrador no está configurada correctamente." },
      { status: 503, headers: NO_STORE },
    );
  }

  const session = request.cookies.get(ADMIN_SESSION_COOKIE)?.value ?? "";
  if (!isAdminSessionValid(session, authConfig.sessionSecret)) {
    return NextResponse.json(
      { error: "Tu sesión venció. Inicia sesión de nuevo como administrador." },
      { status: 401, headers: NO_STORE },
    );
  }
  return null;
}

export async function GET(request: NextRequest) {
  const rejection = rejectUnauthorized(request);
  if (rejection) return rejection;

  try {
    const configuration = await readSharedConfiguration();
    return NextResponse.json(
      { ...configuration, defaults: { settings: DEFAULT_SETTINGS, shirts: DEFAULT_SHIRTS } },
      { headers: NO_STORE },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "No fue posible leer la configuración.";
    console.error("GET /api/admin/config failed:", error);
    return NextResponse.json({ error: message }, { status: 503, headers: NO_STORE });
  }
}

export async function PUT(request: NextRequest) {
  const rejection = rejectUnauthorized(request);
  if (rejection) return rejection;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "La solicitud no tiene un formato válido." },
      { status: 400, headers: NO_STORE },
    );
  }

  if (!isSharedConfiguration(payload)) {
    return NextResponse.json(
      { error: "Revisa los valores de precios, negocio y catálogo antes de guardar." },
      { status: 400, headers: NO_STORE },
    );
  }
  if (!isSheetsWebhookValid(payload.settings.sheetsWebhook)) {
    return NextResponse.json(
      { error: "El webhook de Google Sheets debe empezar por https://script.google.com/." },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    await saveSharedConfiguration(payload.settings, payload.shirts);
    return NextResponse.json(
      { configuration: toPublicConfiguration(payload.settings, payload.shirts, true) },
      { headers: NO_STORE },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "No fue posible guardar los cambios.";
    console.error("PUT /api/admin/config failed:", error);
    return NextResponse.json({ error: message }, { status: 503, headers: NO_STORE });
  }
}
