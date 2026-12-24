// FillMyRoom AI tools (Gemini)
//   describe  – host's photos + details → listing description + amenities (logged-in host, own place only)
//   summarize – one-line summary of a place's reviews (called by a database trigger on each new review)
//   backfill  – summarize places that have reviews but no summary yet (small batches)
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY") ?? "";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const fail = (error: string, status = 400) => json({ error }, status);
const UUID = /^[0-9a-f-]{36}$/i;

const AMENITIES = ["wifi", "hot_water", "heater", "parking", "power_backup", "kitchen", "food", "mountain_view", "tv", "ac", "pets", "late_checkin"];

// ---------- Gemini ----------
let modelCache: string[] | null = null;
async function pickModels(): Promise<string[]> {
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
    // defaults below
  }
  const ver = (n: string) => parseFloat(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? "0");
  const lite = names.filter((n) => /^gemini-[\d.]+-flash-lite$/.test(n)).sort((a, b) => ver(b) - ver(a));
  const plain = names.filter((n) => /^gemini-[\d.]+-flash$/.test(n)).sort((a, b) => ver(b) - ver(a));
  modelCache = [...new Set([...lite, ...plain, "gemini-2.0-flash-lite", "gemini-2.0-flash"])].slice(0, 4);
  return modelCache;
}

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };

async function gemini(system: string, parts: Part[], asJson: boolean, timeoutMs = 20000): Promise<string> {
  if (!GEMINI_KEY) throw new Error("AI is not set up");
  const deadline = Date.now() + timeoutMs;
  let lastErr = "";
  for (const model of (await pickModels()).slice(0, 3)) {
    const left = deadline - Date.now();
    if (left < 2000) break;
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 2048, ...(asJson ? { responseMimeType: "application/json" } : {}) },
        }),
        signal: AbortSignal.timeout(Math.min(left, 15000)),
      });
      if (r.ok) {
        const data = await r.json();
        const text = (data.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("").trim();
        if (text) return text;
        lastErr = `${model}: empty`;
        continue;
      }
      lastErr = `${model} ${r.status}: ${(await r.text()).slice(0, 160)}`;
      if (![404, 429, 500, 503].includes(r.status)) break;
    } catch (e) {
      lastErr = `${model}: ${(e as Error).message}`;
    }
  }
  throw new Error(lastErr);
}

const parseJson = (t: string) => JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));

// Downloads a photo (smaller size when the host supports it) as base64
async function photoPart(url: string): Promise<Part | null> {
  try {
    let u = url;
    if (u.includes("images.unsplash.com")) u = u.replace(/([?&])w=\d+/, "$1w=640");
    const r = await fetch(u, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const type = r.headers.get("content-type") ?? "image/jpeg";
    if (!type.startsWith("image/")) return null;
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf.length > 3_500_000) return null;
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { inline_data: { mime_type: type.split(";")[0], data: btoa(bin) } };
  } catch {
    return null;
  }
}

