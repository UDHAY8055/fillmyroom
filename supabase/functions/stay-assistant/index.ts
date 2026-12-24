// "Ask FillMyRoom" — AI stay assistant.
// 1) Understand the traveller's message (Gemini, or a keyword reader if no AI key is set)
// 2) Search real listings in the database (tonight deals or planned stays, with nearby towns)
// 3) Reply in a short friendly message + listing cards the site shows with Book buttons
import { createClient } from "npm:@supabase/supabase-js@2";
import { PLACES } from "./places.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY") ?? "";
const PER_VISITOR_DAILY = 40;
const EVERYONE_DAILY = 1500;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// ---------- types ----------
type Filters = {
  place: string | null;
  mode: "tonight" | "dates";
  check_in: string | null;
  check_out: string | null;
  guests: number | null;
  max_price: number | null; // per night
  types: string[];
  amenities: string[];
};
type Card = {
  id: string;
  name: string;
  town: string;
  type: string;
  photo: string | null;
  price: number;
  priceLabel: string;
  note: string;
  href: string;
  rating: number | null;
  reviews: number;
};
type Msg = { role: "user" | "assistant"; text: string };

const EMPTY: Filters = {
  place: null,
  mode: "tonight",
  check_in: null,
  check_out: null,
  guests: null,
  max_price: null,
  types: [],
  amenities: [],
};
const TYPES = ["room", "homestay", "farmhouse", "villa"];
const AMENITIES = ["wifi", "hot_water", "heater", "parking", "power_backup", "kitchen", "food", "mountain_view", "tv", "ac", "pets", "late_checkin"];

