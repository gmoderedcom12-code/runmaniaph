/**
 * Run Mania Philippines — QuickBib Upcoming Events Proxy Function
 *
 * Route:  GET /api/upcoming-events
 * Env Vars (optional, configured in Netlify UI -> Environment variables):
 *   - QUICKBIB_API_URL   Default: https://quickbib.fit/api/public/events?organizer=run-mania&status=upcoming
 *   - QUICKBIB_API_KEY   Optional Bearer token (also sent as `apikey` for Supabase REST URLs)
 *
 * Always returns HTTP 200 JSON so the frontend can gracefully keep its static
 * HTML fallback cards whenever QuickBib is unreachable or returns no events.
 */

const QUICKBIB_ORIGIN = "https://quickbib.fit";
const DEFAULT_QUICKBIB_API_URL = `${QUICKBIB_ORIGIN}/api/public/events?organizer=run-mania&status=upcoming`;
const MAX_EVENTS = 12;
const MAX_TAGS = 4;
const EXCLUDED_STATUSES = new Set([
  "cancelled",
  "canceled",
  "draft",
  "past",
  "archived",
  "completed",
  "unpublished",
]);

export type NormalizedEvent = {
  id: string;
  slug: string;
  title: string;
  date: string;
  dateLabel: string;
  year: number | null;
  location: string;
  categories: string[];
  posterUrl: string;
  registrationUrl: string;
};

type RawEvent = Record<string, unknown>;

function readEnv(key: string): string {
  const netlifyGlobal = (globalThis as { Netlify?: { env?: { get?: (name: string) => string | undefined } } }).Netlify;
  if (netlifyGlobal?.env?.get) {
    return (netlifyGlobal.env.get(key) ?? "").trim();
  }
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return (proc?.env?.[key] ?? "").trim();
}

function asTrimmedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function safeHttpsUrl(raw: unknown, allowRelativeToQuickBib = false): string {
  const text = asTrimmedString(raw);
  if (!text) return "";

  if (allowRelativeToQuickBib && text.startsWith("/") && !text.startsWith("//")) {
    try {
      const resolved = new URL(text, QUICKBIB_ORIGIN);
      return resolved.protocol === "https:" ? resolved.toString() : "";
    } catch {
      return "";
    }
  }

  try {
    const parsed = new URL(text);
    return parsed.protocol === "https:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function getManilaTodayKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function parseDateInfo(rawDate: unknown, now = new Date()): { iso: string; key: string; label: string; year: number | null; sortTs: number } {
  const text = asTrimmedString(rawDate);
  if (!text) {
    return { iso: "", key: "", label: "Upcoming", year: null, sortTs: Number.POSITIVE_INFINITY };
  }

  // Handle pure YYYY-MM-DD safely without local timezone drift
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const parsed = ymdMatch
    ? new Date(Date.UTC(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]), 12, 0, 0))
    : new Date(text);

  if (Number.isNaN(parsed.getTime())) {
    return { iso: text, key: "", label: text, year: null, sortTs: Number.POSITIVE_INFINITY };
  }

  const key = ymdMatch ? text : getManilaTodayKey(parsed);
  const year = Number(key.slice(0, 4)) || null;
  const label = new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);

  // Use parsed timestamp; avoid unused lint issue with now
  void now;
  return { iso: key, key, label, year, sortTs: parsed.getTime() };
}

function normalizeCategories(raw: RawEvent): string[] {
  const candidate = raw.categories ?? raw.distances ?? raw.tags;
  const out: string[] = [];

  if (Array.isArray(candidate)) {
    for (const item of candidate) {
      if (typeof item === "string") {
        const clean = item.trim();
        if (clean) out.push(clean);
      } else if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        const label = asTrimmedString(obj.label ?? obj.name ?? obj.title ?? obj.distance);
        if (label) out.push(label);
      }
    }
  } else if (typeof candidate === "string") {
    for (const part of candidate.split(",")) {
      const clean = part.trim();
      if (clean) out.push(clean);
    }
  }

  return out.slice(0, MAX_TAGS);
}

