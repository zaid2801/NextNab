import { useEffect, useState } from "react";
import type { Store } from "@/types";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function formatTime12h(value: string | null | undefined): string {
  if (!value) return "--:--";
  const [rawHour, rawMin] = value.split(":").map(Number);
  if (
    rawHour === undefined ||
    rawMin === undefined ||
    !Number.isFinite(rawHour) ||
    !Number.isFinite(rawMin)
  ) {
    return value;
  }
  const period = rawHour >= 12 ? "PM" : "AM";
  const hour12 = rawHour % 12 === 0 ? 12 : rawHour % 12;
  return `${hour12}:${String(rawMin).padStart(2, "0")} ${period}`;
}

export function formatTimingRange(
  openingTime: string | null | undefined,
  closingTime: string | null | undefined,
): string | null {
  if (!openingTime || !closingTime) return null;
  return `${formatTime12h(openingTime)} – ${formatTime12h(closingTime)}`;
}

export function formatDaysSummary(days: string[] | null | undefined): string {
  if (!days || days.length === 0) return "Closed all week";
  if (days.length === 7) return "Open daily (Mon–Sun)";
  if (days.length === 6 && !days.includes("Sun")) {
    return "Mon–Sat";
  }
  return days.join(", ");
}

const HOURS_TAG_RE = /\n?\[Hours:\s*([0-2]\d:[0-5]\d)\s*-\s*([0-2]\d:[0-5]\d)\]\s*$/i;

export function parseProviderBioHours(bio: string | null | undefined): {
  cleanBio: string;
  openingTime: string | null;
  closingTime: string | null;
} {
  const raw = bio ?? "";
  const match = raw.match(HOURS_TAG_RE);
  if (!match) {
    return { cleanBio: raw, openingTime: null, closingTime: null };
  }
  return {
    cleanBio: raw.replace(HOURS_TAG_RE, "").trim(),
    openingTime: match[1] ?? null,
    closingTime: match[2] ?? null,
  };
}

export function buildProviderBioWithHours(
  bio: string | null | undefined,
  openingTime: string | null | undefined,
  closingTime: string | null | undefined,
): string | null {
  const { cleanBio } = parseProviderBioHours(bio);
  const tag = openingTime && closingTime ? `[Hours: ${openingTime} - ${closingTime}]` : "";
  const combined = [cleanBio, tag].filter(Boolean).join("\n").trim();
  return combined || null;
}

export type StoreOpenFields = Pick<
  Store,
  "is_online" | "is_live" | "open_days" | "opening_time" | "closing_time"
>;

export function isStoreOpen(
  store: StoreOpenFields | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!store || !store.is_online || !store.is_live) return false;
  const today = DAY_NAMES[now.getDay()];
  if (!today || !store.open_days.includes(today)) return false;
  if (!store.opening_time || !store.closing_time) return true;
  const minutes = (value: string) => {
    const [hours, mins] = value.split(":").map(Number);
    return (hours || 0) * 60 + (mins || 0);
  };
  const current = now.getHours() * 60 + now.getMinutes();
  const open = minutes(store.opening_time);
  const close = minutes(store.closing_time);
  if (open === close) return false;
  return close > open ? current >= open && current < close : current >= open || current < close;
}

/**
 * Re-renders consumers on an interval so schedule-based open/closed badges
 * update automatically without needing a manual page refresh.
 */
export function useNowTick(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export function distanceKm(
  aLat: number | null,
  aLng: number | null,
  bLat: number | null,
  bLng: number | null,
): number | null {
  if (aLat == null || aLng == null || bLat == null || bLng == null) return null;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earth = 6371;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * earth * Math.asin(Math.sqrt(h)) * 10) / 10;
}

export function formatKm(km: number | null): string | null {
  return km == null ? null : `${km.toFixed(1)} km`;
}