// ---------- dates (India time; a night runs until 6 AM) ----------
const istDate = (shiftHours = 0) =>
  new Date(Date.now() - shiftHours * 3600_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const tonight = () => istDate(6);
const addDays = (d: string, n: number) => {
  const t = new Date(d + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};
const nightsBetween = (a: string, b: string) =>
  Math.round((new Date(b + "T00:00:00Z").getTime() - new Date(a + "T00:00:00Z").getTime()) / 86400_000);
const fmtDay = (d: string) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");

// ---------- places ----------
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
const ALIASES: Record<string, string> = {
  dharamsala: "Dharamshala", mcleodganj: "McLeod Ganj", mcleod: "McLeod Ganj", gurgaon: "Gurugram",
  allahabad: "Prayagraj", faizabad: "Ayodhya", banaras: "Varanasi", benaras: "Varanasi", benares: "Varanasi",
  kashi: "Varanasi", corbett: "Jim Corbett", spiti: "Kaza", ladakh: "Leh", kashmir: "Srinagar",
  bir: "Bir Billing", billing: "Bir Billing", mussorie: "Mussoorie", nainitaal: "Nainital", jaipurcity: "Jaipur",
  vaishnodevi: "Katra", vaishnodevi_: "Katra", goldentemple: "Amritsar", tajmahal: "Agra", pangonglake: "Pangong",
  kasauli: "Kasauli", kheerganga: "Kasol", parvativalley: "Kasol", tirthan: "Tirthan Valley", nubra: "Nubra Valley",
  delhi: "Delhi", newdelhi: "New Delhi", chandigarhcity: "Chandigarh", tricity: "Chandigarh", udaipurcity: "Udaipur",
  ranthambhore: "Ranthambore", mountabu: "Mount Abu", jibhivalley: "Jibhi", oldmanali: "Old Manali", kedar: "Kedarnath",
  badri: "Badrinath", haridwarcity: "Haridwar",
};
const BY_NORM = new Map(PLACES.map((p) => [norm(p[0]), p]));
const DISTRICT_HQ = new Map<string, (typeof PLACES)[number]>();
for (const p of PLACES) if (!DISTRICT_HQ.has(norm(p[2]))) DISTRICT_HQ.set(norm(p[2]), p);

function findPlace(text: string | null): (typeof PLACES)[number] | null {
  if (!text) return null;
  const n = norm(text);
  if (!n) return null;
  if (BY_NORM.has(n)) return BY_NORM.get(n)!;
  if (ALIASES[n]) return BY_NORM.get(norm(ALIASES[n])) ?? null;
  if (DISTRICT_HQ.has(n)) return DISTRICT_HQ.get(n)!;
  // starts-with / contains (e.g. "manali town", "near rishikesh")
  const hit = PLACES.find((p) => norm(p[0]).startsWith(n) && n.length >= 4) ?? PLACES.find((p) => n.includes(norm(p[0])) && norm(p[0]).length >= 4);
  return hit ?? null;
}

// Find a place mentioned anywhere in free text (keyword reader)
function placeInText(text: string): string | null {
  const t = " " + text.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ") + " ";
  const names = [...PLACES.map((p) => p[0]), ...Object.keys(ALIASES)].sort((a, b) => b.length - a.length);
  for (const n of names) {
    const k = " " + n.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ") + " ";
    if (k.trim().length >= 3 && t.includes(k)) return ALIASES[norm(n)] ?? n;
  }
  const squashed = norm(text);
  for (const [a, real] of Object.entries(ALIASES)) if (a.length >= 5 && squashed.includes(a)) return real;
  return null;
}

function km(a: [number, number], b: [number, number]) {
  const R = 6371, r = (d: number) => (d * Math.PI) / 180;
  const dLat = r(b[0] - a[0]), dLng = r(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function nearby(p: (typeof PLACES)[number], maxKm = 60, limit = 10) {
  return PLACES.filter((x) => x[0] !== p[0])
    .map((x) => ({ name: x[0], dist: km([p[3], p[4]], [x[3], x[4]]) }))
    .filter((x) => x.dist <= maxKm)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, limit);
}

// ---------- keyword reader (used when no AI key, or if the AI call fails) ----------
function keywordFilters(text: string, prev: Filters): Filters {
  const t = text.toLowerCase();
  const f: Filters = { ...prev, types: [...prev.types], amenities: [...prev.amenities] };
  const place = placeInText(text);
  if (place) f.place = place;
  const g = t.match(/(\d+)\s*(people|persons?|guests?|adults?|pax|friends|members|of us|log|jan)/);
  if (g) f.guests = Math.min(16, +g[1]);
  else if (/\b(couple|two of us|me and my (wife|husband|partner|girlfriend|boyfriend))\b/.test(t)) f.guests = 2;
  else if (/\b(solo|alone|just me|myself)\b/.test(t)) f.guests = 1;
  else if (/\bfamily\b/.test(t) && !f.guests) f.guests = 4;
  const b =
    t.match(/(?:under|below|less than|max(?:imum)?|budget|upto|up to|within|around|about)\s*(?:of\s*)?(?:rs\.?|inr|₹)?\s*(\d[\d,]*)\s*(k)?/) ??
    t.match(/(?:rs\.?|inr|₹)\s*(\d[\d,]*)\s*(k)?/);
  if (b) f.max_price = +b[1].replace(/,/g, "") * (b[2] ? 1000 : 1);
  if (/\b(cheap|cheapest|budget|low cost|sasta)\b/.test(t) && !b) f.max_price = f.max_price ?? 1500;
  const types = TYPES.filter((x) => x !== "room" && t.includes(x));
  if (/\b(hotel|private room|just a room|only a room)s?\b/.test(t) && !types.length) types.push("room");
  if (types.length) f.types = types;
  const am: Record<string, RegExp> = {
    wifi: /wi-?fi|internet/, parking: /parking|car|bike/, pets: /pet|dog|cat/, ac: /\bac\b|air ?con/,
    heater: /heater|heating|warm/, kitchen: /kitchen|cook/, food: /food|meal|breakfast|dinner/,
    mountain_view: /mountain view|view/, late_checkin: /self check|late check/, power_backup: /power backup|inverter/,
  };
  for (const [k, re] of Object.entries(am)) if (re.test(t) && !f.amenities.includes(k)) f.amenities.push(k);
  if (/\btomorrow\b/.test(t)) {
    f.mode = "dates";
    f.check_in = addDays(istDate(), 1);
    f.check_out = addDays(f.check_in, 1);
  } else if (/\btonight|today|now|late|reaching|arriving\b/.test(t)) {
    f.mode = "tonight";
  }
  if (/\b(any price|no budget|remove budget)\b/.test(t)) f.max_price = null;
  return f;
}

// Keyword reader + simple answers to common questions
function keywordAll(text: string, prev: Filters): { f: Filters; intent: string; answer: string | null } {
  const f = keywordFilters(text, prev);
  const t = text.toLowerCase();
  if (placeInText(text)) return { f, intent: "search", answer: null };
  const A: [RegExp, string][] = [
    [/\b(pay|payment|upi|card|cash|advance)\b/, "You pay online when you book (UPI, card or netbanking): the room price plus a ₹49 booking fee. If the host can't take you, you get a full refund automatically."],
    [/\b(cancel|refund)\b/, "Cancel from your booking page. Before the host confirms you get everything back; after they confirm, the room price is refunded and the ₹49 fee is kept. Refunds are automatic and take 5–7 working days."],
    [/check.?in|reach late|late arrival|after.*(time|midnight)|arrive late/, "Each deal shows the host's latest check-in time. If you'll be later than that, call the host (their number appears once they confirm), or pick a place with a later check-in. A night runs until 6 AM, and check-out is 11 AM."],
    [/check.?out/, "Check-out is 11 AM. A night runs until 6 AM, so a 2 AM booking counts as the previous night."],
    [/\b(host|list my|my property|my hotel|my homestay|owner)\b/, "Hosts list for free: tap \"Become a host\", add your place, then post tonight's empty rooms at a discount whenever you like."],
    [/\b(future|advance|next week|planned|dates)\b/, "For future dates, switch the search to Dates. You send a request at the host's usual price, and the host accepts or declines. You pay online with the request and get a full refund if they decline."],
  ];
  for (const [re, ans] of A) if (re.test(t)) return { f, intent: "question", answer: ans + " Where are you headed?" };
  return { f, intent: "search", answer: null };
}

// ---------- Gemini ----------
let modelCache: string[] | null = null;
// Gemini models to try, best first: newest plain "gemini-X.Y-flash", then other flash models
async function pickModels(): Promise<string[]> {
  const fixed = Deno.env.get("GEMINI_MODEL");
  if (modelCache) return modelCache;
  let names: string[] = [];
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {
      headers: { "x-goog-api-key": GEMINI_KEY },
      signal: AbortSignal.timeout(4000),
    });
    const data = await r.json();
    names = (data.models ?? [])
      .filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m: { name: string }) => m.name.replace("models/", ""));
  } catch {
    // fall through to defaults
  }
  const ver = (n: string) => parseFloat(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? "0");
  const plain = names.filter((n) => /^gemini-[\d.]+-flash$/.test(n)).sort((a, b) => ver(b) - ver(a));
  const lite = names.filter((n) => /^gemini-[\d.]+-flash-lite$/.test(n)).sort((a, b) => ver(b) - ver(a));
  const other = names
    .filter((n) => /flash/.test(n) && !/image|tts|audio|live|embedding|thinking/.test(n))
    .sort((a, b) => ver(b) - ver(a));
  const list = [...(fixed ? [fixed] : []), ...lite, ...plain, ...other, "gemini-2.0-flash-lite", "gemini-2.0-flash"]; // lite first: fastest
  modelCache = [...new Set(list)].slice(0, 5);
  return modelCache;
}