// ---------- describe (AI listing writer) ----------
async function describe(req: Request, b: Record<string, unknown>) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = await db.auth.getUser(token);
  const user = auth?.user;
  if (!user) return fail("Please log in again.", 401);

  const id = String(b.property ?? "");
  if (!UUID.test(id)) return fail("Unknown place.");
  const { data: p } = await db
    .from("properties")
    .select("id, owner_id, name, property_type, town, address, normal_price, max_guests, photo_url, photos, amenities")
    .eq("id", id)
    .maybeSingle();
  if (!p || p.owner_id !== user.id) return fail("Unknown place.");

  // 20 writes per host per day
  const { data: use } = await db.rpc("bump_assistant_usage", { p_visitor: `writer:${user.id}` });
  if ((use?.[0]?.mine ?? 0) > 20) return fail("You've used the AI writer 20 times today. Try again tomorrow.", 429);

  const urls = [...new Set([...(p.photos ?? []), p.photo_url].filter(Boolean) as string[])].slice(0, 4);
  const photos = (await Promise.all(urls.map(photoPart))).filter(Boolean) as Part[];
  const notes = String(b.notes ?? "").slice(0, 500);

  const system = `You write listings for FillMyRoom, a North India stay-booking site. Write warm, honest, specific copy for travellers.
Never invent facts that the photos and details don't support (no made-up distances, views, or services). Indian English, simple words.
Output ONLY JSON: {"description": string, "amenities": string[], "highlights": string[]}
- description: 60–110 words, 2 short paragraphs, no emojis, no ALL CAPS, no price.
- amenities: only values from this list that are clearly visible in the photos or stated in the details: ${AMENITIES.join(", ")}.
- highlights: 3 very short phrases (2–5 words) a guest would care about, based on the photos.`;
  const details = `Place: ${p.name}
Type: ${p.property_type}
Town: ${p.town}
Address/landmark: ${p.address}
Sleeps up to: ${p.max_guests} guests
Amenities the host already ticked: ${(p.amenities ?? []).join(", ") || "none"}
Host's notes: ${notes || "none"}
Photos attached: ${photos.length}`;

  try {
    const out = parseJson(await gemini(system, [{ text: details }, ...photos], true));
    const description = String(out.description ?? "").trim().slice(0, 1500);
    const amenities = (Array.isArray(out.amenities) ? out.amenities : []).filter((a: string) => AMENITIES.includes(a));
    const highlights = (Array.isArray(out.highlights) ? out.highlights : []).map(String).slice(0, 3);
    if (!description) throw new Error("empty");
    return json({ description, amenities, highlights, photos_used: photos.length });
  } catch (e) {
    console.error("describe:", (e as Error).message);
    return fail("The AI writer is busy right now. Please try again in a minute.", 503);
  }
}

// ---------- summarize (AI review summary) ----------
async function summarize(propertyId: string) {
  if (!UUID.test(propertyId)) return fail("Unknown place.");
  const { data: reviews } = await db
    .from("reviews")
    .select("rating, comment, created_at")
    .eq("property_id", propertyId)
    .order("created_at", { ascending: false })
    .limit(40);
  const list = (reviews ?? []).filter((r) => (r.comment ?? "").trim().length > 3);
  if (list.length < 2) return json({ ok: true, skipped: "too few reviews" });

  const { data: existing } = await db.from("review_summaries").select("review_count").eq("property_id", propertyId).maybeSingle();
  if (existing && existing.review_count === list.length) return json({ ok: true, skipped: "up to date" });

  const system = `Summarise guest reviews of one stay for other travellers in ONE sentence of at most 22 words.
Mention what guests praise most and any repeated complaint, fairly. Plain English, no emojis, no quotes, don't start with "Guests".
Never mention names or numbers of reviews. Output only the sentence.`;
  const text = list.map((r) => `${r.rating}★ ${r.comment!.trim().slice(0, 400)}`).join("\n");
  try {
    let summary = (await gemini(system, [{ text }], false, 15000)).replace(/\s+/g, " ").replace(/^["']|["']$/g, "").trim();
    if (summary.length > 220) summary = summary.slice(0, 217).replace(/\s\S*$/, "") + "…";
    await db.from("review_summaries").upsert({ property_id: propertyId, summary, review_count: list.length, updated_at: new Date().toISOString() });
    return json({ ok: true, summary });
  } catch (e) {
    console.error("summarize:", (e as Error).message);
    return fail("AI busy", 503);
  }
}

async function backfill(limit: number) {
  const { data } = await db.rpc("places_needing_summary", { p_limit: Math.min(limit, 10) });
  const ids = ((data ?? []) as { property_id: string }[]).map((x) => x.property_id);
  const done: string[] = [];
  for (const id of ids) {
    const r = await summarize(id);
    if (r.status === 200) done.push(id);
  }
  return json({ ok: true, tried: ids.length, done: done.length });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("POST only", 405);
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return fail("Bad request");
  }
  try {
    switch (b.action) {
      case "describe": return await describe(req, b);
      case "summarize": return await summarize(String(b.property ?? ""));
      case "backfill": return await backfill(Number(b.limit) || 5);
      default: return fail("Unknown action");
    }
  } catch (e) {
    console.error(b.action, (e as Error).message);
    return fail("Something went wrong. Please try again.", 500);
  }
});
