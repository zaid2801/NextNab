export const BUSINESS_CATEGORIES = [
  "Grocery Store",
  "Medical",
  "Stationery",
  "Bakery & Sweets",
  "Dairy & Milk",
  "Fruits & Vegetables",
  "Restaurant / Food",
  "Electronics",
  "Mobile & Accessories",
  "Clothing & Fashion",
  "Hardware & Tools",
  "Beauty & Salon",
  "Home Services",
  "Other",
] as const;

export type ShopDocumentConfig = {
  summary: string;
  licenseLabel: string;
  licensePlaceholder: string;
  licenseHint?: string;
  licenseRequired: boolean;
  proofLabel: string;
  proofHint: string;
  proofRequired: boolean;
  certificateLabel?: string;
  certificateHint?: string;
  certificateRequired: boolean;
};

const MEDICAL_DOC_CONFIG: ShopDocumentConfig = {
  summary:
    "Medical & pharmacy stores require a valid Drug Licence (Form 20/21) and Registered Pharmacist Certificate.",
  licenseLabel: "Drug licence number (Form 20 / 21)",
  licensePlaceholder: "e.g. MH-LAT-123456",
  licenseHint: "Enter your retail or wholesale drug licence number issued by FDA Maharashtra.",
  licenseRequired: true,
  proofLabel: "Drug Licence copy (Form 20 / 21)",
  proofHint: "Required — upload a clear scan or photo of your valid Drug Licence.",
  proofRequired: true,
  certificateLabel: "Registered Pharmacist Certificate",
  certificateHint:
    "Required — upload your Maharashtra State Pharmacy Council registration certificate.",
  certificateRequired: true,
};

const STATIONERY_DOC_CONFIG: ShopDocumentConfig = {
  summary:
    "Stationery shops require a Shop Act (Gumasta) or Udyam Registration certificate and registration number.",
  licenseLabel: "Shop Act / Udyam registration number",
  licensePlaceholder: "e.g. UDYAM-MH-24-0012345",
  licenseHint: "Enter your Shop Act (Gumasta), Udyam MSME, or municipal trade licence number.",
  licenseRequired: true,
  proofLabel: "Shop Act (Gumasta) / Udyam Registration copy",
  proofHint: "Required — upload your Shop Act, Udyam certificate, or municipal trade licence.",
  proofRequired: true,
  certificateLabel: "Shop storefront photo / electricity bill",
  certificateHint: "Optional — speeds up address and storefront verification.",
  certificateRequired: false,
};

const FOOD_DOC_CONFIG: ShopDocumentConfig = {
  summary:
    "Food, grocery, bakery, dairy, and produce stores require a valid FSSAI registration or licence.",
  licenseLabel: "FSSAI registration / licence number",
  licensePlaceholder: "e.g. 21524001000123",
  licenseHint: "14-digit FSSAI registration or licence number.",
  licenseRequired: true,
  proofLabel: "FSSAI Registration / Licence copy",
  proofHint: "Required — upload your valid FSSAI certificate.",
  proofRequired: true,
  certificateLabel: "Shop Act (Gumasta) / electricity bill",
  certificateHint: "Optional — helps speed up verification.",
  certificateRequired: false,
};

const GENERAL_SHOP_DOC_CONFIG: ShopDocumentConfig = {
  summary: "Please upload valid shop ownership or registration proof for verification.",
  licenseLabel: "Shop Act / Trade licence number",
  licensePlaceholder: "e.g. MH24-SA-12345",
  licenseHint: "Optional if uploading an electricity bill or rent agreement.",
  licenseRequired: false,
  proofLabel: "Shop proof (Shop Act / Gumasta / electricity bill)",
  proofHint: "Required — upload a business licence, electricity bill, or rent agreement.",
  proofRequired: true,
  certificateLabel: "Additional trade / GST document",
  certificateHint: "Optional — speeds up verification.",
  certificateRequired: false,
};

const SHOP_DOC_CONFIG_BY_CATEGORY: Record<string, ShopDocumentConfig> = {
  Medical: MEDICAL_DOC_CONFIG,
  "Medical Store": MEDICAL_DOC_CONFIG,
  Stationery: STATIONERY_DOC_CONFIG,
  "Stationery & Books": STATIONERY_DOC_CONFIG,
  "Grocery Store": FOOD_DOC_CONFIG,
  "Bakery & Sweets": FOOD_DOC_CONFIG,
  "Dairy & Milk": FOOD_DOC_CONFIG,
  "Fruits & Vegetables": FOOD_DOC_CONFIG,
  "Restaurant / Food": FOOD_DOC_CONFIG,
};

export function getShopDocumentConfig(category: string): ShopDocumentConfig {
  return SHOP_DOC_CONFIG_BY_CATEGORY[category] ?? GENERAL_SHOP_DOC_CONFIG;
}

export const SERVICE_ROLES = [
  "Plumber",
  "Electrician",
  "Carpenter",
  "Painter",
  "Mechanic",
  "AC Repair",
  "Appliance Repair",
  "Cleaning",
  "Pest Control",
  "Welder",
  "Mason / Construction",
  "Other",
] as const;

export const VEHICLE_TYPES = ["Scooter", "Bike", "Electric"] as const;

export const TIME_SLOTS = [
  "09:00 AM - 11:00 AM",
  "11:00 AM - 01:00 PM",
  "01:00 PM - 03:00 PM",
  "03:00 PM - 05:00 PM",
  "05:00 PM - 07:00 PM",
  "07:00 PM - 09:00 PM",
] as const;

export const PHONE_RE = /^[6-9]\d{9}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Strips all non-numeric characters and caps input to 10 digits for live typing. */
export function sanitizePhoneDigits(value: string): string {
  return value.replace(/\D/g, "").slice(0, 10);
}

/** Strips country code (+91) or leading 0 so autofilled numbers fit 10 digits. */
export function normalizeIndianPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits.slice(0, 10);
}

export function isValidPhone(value: string) {
  return PHONE_RE.test(value.trim());
}

export function isValidEmail(value: string) {
  return EMAIL_RE.test(value.trim());
}

export const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export type PartnerTiming = {
  opening_time: string;
  closing_time: string;
  open_days: string[];
};

const TIMING_PREFIX = "TIMING|";

export function encodePartnerTiming(timing: PartnerTiming): string {
  return `${TIMING_PREFIX}${timing.opening_time}|${timing.closing_time}|${timing.open_days.join(",")}`;
}

export function parsePartnerTiming(raw: string | null | undefined): PartnerTiming | null {
  if (!raw || !raw.startsWith(TIMING_PREFIX)) return null;
  const parts = raw.slice(TIMING_PREFIX.length).split("|");
  if (parts.length < 3) return null;
  const opening_time = parts[0]?.trim() ?? "";
  const closing_time = parts[1]?.trim() ?? "";
  const open_days = (parts[2] ?? "")
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean);
  if (!opening_time || !closing_time || open_days.length === 0) return null;
  return { opening_time, closing_time, open_days };
}
