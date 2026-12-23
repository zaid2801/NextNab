import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Apple,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Cookie,
  CupSoda,
  Milk,
  Pencil,
  Pill,
  ShoppingCart,
  Sparkles,
  SprayCan,
  ShoppingBasket,
  Zap,
} from "lucide-react";
import groceriesImage from "@/assets/groceries.jpg";
import { PageShell } from "@/components/nextnab/PageShell";
import { ProductCard } from "@/components/nextnab/ProductCard";
import { Button } from "@/components/nextnab/Button";
import { PromoSlider, type PromoSlide } from "@/components/nextnab/PromoSlider";
import { SuggestedRail, ShopLocalSection } from "@/components/nextnab/home/SuggestedRail";
import { ErrorState, LoadingState } from "@/components/nextnab/States";
import { useProductCategories, useProducts } from "@/hooks/useCatalog";
import { useCart } from "@/hooks/useCart";
import { useAuth } from "@/hooks/useAuth";
import { container } from "@/lib/design-system";
import { discountPercent } from "@/lib/format";
import { groupProductsByVariant } from "@/lib/product-groups";
import { isStoreOpen, useNowTick } from "@/lib/stores";
import { cn } from "@/lib/utils";

const title = "Groceries & Essentials — NextNab Latur";
const description =
  "Shop fruits, vegetables, dairy, staples and daily essentials in Latur with 20-minute NextNab delivery.";

const CATEGORY_ICONS = [
  { match: /fruit|vegetable|veg/, icon: Apple },
  { match: /dairy|milk|bread|bakery/, icon: Milk },
  { match: /snack|sweet|biscuit/, icon: Cookie },
  { match: /household|clean|home/, icon: SprayCan },
  { match: /care|beauty|personal|hygiene/, icon: Sparkles },
  { match: /beverage|drink|juice|water/, icon: CupSoda },
  { match: /medicine|med|pharmacy/, icon: Pill },
  { match: /stationery|stationary|book|pen/, icon: Pencil },
] as const;

function categoryIcon(slug: string) {
  const hit = CATEGORY_ICONS.find((entry) => entry.match.test(slug));
  return hit?.icon ?? ShoppingBasket;
}

const PROMO_SLIDES: PromoSlide[] = [
  {
    badge: "Fresh arrivals",
    title: "Fruits & veg, farm to door",
    subtitle: "Hand-picked produce from farms around Latur, delivered in 20 minutes.",
    ctaLabel: "Shop fruits & veg",
    to: "/groceries",
    search: { category: "fruits-veg" },
    gradient: "from-[#00603f] via-[#0a8f63] to-[#35c98d]",
    icon: Apple,
  },
  {
    badge: "Deal of the day",
    title: "Dairy & breakfast under ₹99",
    subtitle: "Milk, curd, paneer and bread — stocked fresh every single morning.",
    ctaLabel: "Browse dairy",
    to: "/groceries",
    search: { category: "dairy" },
    gradient: "from-[#3d0087] via-[#5300b7] to-[#8b5cf6]",
    icon: Milk,
  },
  {
    badge: "Stock up & save",
    title: "Snacks week, sorted",
    subtitle: "Chips, biscuits, juices and cold drinks at local-store prices.",
    ctaLabel: "See snacks",
    to: "/groceries",
    search: { category: "snacks" },
    gradient: "from-[#9a3412] via-[#c2540a] to-[#f59e0b]",
    icon: Cookie,
  },
];

export const Route = createFileRoute("/groceries")({
  validateSearch: (search: Record<string, unknown>): { category?: string } =>
    typeof search["category"] === "string" ? { category: search["category"] } : {},
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GroceriesPage,
});