// Calls Gemini; if a model is busy or missing, tries the next one
async function gemini(
  system: string,
  contents: { role: string; parts: { text: string }[] }[],
  asJson: boolean,
  deadline: number // ms timestamp: give up by then so the guest always gets a reply
): Promise<string> {
  const models = await pickModels();
  let lastErr = "";
  for (const model of models.slice(0, 3)) {
    const left = deadline - Date.now();
    if (left < 1500) break;
    let r: Response;
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: {
          temperature: asJson ? 0.1 : 0.6,
          maxOutputTokens: 2048, // newer models "think" first, which uses part of this
          ...(asJson ? { responseMimeType: "application/json" } : {}),
        },
      }),
      signal: AbortSignal.timeout(Math.min(left, 6500)),
    });
    } catch (e) {
      lastErr = `${model}: ${(e as Error).name === "TimeoutError" ? "timed out" : (e as Error).message}`;
      continue; // slow or unreachable: try the next model if time allows
    }
    if (r.ok) {
      const data = await r.json();
      const text = (data.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("").trim();
      if (text) return text;
      lastErr = `${model}: empty reply`;
      continue;
    }
    lastErr = `${model} ${r.status}: ${(await r.text()).slice(0, 160)}`;
    if (![404, 429, 500, 503].includes(r.status)) break; // key or request problem: don't keep trying
  }
  throw new Error(lastErr);
}

