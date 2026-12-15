import "server-only";
import { createClient } from "@supabase/supabase-js";
import { DEFAULT_SETTINGS, DEFAULT_SHIRTS } from "@/lib/pricing";
import type { QuoteSettings, ShirtReference } from "@/lib/quote";

const TABLE_NAME = "cotizador_config";

export type SharedConfiguration = {
  settings: QuoteSettings;
  shirts: ShirtReference[];
  initialized: boolean;
};

export function getSupabaseClient() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el servidor.");
  }

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function readSharedConfiguration(): Promise<SharedConfiguration> {
  const { data, error } = await getSupabaseClient()
    .from(TABLE_NAME)
    .select("settings, shirts")
    .eq("id", 1)
    .maybeSingle();

  if (error) throw new Error(`No fue posible leer la configuración compartida: ${error.message}`);
  if (!data) {
    return {
      settings: DEFAULT_SETTINGS,
      shirts: DEFAULT_SHIRTS,
      initialized: false,
    };
  }
  if (!isSharedConfiguration(data)) {
    throw new Error("La configuración guardada en Supabase tiene un formato inválido.");
  }

  return {
    settings: data.settings,
    shirts: data.shirts,
    initialized: true,
  };
}

export async function saveSharedConfiguration(
  settings: QuoteSettings,
  shirts: ShirtReference[],
): Promise<void> {
  const { error } = await getSupabaseClient().from(TABLE_NAME).upsert(
    {
      id: 1,
      settings,
      shirts,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );

  if (error) throw new Error(`No fue posible guardar la configuración compartida: ${error.message}`);
}

export function isSharedConfiguration(value: unknown): value is {
  settings: QuoteSettings;
  shirts: ShirtReference[];
} {
  if (typeof value !== "object" || value === null || !("settings" in value) || !("shirts" in value)) {
    return false;
  }

  const { settings, shirts } = value;
  if (!isQuoteSettings(settings) || !Array.isArray(shirts) || shirts.length > 100) return false;

  return shirts.every(
    (shirt) =>
      typeof shirt === "object" &&
      shirt !== null &&
      "id" in shirt &&
      typeof shirt.id === "string" &&
      shirt.id.length > 0 &&
      shirt.id.length <= 100 &&
      "name" in shirt &&
      typeof shirt.name === "string" &&
      shirt.name.trim().length > 0 &&
      shirt.name.length <= 100 &&
      "cost" in shirt &&
      typeof shirt.cost === "number" &&
      Number.isFinite(shirt.cost) &&
      shirt.cost >= 0 &&
      "active" in shirt &&
      typeof shirt.active === "boolean",
  );
}

function isQuoteSettings(value: unknown): value is QuoteSettings {
  if (typeof value !== "object" || value === null) return false;

  const settings = value as Record<string, unknown>;
  const nonNegativeNumbers = [
    "dtfMeterCost",
    "dtfWastePercent",
    "dtfProfitPercent",
    "shirtProfitPercent",
  ];
  const strings = [
    "businessName",
    "slogan",
    "whatsapp",
    "email",
    "city",
    "mapsUrl",
    "sheetsWebhook",
  ];

  return (
    nonNegativeNumbers.every(
      (key) =>
        typeof settings[key] === "number" &&
        Number.isFinite(settings[key]) &&
        (settings[key] as number) >= 0,
    ) &&
    strings.every(
      (key) => typeof settings[key] === "string" && (settings[key] as string).length <= 2000,
    )
  );
}