function GroceriesPage() {
  const { category: initialCategory } = Route.useSearch();
  const [category, setCategory] = useState(initialCategory ?? "all");
  const [showAll, setShowAll] = useState(true);
  const { data: categories = [], isLoading: categoriesLoading } = useProductCategories();
  const { data: products = [], isLoading, isError, refetch } = useProducts(category, "");
  const { user } = useAuth();
  const { lines, addItem, setQuantity, count } = useCart();
  const now = useNowTick();

  const busy = addItem.isPending || setQuantity.isPending;
  const deals = products.filter((product) => discountPercent(product.mrp, product.price) > 0);
  const visible = showAll ? products : deals;
  const groupedVisible = groupProductsByVariant(visible);

  const scrollToDeals = () => {
    document.getElementById("deals")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <PageShell>
      <div className="sticky top-[114px] z-40 border-b border-border/60 bg-background/90 backdrop-blur-xl md:top-16">
        <div className={`${container} flex gap-2 overflow-x-auto py-3`}>
          <CategoryPill active={category === "all"} onClick={() => setCategory("all")}>
            <ShoppingBasket className="size-4" aria-hidden="true" />
            All
          </CategoryPill>
          {categories.map((cat) => {
            const Icon = categoryIcon(cat.slug);
            return (
              <CategoryPill
                key={cat.id}
                active={category === cat.slug}
                onClick={() => setCategory(cat.slug)}
              >
                <Icon className="size-4" aria-hidden="true" />
                {cat.name}
              </CategoryPill>
            );
          })}
          {categoriesLoading && <span className="px-2 text-sm text-muted-foreground">…</span>}
        </div>
      </div>

      <GroceriesHeroCarousel count={count} onStartShopping={scrollToDeals} />

      <section id="deals" className={`${container} scroll-mt-32 py-10`}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold sm:text-2xl">
            {showAll ? "All Products" : "Deals of the Day"}
          </h2>
          {deals.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAll((value) => !value)}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
            >
              {showAll ? `Deals of the Day (${deals.length})` : "View All"}{" "}
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {!user && (
          <p className="mt-3 text-xs text-muted-foreground">
            <Link to="/login" className="font-bold text-primary hover:underline">
              Sign in
            </Link>{" "}
            to add items to your cart and check out.
          </p>
        )}

        {isLoading ? (
          <LoadingState label="Loading products…" className="py-16" />
        ) : isError ? (
          <ErrorState
            title="Couldn't load products"
            action={<Button onClick={() => void refetch()}>Try again</Button>}
          />
        ) : visible.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {showAll
              ? "No products in this category yet — check back soon."
              : "No active deals in this category right now. Tap View All to browse everything."}
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {groupedVisible.map((group) => {
              const product = group.primary;
              const storeClosed = !product.store || !isStoreOpen(product.store, now);
              return (
                <ProductCard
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
        )}
      </section>

      <SuggestedRail mode="grocery" />
      <ShopLocalSection />
    </PageShell>
  );
}

function GroceriesHeroCarousel({
  count,
  onStartShopping,
}: {
  count: number;
  onStartShopping: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const dragX = useRef<number | null>(null);
  const slideCount = 2;

  const go = useCallback(
    (next: number) => setIndex(((next % slideCount) + slideCount) % slideCount),
    [slideCount],
  );

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % slideCount), 5000);
    return () => window.clearInterval(timer);
  }, [paused, slideCount]);

  return (
    <section className={`${container} pt-6`}>
      <div
        role="group"
        aria-roledescription="carousel"
        aria-label="Featured grocery promotions"
        className="group/hero relative overflow-hidden rounded-[2rem] shadow-card"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
        onPointerDown={(event) => {
          dragX.current = event.clientX;
        }}
        onPointerUp={(event) => {
          if (dragX.current === null) return;
          const delta = event.clientX - dragX.current;
          dragX.current = null;
          if (Math.abs(delta) > 40) go(index + (delta < 0 ? 1 : -1));
        }}
      >
        <Link
          to="/cart"
          aria-label={`Open cart, ${count} items`}
          className="absolute right-4 top-4 z-20 grid size-11 place-items-center rounded-full bg-card text-primary shadow-card transition-transform hover:scale-105 sm:right-5 sm:top-5 sm:size-14"
        >
          <ShoppingCart className="size-5 sm:size-6" aria-hidden="true" />
          {count > 0 && (
            <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-destructive px-1.5 text-[11px] font-bold text-destructive-foreground sm:min-w-6 sm:text-xs">
              {count}
            </span>
          )}
        </Link>

        <div
          className="flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {/* Slide 1: Groceries in 20 Minutes */}
          <div aria-hidden={index !== 0} className="relative w-full shrink-0 overflow-hidden">
            <img
              src={groceriesImage}
              alt="Fresh groceries flying over a kitchen counter"
              className={cn(
                "absolute inset-0 size-full object-cover transition-transform duration-1000 ease-out",
                index === 0 ? "scale-100" : "scale-105",
              )}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#121c2a]/85 via-[#121c2a]/40 to-transparent" />

            <div className="relative flex min-h-[300px] flex-col items-start justify-center gap-3.5 p-6 pb-12 pr-16 sm:min-h-[380px] sm:gap-4 sm:p-10 sm:pb-12 sm:pr-20 lg:min-h-[440px] lg:p-12">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#6ffbbe] px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-[#00432b]">
                <Zap className="size-3.5" aria-hidden="true" /> Lightning fast
              </span>
              <h1 className="font-display text-3xl font-extrabold leading-tight text-white sm:text-4xl lg:text-5xl">
                Groceries in
                <br />
                <span className="text-[#6ffbbe]">20 Minutes</span>
              </h1>
              <p className="max-w-md text-sm text-white/85 sm:text-base">
                Fresh produce, daily essentials, and local favorites delivered straight to your door
                in Latur.
              </p>
              <Button size="lg" className="mt-1 sm:mt-2" onClick={onStartShopping}>
                Start Shopping <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          {/* Slide 2: Your Neighborhood, Delivered */}
          <div
            aria-hidden={index !== 1}
            className="relative w-full shrink-0 overflow-hidden bg-gradient-to-br from-primary via-brand to-[#9a63f2] text-primary-foreground"
          >
            <span
              aria-hidden="true"
              className="animate-nn-float-slow pointer-events-none absolute -left-12 -top-16 size-64 rounded-full bg-white/10 blur-2xl"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-20 right-16 size-56 rounded-full bg-white/10 blur-2xl"
            />

            <div className="relative grid min-h-[300px] grid-cols-[minmax(0,1fr)_116px] items-center gap-4 p-6 pb-12 pt-14 sm:min-h-[380px] sm:grid-cols-[minmax(0,1fr)_220px] sm:gap-6 sm:p-10 sm:pb-12 sm:pr-20 md:grid-cols-[minmax(0,1fr)_270px] lg:min-h-[440px] lg:gap-10 lg:p-12 lg:pr-24">
              <div>
                <h2 className="font-display text-2xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">
                  Your Neighborhood,
                  <br />
                  Delivered.
                </h2>
                <p className="mt-2.5 text-sm font-medium text-primary-foreground/90 sm:mt-3 sm:text-base lg:text-lg">
                  30 Min Guaranteed.
                </p>
                <Button
                  size="lg"
                  onClick={onStartShopping}
                  className="mt-4 bg-card text-primary shadow-soft hover:bg-secondary sm:mt-6"
                >
                  ORDER NOW <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
              <div
                className={cn(
                  "mx-auto w-full max-w-[116px] transition-all duration-700 sm:max-w-[220px] md:max-w-[260px]",
                  index === 1 ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0",
                )}
              >
                <img
                  src="/delivery-hero.png"
                  alt="NextNab delivery rider on a scooter"
                  className="animate-nn-float-slow w-full rounded-2xl bg-white/95 object-contain p-1.5 shadow-soft sm:p-2"
                />
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          aria-label="Previous banner"
          onClick={() => go(index - 1)}
          className="absolute left-3 top-1/2 z-20 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/25 text-white opacity-0 backdrop-blur transition-opacity duration-300 hover:bg-black/45 focus-visible:opacity-100 group-hover/hero:opacity-100"
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Next banner"
          onClick={() => go(index + 1)}
          className="absolute right-3 top-1/2 z-20 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/25 text-white opacity-0 backdrop-blur transition-opacity duration-300 hover:bg-black/45 focus-visible:opacity-100 group-hover/hero:opacity-100"
        >
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>

        <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
          {[0, 1].map((dot) => (
            <button
              key={dot}
              type="button"
              aria-label={`Show banner ${dot + 1}`}
              aria-current={dot === index}
              onClick={() => go(dot)}
              className={cn(
                "h-2 rounded-full transition-all duration-500",
                dot === index ? "w-7 bg-white" : "w-2 bg-white/50 hover:bg-white/80",
              )}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function CategoryPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors",
        active
          ? "bg-primary text-primary-foreground shadow-brand"
          : "bg-secondary text-foreground hover:bg-accent hover:text-primary",
      )}
    >
      {children}
    </button>
  );
}