const FAQ = `About FillMyRoom (use only these facts when answering questions):
- Hosts post rooms still empty tonight at up to half price. Travellers PAY ONLINE when booking (UPI, card or netbanking via Razorpay): room price + a ₹49 FillMyRoom booking fee. Nothing more to pay at the property. Hosts keep 100% of the room price.
- Refunds are automatic: full refund if the host declines, doesn't answer in time, or the guest cancels before the host confirms. If the guest cancels after the host confirmed, the room price is refunded and the ₹49 fee is kept. Banks take 5–7 working days.
- A "night" runs until 6 AM: booking at 2 AM counts as the previous night. Check-out is 11 AM. Each deal shows the host's latest check-in time.
- Tonight deals are booked instantly; the host confirms and then the guest sees the host's phone number on the booking page.
- Planned stays (future dates, 1–30 nights) are request-to-book at the host's usual price; the host accepts or declines.
- Guests can cancel from their booking page. Only guests with a confirmed booking can review.
- Covers 413 places across every district of Himachal, Uttarakhand, J&K, Ladakh, Punjab, Chandigarh, Haryana, Delhi, UP and Rajasthan.
- Hosts list for free via "Become a host".`;

function extractPrompt(prev: Filters) {
  return `You are the search brain of FillMyRoom, a North India stay-booking site. Read the conversation and output ONLY a JSON object:
{"intent":"search"|"question"|"other","place":string|null,"mode":"tonight"|"dates","check_in":"YYYY-MM-DD"|null,"check_out":"YYYY-MM-DD"|null,"guests":number|null,"max_price":number|null,"types":string[],"amenities":string[],"answer":string|null}
Rules:
- Today is ${istDate()} (India). Tonight's night date is ${tonight()}.
- Current search filters: ${JSON.stringify(prev)}. Keep a field unchanged unless the new message changes it (e.g. "cheaper" lowers max_price by ~25%; "for 4 people" sets guests).
- place: the town/area the traveller wants, as written (e.g. "Manali", "Old Manali", "near Shimla" -> "Shimla").
- mode "tonight" for tonight / arriving late / now; "dates" when they give future dates or "tomorrow", "this weekend" etc. For dates fill check_in and check_out (check_out = day they leave; default 1 night).
- max_price is PER NIGHT in rupees (convert "2k" to 2000). If they give a total for several nights, divide.
- types only from ${JSON.stringify(TYPES)} ("hotel"/"room" -> room, "cottage"/"homestay" -> homestay, "whole house with pool" -> villa).
- amenities only from ${JSON.stringify(AMENITIES)}.
- intent "question" for questions about how the site works (payment, cancellation, check-in...): put a 1–3 sentence answer in "answer" using only these facts:
${FAQ}
- intent "other" for greetings/off-topic: give a short friendly "answer" steering back to finding a stay.
- LANGUAGE: write "answer" in the same language and style as the traveller's latest message. Hinglish (Hindi in Roman letters) gets a Hinglish answer, Hindi script gets Hindi, English gets English.`;
}

// ---------- search ----------
const PROP_FIELDS = "id, name, town, property_type, normal_price, max_guests, photos, amenities";

async function ratingsFor(ids: string[]) {
  if (!ids.length) return new Map<string, { avg: number; n: number }>();
  const { data } = await db.from("property_ratings").select("property_id, avg_rating, review_count").in("property_id", ids);
  return new Map((data ?? []).map((r: { property_id: string; avg_rating: number; review_count: number }) => [r.property_id, { avg: +r.avg_rating, n: r.review_count }]));
}

type Prop = { id: string; name: string; town: string; property_type: string; normal_price: number; max_guests: number; photos: string[] | null; amenities: string[] | null };