function extractRawList(payload: unknown): RawEvent[] {
  if (Array.isArray(payload)) {
    return payload.filter((item): item is RawEvent => Boolean(item && typeof item === "object"));
  }
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    const list = obj.events ?? obj.data ?? obj.items;
    if (Array.isArray(list)) {
      return list.filter((item): item is RawEvent => Boolean(item && typeof item === "object"));
    }
  }
  return [];
}

export function normalizeQuickBibEvents(payload: unknown, now = new Date()): NormalizedEvent[] {
  const todayKey = getManilaTodayKey(now);
  const items = extractRawList(payload);
  const enriched: Array<{ event: NormalizedEvent; sortTs: number }> = [];

  for (const raw of items) {
    const status = asTrimmedString(raw.status).toLowerCase();
    if (status && EXCLUDED_STATUSES.has(status)) continue;

    const title = asTrimmedString(raw.title ?? raw.name);
    if (!title) continue;

    const posterUrl = safeHttpsUrl(
      raw.posterUrl ?? raw.poster_url ?? raw.poster ?? raw.imageUrl ?? raw.image_url ?? raw.bannerUrl ?? raw.banner_url,
      true,
    );
    if (!posterUrl) continue;

    const slug = asTrimmedString(raw.slug);
    const id = asTrimmedString(raw.id) || slug || title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

    const dateInfo = parseDateInfo(raw.date ?? raw.event_date ?? raw.raceDate ?? raw.race_date ?? raw.startDate ?? raw.start_date, now);
    if (dateInfo.key && dateInfo.key < todayKey) continue;

    const explicitLabel = asTrimmedString(raw.dateLabel ?? raw.date_label);
    const location = asTrimmedString(raw.location ?? raw.venue) || "Philippines";
    const fallbackRegUrl = slug ? `${QUICKBIB_ORIGIN}/events/${encodeURIComponent(slug)}` : QUICKBIB_ORIGIN;
    const registrationUrl =
      safeHttpsUrl(raw.registrationUrl ?? raw.registration_url ?? raw.registerUrl ?? raw.register_url ?? raw.url, true) ||
      fallbackRegUrl;

    enriched.push({
      sortTs: dateInfo.sortTs,
      event: {
        id,
        slug,
        title,
        date: dateInfo.iso,
        dateLabel: explicitLabel || dateInfo.label,
        year: dateInfo.year,
        location,
        categories: normalizeCategories(raw),
        posterUrl,
        registrationUrl,
      },
    });
  }

  enriched.sort((a, b) => a.sortTs - b.sortTs);
  return enriched.slice(0, MAX_EVENTS).map((entry) => entry.event);
}

function fallbackResponse(reason: string): Response {
  return new Response(
    JSON.stringify({ source: "fallback", events: [], reason }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=60",
      },
    },
  );
}

export default async function handler(_req: Request): Promise<Response> {
  const apiUrl = readEnv("QUICKBIB_API_URL") || DEFAULT_QUICKBIB_API_URL;
  const apiKey = readEnv("QUICKBIB_API_KEY");

  const safeUpstream = safeHttpsUrl(apiUrl);
  if (!safeUpstream) {
    return fallbackResponse("invalid_upstream_url");
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "RunManiaPH-Sync/1.0 (+https://runmaniaph.online)",
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
    try {
      const host = new URL(safeUpstream).hostname.toLowerCase();
      if (host.endsWith(".supabase.co")) {
        headers.apikey = apiKey;
      }
    } catch {
      // ignore invalid host check
    }
  }

  try {
    const res = await fetch(safeUpstream, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      return fallbackResponse(`upstream_status_${res.status}`);
    }

    const payload = await res.json();
    const events = normalizeQuickBibEvents(payload);

    if (events.length === 0) {
      return new Response(
        JSON.stringify({ source: "fallback", events: [], reason: "no_upcoming_events" }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "public, max-age=60",
          },
        },
      );
    }

    return new Response(
      JSON.stringify({ source: "quickbib", events }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=60",
          "Netlify-CDN-Cache-Control": "public, durable, max-age=300, stale-while-revalidate=3600",
        },
      },
    );
  } catch {
    return fallbackResponse("upstream_unreachable");
  }
}

export const config = {
  path: "/api/upcoming-events",
  method: ["GET"],
};
