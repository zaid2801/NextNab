import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import type { Product, ProductWithStore, ProviderWithCategory } from "@/types";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/hooks/useCart";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "@/hooks/useLocation";
import { useStores } from "@/hooks/useCatalog";
import { useRealtimeInvalidation } from "@/hooks/useRealtime";
import { WishlistButton } from "@/components/nextnab/WishlistButton";
import { QuantityStepper } from "@/components/nextnab/QuantityStepper";
import { ProviderCard } from "@/components/nextnab/ProviderCard";
import { StoreCard } from "@/components/nextnab/StoreCard";
import { ErrorState, LoadingState } from "@/components/nextnab/States";
import { Button } from "@/components/nextnab/Button";
import { card, container } from "@/lib/design-system";
import { groupProductsByVariant } from "@/lib/product-groups";
import { distanceKm, isStoreOpen, useNowTick } from "@/lib/stores";
import { inr } from "@/lib/format";
import { cn } from "@/lib/utils";

export function SuggestedRail({ mode }: { mode: "grocery" | "services" }) {
  return (
    <section className={`${container} pt-10`} aria-labelledby="suggested-heading">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-primary">
        Nearby favorites
      </p>
      <h2 id="suggested-heading" className="mt-1 font-display text-xl font-extrabold sm:text-2xl">
        {mode === "grocery" ? "Suggested for You" : "Trusted pros near you"}
      </h2>
      {mode === "grocery" ? <ProductRail /> : <ProviderRail />}
    </section>
  );
}

function useSuggestedProducts() {
  useRealtimeInvalidation("suggested-products-stores", ["stores", "products"], ["products"]);
  return useQuery({
    queryKey: ["products", "suggested"],
    staleTime: 0,
    refetchInterval: 15_000,
    queryFn: async (): Promise<ProductWithStore[]> => {
      const { data, error } = await supabase
        .from("products")
        .select(
          "*, store:stores!inner(id, name, slug, is_online, is_live, opening_time, closing_time, open_days)",
        )
        .eq("is_live", true)
        .eq("store.is_live", true)
        .gt("stock", 0)
        .order("created_at", { ascending: false })
        .limit(12);
      if (error) throw error;
      return (data ?? []) as ProductWithStore[];
    },
  });
}

function ProductRail() {
  const { user } = useAuth();
  const { lines, addItem, setQuantity } = useCart();
  const products = useSuggestedProducts();
  const now = useNowTick();
  const groups = useMemo(() => groupProductsByVariant(products.data ?? []), [products.data]);

  if (products.isLoading) {
    return <LoadingState label="Loading suggestions…" className="py-10" />;
  }
  if (products.isError) {
    return (
      <ErrorState
        title="Couldn't load suggestions"
        action={<Button onClick={() => void products.refetch()}>Try again</Button>}
      />
    );
  }
  if (groups.length === 0) {
    return (
      <p className="py-10 text-sm text-muted-foreground">
        No products available yet — check back soon.
      </p>
    );
  }

  const busy = addItem.isPending || setQuantity.isPending;

  return (
    <>
      {!user && (
        <p className="mt-3 text-xs text-muted-foreground">
          <Link to="/login" className="font-bold text-primary hover:underline">
            Sign in
          </Link>{" "}
          to add items to your cart.
        </p>
      )}
      <div className="-mx-4 mt-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {groups.map((group) => {
          const product = group.primary;
          const storeClosed = !product.store || !isStoreOpen(product.store, now);
          return (
            <SuggestedProductCard
              key={group.key}
              product={product}
              variants={group.variants}
              getQuantity={(id) => lines.find((item) => item.product_id === id)?.quantity ?? 0}
              busy={busy}
              storeClosed={storeClosed}
              onAdd={(id) => addItem.mutate({ productId: id })}
              onQuantityChange={(id, next) => {
                const line = lines.find((item) => item.product_id === id);
                if (line) setQuantity.mutate({ itemId: line.id, quantity: next });
              }}
            />
          );
        })}
      </div>
    </>
  );
}