async function searchTonight(towns: string[], f: Filters) {
  let q = db
    .from("tonight_offers")
    .select(`id, price, rooms_left, latest_checkin, properties!inner(${PROP_FIELDS}, approved)`)
    .eq("offer_date", tonight())
    .gt("rooms_left", 0)
    .eq("properties.approved", true)
    .in("properties.town", towns)
    .order("price", { ascending: true })
    .limit(30);
  if (f.max_price) q = q.lte("price", f.max_price);
  if (f.guests) q = q.gte("properties.max_guests", f.guests);
  if (f.types.length) q = q.in("properties.property_type", f.types);
  if (f.amenities.length) q = q.contains("properties.amenities", f.amenities);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as { id: string; price: number; rooms_left: number; latest_checkin: string; properties: Prop }[];
}

async function searchDates(towns: string[], f: Filters) {
  const ids: string[] = [];
  for (const town of towns) {
    const { data } = await db.rpc("available_places", { p_town: town, p_in: f.check_in, p_out: f.check_out, p_guests: f.guests ?? 1 });
    for (const r of (data ?? []) as unknown[]) ids.push(typeof r === "string" ? r : (r as { available_places: string }).available_places);
    if (ids.length >= 40) break;
  }
  if (!ids.length) return [] as Prop[];
  let q = db.from("properties").select(PROP_FIELDS).in("id", ids.slice(0, 60)).eq("approved", true).order("normal_price", { ascending: true });
  if (f.max_price) q = q.lte("normal_price", f.max_price);
  if (f.types.length) q = q.in("property_type", f.types);
  if (f.amenities.length) q = q.contains("amenities", f.amenities);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Prop[];
}

async function search(f: Filters): Promise<{ cards: Card[]; expanded: { from: string; towns: string[] } | null }> {
  const p = findPlace(f.place);
  if (!p) return { cards: [], expanded: null };
  const near = nearby(p);
  const distOf = new Map(near.map((n) => [n.name, Math.round(n.dist)]));
  const run = async (towns: string[]) => {
    if (f.mode === "dates" && f.check_in && f.check_out) {
      const nights = nightsBetween(f.check_in, f.check_out);
      const props = await searchDates(towns, f);
      return props.map((x): Card => ({
        id: x.id, name: x.name, town: x.town, type: x.property_type, photo: x.photos?.[0] ?? null,
        price: x.normal_price * nights,
        priceLabel: `${rupees(x.normal_price * nights)} total · ${nights} night${nights > 1 ? "s" : ""}`,
        note: `${fmtDay(f.check_in!)} – ${fmtDay(f.check_out!)} · up to ${x.max_guests} guests`,
        href: `/stay/${x.id}?checkin=${f.check_in}&checkout=${f.check_out}${(f.guests ?? 1) > 1 ? `&guests=${f.guests}` : ""}`,
        rating: null, reviews: 0,
      }));
    }
    const offers = await searchTonight(towns, f);
    return offers.map((o): Card => {
      const x = o.properties;
      const off = x.normal_price > o.price ? Math.round((1 - o.price / x.normal_price) * 100) : 0;
      return {
        id: x.id, name: x.name, town: x.town, type: x.property_type, photo: x.photos?.[0] ?? null,
        price: o.price,
        priceLabel: `${rupees(o.price)} tonight${off ? ` · ${off}% off` : ""}`,
        note: `Check in by ${o.latest_checkin} · ${o.rooms_left} left`,
        href: `/book/${o.id}`,
        rating: null, reviews: 0,
      };
    });
  };
  let cards = await run([p[0]]);
  let expanded: { from: string; towns: string[] } | null = null;
  if (cards.length < 3 && near.length) {
    const more = (await run(near.map((n) => n.name))).sort((a, b) => (distOf.get(a.town) ?? 99) - (distOf.get(b.town) ?? 99));
    if (more.length) {
      expanded = { from: p[0], towns: [...new Set(more.map((c) => c.town))].slice(0, 4) };
      cards = [...cards, ...more.map((c) => ({ ...c, note: `${distOf.get(c.town)} km from ${p[0]} · ${c.note}` }))];
    }
  }
  cards = cards.slice(0, 6);
  const rt = await ratingsFor(cards.map((c) => c.id));
  for (const c of cards) {
    const r = rt.get(c.id);
    if (r) { c.rating = r.avg; c.reviews = r.n; }
  }
  return { cards, expanded };
}

