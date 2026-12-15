import "server-only";
import {
  DEFAULT_BUSINESS,
  type PublicConfiguration,
  type QuoteSettings,
  type ShirtReference,
} from "@/lib/quote";

const DTF_ROLL_AREA_CM2 = 58 * 100;

// Estos valores incluyen costos: no deben importarse desde componentes del cliente.
export const DEFAULT_SETTINGS: QuoteSettings = {
  ...DEFAULT_BUSINESS,
  dtfMeterCost: 25000,
  dtfWastePercent: 10,
  dtfProfitPercent: 50,
  shirtProfitPercent: 50,
  sheetsWebhook: "",
};

export const DEFAULT_SHIRTS: ShirtReference[] = [
  { id: "polo", name: "Polo", cost: 20000, active: true },
  { id: "oversize", name: "Oversize", cost: 20000, active: true },
  { id: "regular", name: "Regular", cost: 30000, active: true },
  { id: "crop-top", name: "Crop Top", cost: 40000, active: true },
];

export function toPublicConfiguration(
  settings: QuoteSettings,
  shirts: ShirtReference[],
  initialized: boolean,
): PublicConfiguration {
  return {
    business: {
      businessName: settings.businessName,
      slogan: settings.slogan,
      whatsapp: settings.whatsapp,
      email: settings.email,
      city: settings.city,
      mapsUrl: settings.mapsUrl,
    },
    shirts: shirts
      .filter((shirt) => shirt.active)
      .map(({ id, name, cost }) => ({
        id,
        name,
        price: cost * (1 + settings.shirtProfitPercent / 100),
      })),
    dtfPricePerCm2:
      (settings.dtfMeterCost / DTF_ROLL_AREA_CM2) *
      (1 + settings.dtfWastePercent / 100) *
      (1 + settings.dtfProfitPercent / 100),
    initialized,
  };
}
