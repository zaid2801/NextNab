import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import type { Product } from "@/types";
import { discountPercent, inr } from "@/lib/format";
import { QuantityStepper } from "./QuantityStepper";
import { cn } from "@/lib/utils";

export function ProductCard({
  product,
  variants,
  quantity = 0,
  getQuantity,
  onAdd,
  onQuantityChange,
  busy,
  storeClosed = false,
  className,
}: {
  product: Product;
  variants?: Product[];
  quantity?: number;
  getQuantity?: (productId: string) => number;
  onAdd: (productId: string) => void;
  onQuantityChange: (productId: string, next: number) => void;
  busy?: boolean;
  storeClosed?: boolean;
  className?: string;
}) {
  const options = variants && variants.length > 0 ? variants : [product];
  const [selectedId, setSelectedId] = useState(product.id);
  const active = options.find((item) => item.id === selectedId) ?? product;
  const activeQuantity = getQuantity ? getQuantity(active.id) : quantity;
  const imageUrl = active.image_url ?? product.image_url;
  const off = discountPercent(active.mrp, active.price);
  const out = active.stock <= 0;

  return (
    <div
      className={cn(
        "relative flex flex-col rounded-2xl border border-border/60 bg-card p-3 shadow-soft transition-shadow duration-300 hover:shadow-card-hover",
        className,
      )}
    >
      {off > 0 && (
        <span className="absolute left-2 top-2 z-10 rounded-full bg-destructive px-2.5 py-1 text-[11px] font-bold text-destructive-foreground shadow-soft">
          -{off}%
        </span>
      )}

      <Link
        to="/product/$slug"
        params={{ slug: active.slug }}
        className="block aspect-square w-full overflow-hidden rounded-xl bg-secondary"
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={active.name}
            loading="lazy"
            className="size-full object-cover object-center transition-transform duration-500 hover:scale-105"
          />
        ) : (
          <div className="grid size-full place-items-center font-display text-3xl font-bold text-muted-foreground/40">
            {active.name.slice(0, 1)}
          </div>
        )}
      </Link>

      <Link
        to="/product/$slug"
        params={{ slug: active.slug }}
        className="mt-3 line-clamp-2 min-h-[2.5rem] font-display text-sm font-bold leading-snug hover:text-primary"
      >
        {active.name}
      </Link>

      {options.length > 1 ? (
        <div className="mt-1.5 flex flex-wrap gap-1" role="group" aria-label="Weight options">
          {options.map((variant) => {
            const selected = variant.id === active.id;
            const variantOut = variant.stock <= 0;
            return (
              <button
                key={variant.id}
                type="button"
                onClick={() => setSelectedId(variant.id)}
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[11px] font-bold transition-colors",
                  selected
                    ? "border-primary bg-accent text-primary"
                    : "border-border bg-background text-muted-foreground hover:border-brand/50 hover:text-foreground",
                  variantOut && !selected && "opacity-60",
                )}
              >
                {variant.unit}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">{active.unit}</p>
      )}

      <div className="mt-3 flex flex-1 items-end justify-between gap-2">
        <div>
          {off > 0 && (
            <p className="text-xs text-muted-foreground line-through">{inr(active.mrp)}</p>
          )}
          <p className="font-display text-base font-extrabold text-primary">{inr(active.price)}</p>
        </div>

        {storeClosed ? (
          <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-muted-foreground">
            Store closed
          </span>
        ) : out ? (
          <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-muted-foreground">
            Out of stock
          </span>
        ) : activeQuantity > 0 ? (
          <QuantityStepper
            quantity={activeQuantity}
            onChange={(next) => onQuantityChange(active.id, next)}
            disabled={busy}
          />
        ) : (
          <button
            type="button"
            onClick={() => onAdd(active.id)}
            disabled={busy}
            aria-label={`Add ${active.name} (${active.unit}) to cart`}
            className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-primary transition-colors hover:bg-brand hover:text-primary-foreground disabled:opacity-50"
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