// ---------- replies ----------
function templateReply(f: Filters, cards: Card[], expanded: { from: string; towns: string[] } | null, placeKnown: boolean): string {
  if (!f.place || !placeKnown) {
    return f.place
      ? `I couldn't find "${f.place}" in North India on FillMyRoom. Try a nearby town or district name, like Manali, Rishikesh or Shimla.`
      : "Where are you headed? Tell me the town (and roughly your budget and number of guests), and I'll find you a room.";
  }
  const when = f.mode === "dates" && f.check_in ? `for ${fmtDay(f.check_in)} – ${fmtDay(f.check_out ?? f.check_in)}` : "tonight";
  if (!cards.length) {
    return `I couldn't find anything in ${f.place} ${when}${f.max_price ? ` under ${rupees(f.max_price)}` : ""}. Try a higher budget, fewer filters, or another date.`;
  }
  const inTown = cards.filter((c) => c.town === f.place).length;
  const near = expanded
    ? ` ${inTown ? `Only ${inTown} in ${f.place} itself match` : `Nothing in ${f.place} itself matches`}, so I've added stays close by in ${expanded.towns.join(", ")}.`
    : "";
  return `Here ${cards.length === 1 ? "is 1 option" : `are ${cards.length} options`} ${expanded ? "around" : "in"} ${f.place} ${when}${f.max_price ? ` under ${rupees(f.max_price)} a night` : ""}, cheapest first.${near} Tap one to book.`;
}

async function aiReply(
  userText: string,
  f: Filters,
  cards: Card[],
  expanded: { from: string; towns: string[] } | null,
  deadline: number
): Promise<string> {
  const facts = {
    request: userText,
    search: f,
    expanded_to_nearby: expanded,
    results: cards.map((c) => ({ name: c.name, town: c.town, type: c.type, price: c.priceLabel, note: c.note, rating: c.rating })),
  };
  return await gemini(
    `You are "Ask FillMyRoom", a warm, concise stay assistant for late travellers in North India. Write 1–3 short sentences (max 60 words) replying to the traveller based ONLY on the JSON facts. The listing cards are shown under your message, so don't repeat every price; highlight the best pick or two and mention any useful detail (late check-in, nearby town). If results are empty, say so kindly and suggest one concrete change (budget, nearby town, dates). Never invent listings, prices or facts. Start directly with the useful part (no "Welcome", "Hi", "Great news" or similar openers), and answer in the same language style the traveller used (English, Hindi or Hinglish). Use ₹. No markdown.`,
    [{ role: "user", parts: [{ text: JSON.stringify(facts) }] }],
    false,
    deadline
  );
}