function SuggestedProductCard({
  product,
  variants,
  getQuantity,
  busy,
  storeClosed = false,
  onAdd,
  onQuantityChange,
}: {
  product: Product;
  variants: Product[];
  getQuantity: (productId: string) => number;
  busy: boolean;
  storeClosed?: boolean;
  onAdd: (productId: string) => void;
  onQuantityChange: (productId: string, next: number) => void;
}) {
  const [selectedId, setSelectedId] = useState(product.id);
  const active = variants.find((item) => item.id === selectedId) ?? product;
  const quantity = getQuantity(active.id);
  const imageUrl = active.image_url ?? product.image_url;
  const out = active.stock <= 0;

  return (
    <div className={cn(card, "relative w-44 shrink-0 p-3")}>
      <WishlistButton productId={active.id} className="absolute right-2 top-2 z-10" />
      <Link
        to="/product/$slug"
        params={{ slug: active.slug }}
        className="mx-auto block size-28 overflow-hidden rounded-full bg-secondary"
      >
        {imageUrl ? (
          <img src={imageUrl} alt={active.name} loading="lazy" className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center font-display text-2xl font-bold text-muted-foreground/40">
            {active.name.slice(0, 1)}
          </span>
        )}
      </Link>
      <Link
        to="/product/$slug"
        params={{ slug: active.slug }}
        className="mt-3 line-clamp-1 block text-center font-display text-sm font-bold hover:text-primary"
      >
        {active.name}
      </Link>
      {variants.length > 1 ? (
        <div className="mt-1.5 flex flex-wrap justify-center gap-1">
          {variants.map((variant) => (
            <button
              key={variant.id}
              type="button"
              onClick={() => setSelectedId(variant.id)}
              className={cn(
                "rounded-full border px-1.5 py-0.5 text-[10px] font-bold transition-colors",
                variant.id === active.id
                  ? "border-primary bg-accent text-primary"
                  : "border-border bg-background text-muted-foreground",
              )}
            >
              {variant.unit}
            </button>
          ))}
        </div>
      ) : (
        <p className="mt-0.5 text-center text-[11px] text-muted-foreground">{active.unit}</p>
      )}
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="font-display text-sm font-extrabold">{inr(active.price)}</span>
        {storeClosed ? (
          <span className="rounded-full bg-secondary px-2 py-1 text-[10px] font-bold text-muted-foreground">
            Closed
          </span>
        ) : out ? (
          <span className="rounded-full bg-secondary px-2 py-1 text-[10px] font-bold text-muted-foreground">
            Out of stock
          </span>
        ) : quantity > 0 ? (
          <QuantityStepper
            quantity={quantity}
            onChange={(next) => onQuantityChange(active.id, next)}
            disabled={busy}
          />
        ) : (
          <button
            type="button"
            onClick={() => onAdd(active.id)}
            disabled={busy}
            aria-label={`Add ${active.name} (${active.unit}) to cart`}
            className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground shadow-brand transition-colors hover:bg-brand disabled:opacity-50"
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function ProviderRail() {
  const providers = useQuery({
    queryKey: ["providers", "suggested"],
    queryFn: async (): Promise<ProviderWithCategory[]> => {
      const { data, error } = await supabase
        .from("service_providers")
        .select("*, category:service_categories(*)")
        .eq("is_verified", true)
        .order("rating", { ascending: false })
        .limit(6);
      if (error) throw error;
      return (data ?? []) as ProviderWithCategory[];
    },
  });

  if (providers.isLoading) {
    return <LoadingState label="Loading professionals…" className="py-10" />;
  }
  if (providers.isError) {
    return (
      <ErrorState
        title="Couldn't load professionals"
        action={<Button onClick={() => void providers.refetch()}>Try again</Button>}
      />
    );
  }
  const rows = providers.data ?? [];
  if (rows.length === 0) {
    return (
      <p className="py-10 text-sm text-muted-foreground">
        No verified professionals yet — check back soon.
      </p>
    );
  }

  return (
    <div className="-mx-4 mt-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      {rows.map((provider) => (
        <div key={provider.id} className="w-72 shrink-0">
          <ProviderCard provider={provider} />
        </div>
      ))}
    </div>
  );
}

export function ShopLocalSection() {
  const stores = useStores();
  const { reference, selected, label } = useLocation();

  const rows = useMemo(() => {
    const list = stores.data ?? [];
    return [...list].sort((a, b) => {
      const da =
        distanceKm(
          reference?.latitude ?? null,
          reference?.longitude ?? null,
          a.latitude,
          a.longitude,
        ) ?? Number.MAX_SAFE_INTEGER;
      const db =
        distanceKm(
          reference?.latitude ?? null,
          reference?.longitude ?? null,
          b.latitude,
          b.longitude,
        ) ?? Number.MAX_SAFE_INTEGER;
      return da - db;
    });
  }, [stores.data, reference]);

  return (
    <section className={`${container} py-10`} aria-labelledby="shop-local-heading">
      <div className="flex items-center justify-between gap-3">
        <h2 id="shop-local-heading" className="font-display text-xl font-extrabold sm:text-2xl">
          Shop Local
        </h2>
        <p className="text-xs font-semibold text-muted-foreground">
          {stores.data?.length ?? 0} Shops Near You in {selected?.area ?? label}
        </p>
      </div>

      {stores.isLoading ? (
        <LoadingState label="Finding shops near you…" className="py-10" />
      ) : stores.isError ? (
        <ErrorState
          title="Couldn't load shops"
          action={<Button onClick={() => void stores.refetch()}>Try again</Button>}
        />
      ) : rows.length === 0 ? (
        <p className="py-10 text-sm text-muted-foreground">
          No live stores yet — partner shops will appear here once approved.
        </p>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {rows.map((store) => (
            <StoreCard key={store.id} store={store} />
          ))}
        </div>
      )}
    </section>
  );
}
