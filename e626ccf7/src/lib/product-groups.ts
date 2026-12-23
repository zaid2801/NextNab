import type { Product } from "@/types";

export type ProductGroup<T extends Product = Product> = {
  key: string;
  primary: T;
  variants: T[];
};

export function normalizeProductName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Estimates numeric magnitude from a unit string (e.g. "250 g" -> 250, "1 kg" -> 1000)
 * so weight variants display in ascending pack order inside a single ProductCard.
 */
export function parseUnitWeightRank(unit: string): number {
  const match = unit
    .trim()
    .toLowerCase()
    .match(/(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|grams|l|ltr|litre|litres|ml|pc|pcs|pack|unit)?/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  const qty = Number(match[1]);
  if (!Number.isFinite(qty)) return Number.MAX_SAFE_INTEGER;
  const suffix = match[2] ?? "";
  if (
    suffix === "kg" ||
    suffix === "l" ||
    suffix === "ltr" ||
    suffix === "litre" ||
    suffix === "litres"
  ) {
    return qty * 1000;
  }
  return qty;
}

export function groupProductsByVariant<T extends Product>(products: T[]): ProductGroup<T>[] {
  const map = new Map<string, T[]>();

  for (const product of products) {
    const key = `${product.store_id ?? "none"}::${normalizeProductName(product.name)}`;
    const list = map.get(key);
    if (list) {
      list.push(product);
    } else {
      map.set(key, [product]);
    }
  }

  const groups: ProductGroup<T>[] = [];
  for (const [key, list] of map.entries()) {
    const variants = [...list].sort((a, b) => {
      const rankDiff = parseUnitWeightRank(a.unit) - parseUnitWeightRank(b.unit);
      if (rankDiff !== 0) return rankDiff;
      return Number(a.price) - Number(b.price);
    });
    const primary = variants.find((item) => item.stock > 0) ?? variants[0];
    if (primary) {
      groups.push({ key, primary, variants });
    }
  }

  return groups;
}