// ---------- handler ----------
Deno.serve(async (req) => {
  const started = Date.now();
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  let body: { messages?: Msg[]; state?: Partial<Filters> };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad body" }, 400);
  }
  const messages = (body.messages ?? [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.text === "string")
    .slice(-8)
    .map((m) => ({ role: m.role, text: m.text.slice(0, 500) }));
  const last = messages[messages.length - 1];
  if (!last || last.role !== "user" || !last.text.trim()) return json({ error: "no message" }, 400);

  // Daily limits (visitor = hashed IP; no message text is stored)
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + tonight()))))
    .map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 24);
  const { data: usage } = await db.rpc("bump_assistant_usage", { p_visitor: hash });
  const u = (usage as { mine: number; everyone: number }[] | null)?.[0];
  if (u && u.mine > PER_VISITOR_DAILY) {
    return json({ reply: "You've reached today's chat limit. You can still search with the bar at the top, or come back tomorrow!", results: [], state: body.state ?? EMPTY, ai: false });
  }

  // Clean the incoming filters
  const prev: Filters = { ...EMPTY, ...(body.state ?? {}) };
  prev.types = (prev.types ?? []).filter((t) => TYPES.includes(t));
  prev.amenities = (prev.amenities ?? []).filter((a) => AMENITIES.includes(a));

  const useAI = !!GEMINI_KEY && !(u && u.everyone > EVERYONE_DAILY);
  let f: Filters = prev;
  let intent = "search";
  let answer: string | null = null;
  let ai = false;

  if (useAI) {
    try {
      const raw = await gemini(
        extractPrompt(prev),
        messages.map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.text }] })),
        true,
        started + 14000
      );
      const jsonText = raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
      const x = JSON.parse(jsonText);
      intent = ["search", "question", "other"].includes(x.intent) ? x.intent : "search";
      answer = typeof x.answer === "string" ? x.answer.slice(0, 600) : null;
      f = {
        place: typeof x.place === "string" && x.place.trim() ? x.place.trim() : prev.place,
        mode: x.mode === "dates" ? "dates" : "tonight",
        check_in: /^\d{4}-\d{2}-\d{2}$/.test(x.check_in ?? "") ? x.check_in : null,
        check_out: /^\d{4}-\d{2}-\d{2}$/.test(x.check_out ?? "") ? x.check_out : null,
        guests: Number.isFinite(+x.guests) && +x.guests > 0 ? Math.min(16, Math.round(+x.guests)) : prev.guests,
        max_price: Number.isFinite(+x.max_price) && +x.max_price > 0 ? Math.round(+x.max_price) : x.max_price === null ? null : prev.max_price,
        types: Array.isArray(x.types) ? x.types.filter((t: string) => TYPES.includes(t)) : prev.types,
        amenities: Array.isArray(x.amenities) ? x.amenities.filter((a: string) => AMENITIES.includes(a)) : prev.amenities,
      };
      ai = true;
    } catch (e) {
      console.error("extract failed, using keywords:", (e as Error).message);
      ({ f, intent, answer } = keywordAll(last.text, prev));
    }
  } else {
    ({ f, intent, answer } = keywordAll(last.text, prev));
  }

  // Sanity on dates: must be future, in order, max 30 nights; else fall back to tonight
  if (f.mode === "dates") {
    const today = istDate();
    if (!f.check_in || f.check_in < today) f.check_in = null;
    if (f.check_in && (!f.check_out || f.check_out <= f.check_in)) f.check_out = addDays(f.check_in, 1);
    if (f.check_in && f.check_out && nightsBetween(f.check_in, f.check_out) > 30) f.check_out = addDays(f.check_in, 30);
    if (!f.check_in) { f.mode = "tonight"; f.check_out = null; }
    if (f.check_in === tonight() && nightsBetween(f.check_in, f.check_out!) === 1 && f.check_in === istDate()) {
      // "today" for 1 night is really a tonight deal
      f.mode = "tonight"; f.check_in = null; f.check_out = null;
    }
  } else {
    f.check_in = null;
    f.check_out = null;
  }

  if (intent !== "search" && answer) {
    return json({ reply: answer, results: [], state: f, ai });
  }

  let cards: Card[] = [];
  let expanded: { from: string; towns: string[] } | null = null;
  const placeKnown = !!findPlace(f.place);
  if (placeKnown) {
    try {
      ({ cards, expanded } = await search(f));
      const p = findPlace(f.place)!;
      f.place = p[0]; // canonical name
    } catch (e) {
      console.error("search failed:", (e as Error).message);
      return json({ reply: "Sorry, I couldn't search right now. Please try again in a moment.", results: [], state: f, ai });
    }
  }

  let reply = templateReply(f, cards, expanded, placeKnown);
  if (ai && placeKnown) {
    try {
      const r = await aiReply(last.text, f, cards, expanded, started + 22000);
      if (r) reply = r;
    } catch (e) {
      console.error("reply failed:", (e as Error).message);
    }
  }

  const link =
    placeKnown && f.place
      ? f.mode === "dates" && f.check_in
        ? `/stays/${f.place.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}?checkin=${f.check_in}&checkout=${f.check_out}${(f.guests ?? 1) > 1 ? `&guests=${f.guests}` : ""}`
        : `/tonight/${f.place.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`
      : null;

  return json({ reply, results: cards, state: f, ai, link });
});
