// Everything client-facing about pricing and how a shoot works lives here —
// the homepage Services/Process sections, the /book estimate, the quote email
// and the invoice presets all read from this one file, so changing a rate
// here changes it everywhere. All amounts are in INR.
//
// A service is priced one of three ways:
//   units  — per item (photos, reels…); the client enters quantities
//   tiers  — pick one package; a tier can be a range (e.g. depends on hours)
//   custom — no public price, quoted after a conversation

export const INSTAGRAM_HANDLE = "hexoframe";
export const INSTAGRAM_URL = `https://instagram.com/${INSTAGRAM_HANDLE}`;
/** Opens a DM thread with the account directly (app on mobile, web on desktop). */
export const INSTAGRAM_DM_URL = `https://ig.me/m/${INSTAGRAM_HANDLE}`;
export const CONTACT_EMAIL = "hemanthsarode1@gmail.com";

export interface Unit {
  id: string;
  label: string;
  note: string;
  rate: number;
  /** "photo", "reel"… — shown as "₹100 / photo". Omit for a flat charge. */
  per?: string;
  /** Charged once on every booking (e.g. travel within Bengaluru) — not a quantity the client picks. */
  required?: boolean;
}

export interface Tier {
  id: string;
  label: string;
  description: string;
  min: number;
  /** Set when the price is a range, e.g. it depends on hours. */
  max?: number;
}

export type Pricing = { kind: "units"; units: Unit[] } | { kind: "tiers"; tiers: Tier[] } | { kind: "custom" };

export interface Service {
  id: string;
  title: string;
  blurb: string;
  includes: string[];
  accent: "magenta" | "cyan" | "amber";
  pricing: Pricing;
  /** Gallery category whose photos are shown as examples of this kind of shoot. */
  galleryCategory?: string;
}

export const services: Service[] = [
  {
    id: "cafes",
    title: "Cafés & brand content",
    blurb:
      "Photos and reels for cafés, restaurants and brands, made to your requirements. You tell me what it's for; I handle the creative, with reach and promotion in mind.",
    includes: ["Editing included on camera photos", "Reels made to your brief", "Simple per-item pricing"],
    accent: "amber",
    galleryCategory: "food",
    pricing: {
      kind: "units",
      units: [
        { id: "photo-camera", label: "Photography, camera", note: "Editing included", rate: 100, per: "photo" },
        { id: "photo-phone", label: "Photography, phone", note: "Shot on phone", rate: 45, per: "photo" },
        { id: "reel", label: "Reel", note: "Made as per your requirements", rate: 500, per: "reel" },
        {
          id: "travel",
          label: "Travel (within Bengaluru)",
          note: "Added to every booking · outside Bengaluru quoted separately",
          rate: 900,
          required: true,
        },
      ],
    },
  },
  {
    id: "events",
    title: "Events, concerts & DJ nights",
    blurb: "Low light, fast moments, crowd energy. Club nights, gigs, launches and private events — photos and clips.",
    includes: ["Photos + video clips", "Artist, crowd & venue coverage", "Multicam option for bigger nights"],
    accent: "magenta",
    galleryCategory: "concert",
    pricing: {
      kind: "tiers",
      tiers: [
        { id: "standard", label: "Standard shoot", description: "Photos and clips from one camera", min: 8000 },
        { id: "multicam", label: "Multicam", description: "Multiple cameras — price depends on hours", min: 16000, max: 20000 },
      ],
    },
  },
  {
    id: "automotive",
    title: "Automotive",
    blurb: "Rollers, details and owner portraits — vintage, modified or showroom-fresh.",
    includes: ["Exterior, interior & detail shots", "Location scouting", "Photos and/or reels"],
    accent: "cyan",
    galleryCategory: "cars",
    pricing: { kind: "custom" },
  },
  {
    id: "portraits",
    title: "Portraits",
    blurb: "Personal portraits and creators — built around how you want to be seen, with posing and direction.",
    includes: ["Posing & direction", "Edited photos", "Location of your choice"],
    accent: "magenta",
    pricing: { kind: "custom" },
  },
  {
    id: "video",
    title: "Videography & reels",
    blurb: "Short-form vertical video for Instagram — shot, cut and colour graded to your brief.",
    includes: ["Vertical 9:16 edits", "Colour grade + music", "Made to your requirements"],
    accent: "cyan",
    pricing: { kind: "custom" },
  },
];

