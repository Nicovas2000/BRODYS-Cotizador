import { NextRequest, NextResponse } from "next/server";
import { toPublicConfiguration } from "@/lib/pricing";
import { areDimensionsValid, calculateQuote, isQuantityValid } from "@/lib/quote";
import { QUOTE_REQUEST_LIMIT, registerAttempt } from "@/lib/rate-limit";
import { readSharedConfiguration } from "@/lib/shared-config";
import { sendToSheets, toSheetText } from "@/lib/sheets";

type QuoteRequest = {
  customerName: string;
  customerPhone: string;
  shirtId: string;
  width: number;
  height: number;
  quantity: number;
};

function isText(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maxLength;
}

function isQuoteRequest(value: unknown): value is QuoteRequest {
  if (typeof value !== "object" || value === null) return false;
  const { customerName, customerPhone, shirtId, width, height, quantity } = value as Record<string, unknown>;
  return (
    isText(customerName, 200) &&
    isText(customerPhone, 50) &&
    isText(shirtId, 100) &&
    typeof width === "number" &&
    typeof height === "number" &&
    areDimensionsValid(width, height) &&
    typeof quantity === "number" &&
    isQuantityValid(quantity)
  );
}

/** Registra la solicitud en Google Sheets con el precio recalculado en el servidor. */
export async function POST(request: NextRequest) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "La solicitud no tiene un formato válido." }, { status: 400 });
  }
  if (!isQuoteRequest(payload)) {
    return NextResponse.json({ error: "Revisa los datos de la cotización." }, { status: 400 });
  }

  const retryAfter = await registerAttempt(request, QUOTE_REQUEST_LIMIT);
  if (retryAfter > 0) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes. Inténtalo más tarde." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  try {
    const { settings, shirts, initialized } = await readSharedConfiguration();
    if (!settings.sheetsWebhook.trim()) return NextResponse.json({ recorded: false });

    const configuration = toPublicConfiguration(settings, shirts, initialized);
    const shirt = configuration.shirts.find((entry) => entry.id === payload.shirtId);
    if (!initialized || !shirt) {
      return NextResponse.json({ error: "Esa referencia ya no está disponible." }, { status: 409 });
    }

    const { width, height, quantity } = payload;
    const quote = calculateQuote({
      width,
      height,
      quantity,
      shirtPrice: shirt.price,
      dtfPricePerCm2: configuration.dtfPricePerCm2,
    });
    await sendToSheets(settings.sheetsWebhook, {
      fecha: new Date().toISOString(),
      cliente: toSheetText(payload.customerName.trim()),
      telefono: toSheetText(payload.customerPhone.trim()),
      referencia: shirt.name,
      ancho_cm: width,
      alto_cm: height,
      cantidad: quantity,
      precio_unitario: quote.unitPrice,
      total: quote.total,
    });
    return NextResponse.json({ recorded: true });
  } catch (error) {
    console.error("POST /api/quote-request failed:", error);
    return NextResponse.json({ error: "No fue posible registrar la solicitud." }, { status: 502 });
  }
}
