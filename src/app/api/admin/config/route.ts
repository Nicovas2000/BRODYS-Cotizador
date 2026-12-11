import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  getAdminAuthConfig,
  isAdminSessionValid,
} from "@/lib/admin-auth";
import { isSharedConfiguration, saveSharedConfiguration } from "@/lib/shared-config";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export async function PUT(request: NextRequest) {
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
      { error: "Inicia sesión como administrador para guardar los cambios." },
      { status: 401, headers: NO_STORE },
    );
  }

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

  try {
    await saveSharedConfiguration(payload.settings, payload.shirts);
    return NextResponse.json({ saved: true }, { headers: NO_STORE });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No fue posible guardar los cambios.";
    console.error("PUT /api/admin/config failed:", error);
    return NextResponse.json({ error: message }, { status: 503, headers: NO_STORE });
  }
}
