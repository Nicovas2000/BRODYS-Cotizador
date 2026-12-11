export type ShirtReference = {
  id: string;
  name: string;
  cost: number;
  active: boolean;
};

export type QuoteSettings = {
  dtfMeterCost: number;
  dtfWastePercent: number;
  dtfProfitPercent: number;
  shirtProfitPercent: number;
  businessName: string;
  slogan: string;
  whatsapp: string;
  email: string;
  city: string;
  sheetsWebhook: string;
};

export type QuoteInput = {
  width: number;
  height: number;
  quantity: number;
  shirt: ShirtReference;
};

export type QuoteTotals = {
  dtfCost: number;
  dtfPrice: number;
  shirtPrice: number;
  unitPrice: number;
  total: number;
};

export const DEFAULT_SETTINGS: QuoteSettings = {
  dtfMeterCost: 25000,
  dtfWastePercent: 10,
  dtfProfitPercent: 50,
  shirtProfitPercent: 50,
  businessName: "Norte Estudio",
  slogan: "Prendas que hablan por ti.",
  whatsapp: "573000000000",
  email: "hola@norteestudio.co",
  city: "Bogotá, Colombia",
  sheetsWebhook: "",
};

export const DEFAULT_SHIRTS: ShirtReference[] = [
  { id: "polo", name: "Polo", cost: 20000, active: true },
  { id: "oversize", name: "Oversize", cost: 20000, active: true },
  { id: "regular", name: "Regular", cost: 30000, active: true },
  { id: "crop-top", name: "Crop Top", cost: 40000, active: true },
];

export function calculateQuote(input: QuoteInput, settings: QuoteSettings): QuoteTotals {
  const costPerSquareCentimeter = settings.dtfMeterCost / 5800;
  const designArea = input.width * input.height;
  const dtfCost =
    designArea *
    costPerSquareCentimeter *
    (1 + settings.dtfWastePercent / 100);
  const dtfPrice = dtfCost * (1 + settings.dtfProfitPercent / 100);
  const shirtPrice = input.shirt.cost * (1 + settings.shirtProfitPercent / 100);
  const unitPrice = shirtPrice + dtfPrice;

  return {
    dtfCost,
    dtfPrice,
    shirtPrice,
    unitPrice,
    total: unitPrice * input.quantity,
  };
}

export function formatCop(value: number): string {
  const amount = new Intl.NumberFormat("es-CO", {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
  return `$ ${amount} COP`;
}
