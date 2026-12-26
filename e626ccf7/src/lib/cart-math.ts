import type { CartLine } from "@/types";

export const DELIVERY_FEE = 20;
export const COD_HANDLING_FEE = 0;
export const DEFAULT_GST_RATE = 0.05;

/**
 * Category-wise Indian GST slab rates:
 * - 0%: Exempt fresh produce & basic milk/eggs
 * - 5%: Packaged staple food & pulses
 * - 12%: Snacks, beverages, medicines & stationery
 * - 18%: Household supplies & personal care
 */
export const GST_RATE_BY_CATEGORY_SLUG: Record<string, number> = {
  "fruits-veg": 0,
  dairy: 0,
  "pulses-dal": 0.05,
  snacks: 0.12,
  beverages: 0.12,
  medicine: 0.12,
  stationery: 0.12,
  household: 0.18,
  "personal-care": 0.18,
};

export function getProductGstRate(categorySlug: string | null | undefined): number {
  if (!categorySlug) return DEFAULT_GST_RATE;
  return GST_RATE_BY_CATEGORY_SLUG[categorySlug] ?? DEFAULT_GST_RATE;
}

export type BillSummary = {
  subtotal: number;
  savings: number;
  deliveryFee: number;
  taxes: number;
  cgst: number;
  sgst: number;
  total: number;
  freeDelivery: boolean;
  itemCount: number;
};

export function summarise(lines: CartLine[], deliveryFeeOverride?: number): BillSummary {
  const subtotal =
    Math.round(
      lines.reduce((sum, line) => sum + Number(line.product?.price ?? 0) * line.quantity, 0) * 100,
    ) / 100;
  const savings =
    Math.round(
      lines.reduce(
        (sum, line) =>
          sum +
          Math.max(0, Number(line.product?.mrp ?? 0) - Number(line.product?.price ?? 0)) *
            line.quantity,
        0,
      ) * 100,
    ) / 100;

  const deliveryFee =
    deliveryFeeOverride !== undefined ? deliveryFeeOverride : subtotal > 0 ? DELIVERY_FEE : 0;
  const freeDelivery = deliveryFee === 0;

  const rawTaxes = lines.reduce((sum, line) => {
    const lineSubtotal = Number(line.product?.price ?? 0) * line.quantity;
    const rate = getProductGstRate(line.product?.category?.slug);
    return sum + lineSubtotal * rate;
  }, 0);
  const taxes = Math.round(rawTaxes * 100) / 100;
  const cgst = Math.round((taxes / 2) * 100) / 100;
  const sgst = Math.round((taxes - cgst) * 100) / 100;
  const total = Math.round((subtotal + deliveryFee + taxes) * 100) / 100;

  return {
    subtotal,
    savings,
    deliveryFee,
    taxes,
    cgst,
    sgst,
    total,
    freeDelivery,
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
  };
}