/** "How I shoot" — the process section on the homepage. */
export const processSteps: { title: string; body: string }[] = [
  {
    title: "Brief",
    body: "You share your requirement through the booking page or Instagram — what it's for, the key message, must-haves and any references.",
  },
  {
    title: "Quote",
    body: "You see an estimate straight away; I confirm the final quote and the date once I know exactly what you need.",
  },
  {
    title: "Plan",
    body: "I check the location and the light for that time of day and put together a shot list, so nothing on the day is left to luck.",
  },
  {
    title: "Shoot",
    body: "Shot on a Sony α6400 (or phone, if that's what you've booked). I direct, so you don't have to know how to pose. Creative choices on reels are mine.",
  },
  {
    title: "Deliver",
    body: "Edited photos and reels, cut for Instagram and ready to post — made with reach and promotion in mind.",
  },
];

export const formatINR = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);

export const formatRange = (min: number, max?: number) => (max && max > min ? `${formatINR(min)}–${formatINR(max).replace("₹", "")}` : formatINR(min));

/** Short price for a service card or picker: "from ₹45 / photo", "from ₹8,000", "Quote on request". */
export function startingPrice(service: Service): string {
  const p = service.pricing;
  if (p.kind === "units") {
    const cheapest = p.units.filter((u) => !u.required).sort((a, b) => a.rate - b.rate)[0];
    return cheapest ? `from ${formatINR(cheapest.rate)} / ${cheapest.per}` : "Quote on request";
  }
  if (p.kind === "tiers") return `from ${formatINR(Math.min(...p.tiers.map((t) => t.min)))}`;
  return "Quote on request";
}

export interface QuoteSelection {
  /** units pricing: unit id → quantity. Required units are added automatically. */
  quantities?: Record<string, number>;
  /** tiers pricing: the chosen tier. */
  tierId?: string;
}

export interface QuoteLine {
  label: string;
  amount: number;
  max?: number;
  /** For invoices: the item name, quantity and unit rate behind `amount`. */
  item: string;
  qty: number;
  rate: number;
}

/**
 * Estimate for a booking request. Used on the /book page for the live number
 * AND recomputed server-side for the email, so the figure you receive is never
 * whatever a browser decided to send. `total` is null for custom-quote services.
 */
export function estimateQuote(serviceId: string, selection: QuoteSelection) {
  const service = services.find((s) => s.id === serviceId);
  if (!service) return null;
  const p = service.pricing;
  let lines: QuoteLine[] = [];

  if (p.kind === "units") {
    const items = p.units
      .filter((u) => !u.required)
      .flatMap((u) => {
        const qty = Math.min(Math.max(Math.floor(Number(selection.quantities?.[u.id]) || 0), 0), 10000);
        return qty === 0 ? [] : [{ label: `${u.label} × ${qty}`, amount: qty * u.rate, item: u.label, qty, rate: u.rate }];
      });
    // Fixed charges (travel) only apply once something is actually being booked.
    const fixed = items.length > 0 ? p.units.filter((u) => u.required).map((u) => ({ label: u.label, amount: u.rate, item: u.label, qty: 1, rate: u.rate })) : [];
    lines = [...items, ...fixed];
  } else if (p.kind === "tiers") {
    const tier = p.tiers.find((t) => t.id === selection.tierId) ?? p.tiers[0];
    const label = `${service.title} — ${tier.label}`;
    lines = [{ label, amount: tier.min, max: tier.max, item: `${label}: ${tier.description}`, qty: 1, rate: tier.min }];
  }

  if (p.kind === "custom") return { service, lines, total: null, totalMax: null };
  const total = lines.reduce((sum, l) => sum + l.amount, 0);
  const totalMax = lines.reduce((sum, l) => sum + (l.max ?? l.amount), 0);
  return { service, lines, total, totalMax };
}
