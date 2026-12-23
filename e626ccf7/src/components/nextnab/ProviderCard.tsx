import { Link } from "@tanstack/react-router";
import { BadgeCheck, Clock, MapPin, Star } from "lucide-react";
import type { ProviderWithCategory } from "@/types";
import { card } from "@/lib/design-system";
import { inr } from "@/lib/format";
import { formatDaysSummary, formatTimingRange, parseProviderBioHours } from "@/lib/stores";
import { cn } from "@/lib/utils";

export function ProviderCard({ provider }: { provider: ProviderWithCategory }) {
  const { openingTime, closingTime } = parseProviderBioHours(provider.bio);
  const timingRange = formatTimingRange(openingTime, closingTime);
  const daysSummary = formatDaysSummary(provider.available_days);
  return (
    <Link
      to="/provider/$slug"
      params={{ slug: provider.slug }}
      className={cn(
        card,
        "flex flex-col gap-3 p-4 hover:shadow-card-hover sm:flex-row sm:gap-4 sm:p-5",
      )}
    >
      <div className="flex min-w-0 flex-1 gap-3.5 sm:gap-4">
        <div className="size-14 shrink-0 overflow-hidden rounded-2xl bg-secondary sm:size-16">
          {provider.avatar_url ? (
            <img
              src={provider.avatar_url}
              alt={provider.full_name}
              className="size-full object-cover"
            />
          ) : (
            <span className="grid size-full place-items-center font-display text-xl font-bold text-muted-foreground/60">
              {provider.full_name.slice(0, 1)}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate font-display text-base font-bold">{provider.full_name}</p>
            {provider.is_verified && <BadgeCheck className="size-4 shrink-0 text-primary" />}
          </div>
          <p className="truncate text-xs font-semibold text-primary">{provider.category?.name}</p>
          {provider.headline && (
            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{provider.headline}</p>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-semibold text-foreground">
              <Star className="size-3.5 fill-current text-brand" />{" "}
              {Number(provider.rating).toFixed(1)}
            </span>
            <span>{provider.jobs_done}+ jobs</span>
            <span>{provider.experience_years} yrs exp</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" /> {provider.city}
            </span>
          </div>
          <div className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full bg-surface-low px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
            <Clock className="size-3 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">
              {timingRange ? `${timingRange} · ${daysSummary}` : daysSummary}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border/60 pt-2.5 sm:block sm:shrink-0 sm:border-t-0 sm:pt-0 sm:text-right">
        <div>
          <p className="text-xs text-muted-foreground">Visit fee</p>
          <p className="font-display text-base font-extrabold">
            {inr(provider.base_visit_fee ?? 0)}
          </p>
        </div>
        {provider.is_online && (
          <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-1 text-[10px] font-bold text-primary sm:mt-2">
            Available
          </span>
        )}
      </div>
    </Link>
  );
}
