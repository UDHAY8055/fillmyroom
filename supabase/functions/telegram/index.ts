// FillMyRoom Telegram bot
// Webhook (from Telegram): /start <code>, /report, /alerts, /stop, Accept/Decline buttons
// Server actions (from the database):
//   host_new      – new paid request → host gets it with ✅ Accept / ❌ Decline buttons
//   guest_status  – booking confirmed / declined / expired / cancelled → guest gets an update
//   autopilot     – autopilot posted tonight's deal → host is told
//   tick (every 30 min) – 8 AM host reports, arrival reminders, review requests, deal alerts
// Every server action re-reads the database and is safe to repeat.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const SITE = "https://fillmyroom.vercel.app";
const FN_URL = `${Deno.env.get("SUPABASE_URL")}/functions/v1/telegram`;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f-]{36}$/i;

// ---------- helpers ----------
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const rupees = (n: number) => "₹" + Number(n ?? 0).toLocaleString("en-IN");
const fmtDay = (d: string) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const istNow = () => new Date(Date.now() + 5.5 * 3600_000); // read with getUTC*
const istDate = (offsetDays = 0) => new Date(Date.now() + 5.5 * 3600_000 + offsetDays * 86400_000).toISOString().slice(0, 10);
const nightDate = () => new Date(Date.now() + 5.5 * 3600_000 - 6 * 3600_000).toISOString().slice(0, 10);
const istHour = () => istNow().getUTCHours();
const mapsLink = (p: { lat?: number | null; lng?: number | null; address?: string; town?: string; name?: string }) =>
  p.lat && p.lng
    ? `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name ?? ""} ${p.address ?? ""} ${p.town ?? ""}`)}`;

async function secretFor(token: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("fmr-webhook:" + token));
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 48);
}

async function tg(method: string, body: Record<string, unknown>) {
  if (!TOKEN) throw new Error("Telegram bot is not set up");
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const data = await r.json().catch(() => ({}));
  if (!data.ok) {
    // The person blocked the bot or deleted the chat: stop messaging them
    if (r.status === 403 && body.chat_id) await db.from("tg_chats").update({ active: false }).eq("chat_id", body.chat_id);
    throw new Error(`${method}: ${data.description ?? r.status}`);
  }
  return data.result;
}

type Button = { text: string; callback_data?: string; url?: string };
async function send(chatId: number, text: string, buttons?: Button[][]) {
  try {
    return await tg("sendMessage", {
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
    });
  } catch (e) {
    console.error("send:", (e as Error).message);
    return null;
  }
}

async function hostChats(ownerId: string): Promise<number[]> {
  const { data } = await db.from("tg_chats").select("chat_id").eq("owner_id", ownerId).eq("active", true);
  return (data ?? []).map((c) => c.chat_id);
}

// ---------- loading bookings & stays ----------
// deno-lint-ignore no-explicit-any
type Any = any;

async function loadBooking(id: string): Promise<Any | null> {
  const { data } = await db
    .from("bookings")
    .select("id, status, guest_name, guest_phone, guests, arrival_time, tg_host_at, tonight_offers!inner(offer_date, price, latest_checkin, properties!inner(id, name, town, address, lat, lng, owner_id))")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const o = (data as Any).tonight_offers;
  return { ...data, kind: "booking", property: o.properties, night: o.offer_date, room: o.price, latest_checkin: o.latest_checkin };
}

async function loadStay(id: string): Promise<Any | null> {
  const { data } = await db
    .from("reservations")
    .select("id, status, guest_name, guest_phone, guests, arrival_time, check_in, check_out, total_price, tg_host_at, properties!inner(id, name, town, address, lat, lng, owner_id)")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  return { ...data, kind: "stay", property: (data as Any).properties, room: (data as Any).total_price };
}

const load = (kind: string, id: string) => (kind === "booking" ? loadBooking(id) : loadStay(id));

async function payment(kind: string, id: string) {
  const { data } = await db
    .from("payments")
    .select("total, room_amount, fee, status, refund_amount")
    .eq(kind === "booking" ? "booking_id" : "reservation_id", id)
    .maybeSingle();
  return data;
}

const whenText = (x: Any) =>
  x.kind === "booking"
    ? `🌙 Tonight (${fmtDay(x.night)}) · arriving ${esc(x.arrival_time)}`
    : `📅 ${fmtDay(x.check_in)} → ${fmtDay(x.check_out)} · arriving ${esc(x.arrival_time)}`;

const pageLink = (x: Any) => `${SITE}/${x.kind === "booking" ? "booking" : "reservation"}/${x.id}`;

// ---------- host: new request ----------
async function hostNew(kind: string, id: string) {
  const x = await load(kind, id);
  if (!x || x.status !== "pending" || x.tg_host_at) return json({ ok: true, skipped: true });
  const chats = await hostChats(x.property.owner_id);
  if (!chats.length) return json({ ok: true, skipped: "no chat" });
  await db.from(kind === "booking" ? "bookings" : "reservations").update({ tg_host_at: new Date().toISOString() }).eq("id", id);

  const pay = await payment(kind, id);
  const k = kind === "booking" ? "b" : "s";
  const text =
    `🔔 <b>New paid request</b> · ${esc(x.property.name)}\n\n` +
    `👤 ${esc(x.guest_name)} · ${x.guests ?? 1} guest${(x.guests ?? 1) > 1 ? "s" : ""}\n` +
    `${whenText(x)}\n` +
    `💰 ${rupees(pay?.room_amount ?? x.room)} for you · paid online ✅\n` +
    `📞 ${esc(x.guest_phone)}\n\n` +
    `<i>If you don't answer, the request expires and the guest is refunded.</i>`;
  for (const chat of chats) {
    await send(chat, text, [[
      { text: "✅ Accept", callback_data: `ok:${k}:${id}` },
      { text: "❌ Decline", callback_data: `no:${k}:${id}` },
    ]]);
  }
  return json({ ok: true });
}

// ---------- guest: status updates ----------
async function guestMessage(x: Any): Promise<string> {
  const p = x.property;
  const pay = await payment(x.kind, x.id);
  if (x.status === "confirmed") {
    const { data: c } = await db.from("property_contacts").select("phone").eq("property_id", p.id).maybeSingle();
    const dates =
      x.kind === "booking"
        ? `🌙 Night of ${fmtDay(x.night)} · check in by ${esc(x.latest_checkin)} · check out 11 AM`
        : `📅 ${fmtDay(x.check_in)} → ${fmtDay(x.check_out)} · check out 11 AM`;
    return (
      `✅ <b>Confirmed!</b> ${esc(p.name)}, ${esc(p.town)}\n\n` +
      `${dates}\n📍 ${esc(p.address)}\n` +
      `🗺️ <a href="${mapsLink(p)}">Directions on Google Maps</a>\n` +
      (c?.phone ? `📞 Host: ${esc(c.phone)}\n` : "") +
      `\n<a href="${pageLink(x)}">Open your booking</a>`
    );
  }
  if (x.status === "rejected" || x.status === "expired") {
    const why = x.status === "rejected" ? "The host couldn't take this booking" : "The host didn't answer in time";
    return (
      `❌ <b>${why}.</b> Sorry!\n\n` +
      (pay ? `💸 Your full ${rupees(pay.refund_amount ?? pay.total)} is being refunded (5–7 working days).\n` : "") +
      `\n<a href="${SITE}/${x.kind === "booking" ? "tonight" : "stays"}/${encodeURIComponent(p.town)}">See other places in ${esc(p.town)}</a>`
    );
  }
  if (x.status === "cancelled") {
    return (
      `🚫 <b>Booking cancelled</b> · ${esc(p.name)}\n\n` +
      (pay?.refund_amount ? `💸 Refund: ${rupees(pay.refund_amount)} (5–7 working days).` : "No payment to refund.")
    );
  }
  return `⏳ <b>Waiting for the host</b> · ${esc(p.name)}\nI'll message you here as soon as they answer.\n\n<a href="${pageLink(x)}">Open your booking</a>`;
}

async function guestStatus(kind: string, id: string) {
  const x = await load(kind, id);
  if (!x) return json({ ok: true, skipped: true });
  const { data: subs } = await db
    .from("tg_guest_subs")
    .select("chat_id, tg_chats!inner(active)")
    .eq(kind === "booking" ? "booking_id" : "reservation_id", id)
    .eq("tg_chats.active", true);
  if (!subs?.length) return json({ ok: true, skipped: "no subs" });
  const text = await guestMessage(x);
  for (const s of subs) await send(s.chat_id, text);
  return json({ ok: true });
}

// ---------- host: autopilot posted ----------
async function autopilotPosted(offerId: string) {
  const { data } = await db
    .from("tonight_offers")
    .select("price, rooms_left, latest_checkin, properties!inner(name, normal_price, owner_id)")
    .eq("id", offerId)
    .maybeSingle();
  if (!data) return json({ ok: true, skipped: true });
  const p = (data as Any).properties;
  const off = Math.round((1 - data.price / p.normal_price) * 100);
  for (const chat of await hostChats(p.owner_id)) {
    await send(
      chat,
      `🤖 <b>Autopilot posted tonight's deal</b>\n${esc(p.name)}: ${rupees(data.price)} (${off}% off) · ${data.rooms_left} room${data.rooms_left > 1 ? "s" : ""} · check-in until ${esc(data.latest_checkin)}\n\n<a href="${SITE}/owner">Change or remove it</a>`
    );
  }
  return json({ ok: true });
}

// ---------- host: report ----------
async function hostReport(ownerId: string): Promise<string> {
  const lastNight = istDate(-1);
  const today = istDate();
  const yStart = new Date(lastNight + "T00:00:00+05:30").toISOString();
  const tStart = new Date(today + "T00:00:00+05:30").toISOString();

  const [places, filled, pendB, pendS, arrivals, reviews, auto, live] = await Promise.all([
    db.from("properties").select("id", { count: "exact", head: true }).eq("owner_id", ownerId),
    db.from("bookings").select("id, tonight_offers!inner(offer_date, price, properties!inner(owner_id))")
      .eq("status", "confirmed").eq("tonight_offers.offer_date", lastNight).eq("tonight_offers.properties.owner_id", ownerId),
    db.from("bookings").select("id, tonight_offers!inner(offer_date, properties!inner(owner_id))", { count: "exact", head: true })
      .eq("status", "pending").gte("tonight_offers.offer_date", nightDate()).eq("tonight_offers.properties.owner_id", ownerId),
    db.from("reservations").select("id, properties!inner(owner_id)", { count: "exact", head: true })
      .eq("status", "pending").eq("properties.owner_id", ownerId),
    db.from("reservations").select("guest_name, properties!inner(name, owner_id)")
      .eq("status", "confirmed").eq("check_in", today).eq("properties.owner_id", ownerId).limit(10),
    db.from("reviews").select("rating, properties!inner(owner_id)").gte("created_at", yStart).lt("created_at", tStart).eq("properties.owner_id", ownerId),
    db.from("autopilot").select("post_hour, properties!inner(owner_id)").eq("enabled", true).eq("properties.owner_id", ownerId),
    db.from("tonight_offers").select("id, properties!inner(owner_id)", { count: "exact", head: true })
      .eq("offer_date", nightDate()).gt("rooms_left", 0).eq("properties.owner_id", ownerId),
  ]);

  const filledList = (filled.data ?? []) as Any[];
  const earned = filledList.reduce((n, b) => n + (b.tonight_offers?.price ?? 0), 0);
  const revs = (reviews.data ?? []) as Any[];
  const avg = revs.length ? (revs.reduce((n, r) => n + r.rating, 0) / revs.length).toFixed(1) : "";
  const pending = (pendB.count ?? 0) + (pendS.count ?? 0);
  const autoList = (auto.data ?? []) as Any[];
  const arr = (arrivals.data ?? []) as Any[];

  return (
    `☀️ <b>Good morning! Your FillMyRoom report</b>\n${fmtDay(today)} · ${places.count ?? 0} place${places.count === 1 ? "" : "s"}\n\n` +
    `🌙 Last night: ${filledList.length ? `${filledList.length} room${filledList.length > 1 ? "s" : ""} filled · ${rupees(earned)} earned` : "no tonight bookings"}\n` +
    `📅 Arriving today: ${arr.length ? arr.map((a) => `${esc(a.guest_name)} (${esc(a.properties.name)})`).join(", ") : "none"}\n` +
    `⏳ Waiting for your answer: ${pending ? `<b>${pending}</b>` : "none"}\n` +
    `⭐ New reviews: ${revs.length ? `${revs.length} · avg ${avg}★` : "none"}\n` +
    `🤖 Autopilot: ${autoList.length ? `on for ${autoList.length} place${autoList.length > 1 ? "s" : ""}` : "off"} · live deals now: ${live.count ?? 0}\n\n` +
    `<a href="${SITE}/owner">Open host dashboard</a>`
  );
}

// ---------- tick: reports, reminders, review requests, deal alerts ----------
async function tick() {
  const hour = istHour();
  const today = istDate();
  const out: Record<string, number> = { reports: 0, reminders: 0, reviews: 0, deals: 0 };

  // 1) 8 AM host reports (once a day)
  if (hour >= 8 && hour < 12) {
    const { data: chats } = await db
      .from("tg_chats")
      .select("chat_id, owner_id, last_report")
      .not("owner_id", "is", null)
      .eq("active", true)
      .or(`last_report.is.null,last_report.lt.${today}`)
      .limit(50);
    for (const c of chats ?? []) {
      await db.from("tg_chats").update({ last_report: today }).eq("chat_id", c.chat_id);
      if (await send(c.chat_id, await hostReport(c.owner_id))) out.reports++;
    }
  }

  // 2) Arrival-day reminders for planned stays (from 9 AM)
  if (hour >= 9 && hour < 21) {
    const { data: subs } = await db
      .from("tg_guest_subs")
      .select("id, chat_id, reservation_id, reservations!inner(status, check_in)")
      .eq("reminded", false)
      .eq("reservations.status", "confirmed")
      .eq("reservations.check_in", today)
      .limit(50);
    for (const s of (subs ?? []) as Any[]) {
      await db.from("tg_guest_subs").update({ reminded: true }).eq("id", s.id);
      const x = await loadStay(s.reservation_id);
      if (!x) continue;
      const msg = (await guestMessage(x)).replace("✅ <b>Confirmed!</b>", "🧳 <b>Today's the day!</b>");
      if (await send(s.chat_id, msg)) out.reminders++;
    }
  }

  // 3) "How was your stay?" the morning after (from 10 AM)
  if (hour >= 10 && hour < 21) {
    const { data: subs } = await db
      .from("tg_guest_subs")
      .select("id, chat_id, booking_id, reservation_id, created_at, bookings(status, tonight_offers(offer_date, properties(name))), reservations(status, check_out, properties(name))")
      .eq("review_asked", false)
      .limit(100);
    for (const s of (subs ?? []) as Any[]) {
      const b = s.bookings, r = s.reservations;
      let due = false, name = "", link = "";
      if (b && b.status === "confirmed" && b.tonight_offers?.offer_date < today) {
        due = true; name = b.tonight_offers.properties?.name; link = `${SITE}/booking/${s.booking_id}`;
      } else if (r && r.status === "confirmed" && r.check_out <= today) {
        due = true; name = r.properties?.name; link = `${SITE}/reservation/${s.reservation_id}`;
      } else if ((b && b.status !== "confirmed" && b.status !== "pending") || (r && r.status !== "confirmed" && r.status !== "pending")) {
        await db.from("tg_guest_subs").update({ review_asked: true }).eq("id", s.id); // nothing to review
        continue;
      }
      if (!due) continue;
      await db.from("tg_guest_subs").update({ review_asked: true }).eq("id", s.id);
      const { count } = await db.from("reviews").select("id", { count: "exact", head: true })
        .eq(s.booking_id ? "booking_id" : "reservation_id", s.booking_id ?? s.reservation_id);
      if (count) continue;
      if (await send(s.chat_id, `🙏 <b>How was your stay at ${esc(name)}?</b>\nA quick rating helps other late travellers, and the host too.`, [[
        { text: "⭐ Rate your stay", url: link },
      ]])) out.reviews++;
    }
  }

  // 4) Deal alerts (3 PM – 2 AM)
  if (hour >= 15 || hour < 2) out.deals = await runDealAlerts();
  await db.from("deal_alert_sent").delete().lt("sent_at", new Date(Date.now() - 3 * 86400_000).toISOString());
  return json({ ok: true, ...out });
}

async function runDealAlerts(onlyAlert?: string): Promise<number> {
  let q = db.from("deal_alerts").select("id, chat_id, town, max_price, tg_chats!inner(active)").eq("tg_chats.active", true);
  if (onlyAlert) q = q.eq("id", onlyAlert);
  const { data: alerts } = await q.limit(200);
  let sent = 0;
  const night = nightDate();
  for (const a of (alerts ?? []) as Any[]) {
    const { data: offers } = await db
      .from("tonight_offers")
      .select("id, price, rooms_left, latest_checkin, properties!inner(name, town, approved, normal_price, property_type)")
      .eq("offer_date", night)
      .gt("rooms_left", 0)
      .lte("price", a.max_price)
      .eq("properties.approved", true)
      .ilike("properties.town", a.town)
      .order("price")
      .limit(10);
    if (!offers?.length) continue;
    const { data: done } = await db.from("deal_alert_sent").select("offer_id").eq("alert_id", a.id);
    const seen = new Set((done ?? []).map((d) => d.offer_id));
    const fresh = (offers as Any[]).filter((o) => !seen.has(o.id)).slice(0, 3);
    if (!fresh.length) continue;
    await db.from("deal_alert_sent").insert(fresh.map((o) => ({ alert_id: a.id, offer_id: o.id })));
    const lines = fresh.map((o) => {
      const off = Math.round((1 - o.price / o.properties.normal_price) * 100);
      return `🏠 <b>${esc(o.properties.name)}</b>\n${rupees(o.price)}${off > 0 ? ` <s>${rupees(o.properties.normal_price)}</s> (${off}% off)` : ""} · check-in until ${esc(o.latest_checkin)}\n<a href="${SITE}/book/${o.id}">Book now</a>`;
    });
    if (await send(a.chat_id, `🔔 <b>Tonight in ${esc(a.town)} under ${rupees(a.max_price)}</b>\n\n${lines.join("\n\n")}`)) sent++;
  }
  return sent;
}

// ---------- webhook ----------
const HELP =
  `<b>FillMyRoom bot</b> 🌙\n\n` +
  `Hosts: get new requests with Accept/Decline buttons and a report every morning. Connect from your host dashboard.\n` +
  `Guests: get booking updates, directions and deal alerts. Connect from your booking page or a town page.\n\n` +
  `/report – host report now\n/alerts – your deal alerts\n/stop – stop all messages`;

async function handleStart(chat: Any, code: string) {
  await db.from("tg_chats").upsert({ chat_id: chat.id, first_name: chat.first_name ?? null, active: true }, { onConflict: "chat_id" });
  if (!code) return send(chat.id, `Hi${chat.first_name ? ` ${esc(chat.first_name)}` : ""}! 👋\n\n${HELP}`);

  const { data: c } = await db.from("tg_codes").select("*").eq("code", code).maybeSingle();
  if (!c) return send(chat.id, "This link has expired. Please open it again from the FillMyRoom website.");
  await db.from("tg_codes").delete().eq("code", code);

  if (c.kind === "host") {
    await db.from("tg_chats").update({ owner_id: c.owner_id }).eq("chat_id", chat.id);
    const { count } = await db.from("properties").select("id", { count: "exact", head: true }).eq("owner_id", c.owner_id);
    return send(
      chat.id,
      `✅ <b>Connected as a host</b> (${count ?? 0} place${count === 1 ? "" : "s"}).\n\n` +
        `• New paid requests arrive here with ✅ Accept / ❌ Decline buttons\n• A short report every morning at 8 AM\n• A note when Autopilot posts tonight's deal\n\n/report for a report now · /stop to disconnect`
    );
  }
  if (c.kind === "booking" || c.kind === "stay") {
    const kind = c.kind === "booking" ? "booking" : "stay";
    const id = c.booking_id ?? c.reservation_id;
    await db.from("tg_guest_subs").upsert(
      { chat_id: chat.id, ...(kind === "booking" ? { booking_id: id } : { reservation_id: id }) },
      { onConflict: kind === "booking" ? "chat_id,booking_id" : "chat_id,reservation_id", ignoreDuplicates: true }
    );
    const x = await load(kind, id);
    if (!x) return send(chat.id, "I couldn't find that booking.");
    return send(chat.id, `🔗 <b>Connected!</b> I'll send updates for this booking here, plus directions and a reminder.\n\n${await guestMessage(x)}`);
  }
  if (c.kind === "alert") {
    const { data: alert } = await db
      .from("deal_alerts")
      .upsert({ chat_id: chat.id, town: c.town, max_price: c.max_price }, { onConflict: "chat_id,town" })
      .select("id")
      .single();
    await send(
      chat.id,
      `🔔 <b>Deal alert on:</b> ${esc(c.town)}, tonight, under ${rupees(c.max_price)}.\nI'll message you (3 PM – 2 AM) when a matching room is posted.\n\n/alerts to see or remove alerts`
    );
    if (alert && (istHour() >= 15 || istHour() < 2)) await runDealAlerts(alert.id);
    return;
  }
}

async function handleCallback(q: Any) {
  const chatId = q.message?.chat?.id;
  const data = String(q.data ?? "");
  const answer = (text: string) => tg("answerCallbackQuery", { callback_query_id: q.id, text }).catch(() => {});

  const m = data.match(/^(ok|no):(b|s):([0-9a-f-]{36})$/);
  if (m) {
    const { data: chat } = await db.from("tg_chats").select("owner_id").eq("chat_id", chatId).maybeSingle();
    if (!chat?.owner_id) return answer("Connect this chat from your host dashboard first.");
    const kind = m[2] === "b" ? "booking" : "stay";
    const { data: result, error } = await db.rpc("host_answer", { p_kind: kind, p_id: m[3], p_owner: chat.owner_id, p_accept: m[1] === "ok" });
    if (error) return answer("Something went wrong. Please use the dashboard.");
    const label: Record<string, string> = {
      confirmed: "✅ Accepted. The guest has been told.",
      rejected: "❌ Declined. The guest gets a full refund.",
      full: "No rooms left tonight. Decline it or add rooms on the dashboard.",
      dates_taken: "Those dates are already booked. Please decline.",
      cancelled: "The guest already cancelled.",
      expired: "This request has expired.",
      not_allowed: "This isn't your place.",
    };
    const msg = label[result as string] ?? `Already ${result}.`;
    await answer(msg);
    if (["confirmed", "rejected", "cancelled", "expired"].includes(result as string)) {
      await tg("editMessageText", {
        chat_id: chatId,
        message_id: q.message.message_id,
        text: `${q.message.text}\n\n${msg}`,
        link_preview_options: { is_disabled: true },
      }).catch(() => {});
    }
    return;
  }

  const rm = data.match(/^rm:([0-9a-f-]{36})$/);
  if (rm) {
    await db.from("deal_alerts").delete().eq("id", rm[1]).eq("chat_id", chatId);
    await answer("Alert removed");
    await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: q.message.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => {});
    return;
  }
  return answer("");
}

async function handleUpdate(u: Any) {
  if (u.callback_query) return handleCallback(u.callback_query);
  const msg = u.message;
  if (!msg?.chat || msg.chat.type !== "private" || typeof msg.text !== "string") return;
  const chat = msg.chat;
  const [cmd, arg = ""] = msg.text.trim().split(/\s+/, 2);
  const command = cmd.split("@")[0].toLowerCase();

  if (command === "/start") return handleStart(chat, arg.replace(/[^a-f0-9]/gi, "").slice(0, 32));
  if (command === "/report") {
    const { data: c } = await db.from("tg_chats").select("owner_id").eq("chat_id", chat.id).maybeSingle();
    if (!c?.owner_id) return send(chat.id, "Reports are for hosts. Connect from your host dashboard: " + SITE + "/owner");
    return send(chat.id, await hostReport(c.owner_id));
  }
  if (command === "/alerts") {
    const { data: alerts } = await db.from("deal_alerts").select("id, town, max_price").eq("chat_id", chat.id);
    if (!alerts?.length) return send(chat.id, `No deal alerts yet. Open any town on ${SITE} and tap 🔔 <b>Alert me</b>.`);
    return send(
      chat.id,
      `🔔 <b>Your deal alerts</b>\n` + alerts.map((a) => `• ${esc(a.town)}, under ${rupees(a.max_price)}`).join("\n"),
      alerts.map((a) => [{ text: `Remove ${a.town}`, callback_data: `rm:${a.id}` }])
    );
  }
  if (command === "/stop") {
    await db.from("tg_guest_subs").delete().eq("chat_id", chat.id);
    await db.from("deal_alerts").delete().eq("chat_id", chat.id);
    await db.from("tg_chats").update({ owner_id: null }).eq("chat_id", chat.id);
    return send(chat.id, "🛑 Done. You won't get any more messages from me. Use a link on the website to connect again.");
  }
  return send(chat.id, HELP);
}

// ---------- setup ----------
let botName: string | null = null;
async function botInfo() {
  if (!TOKEN) return { configured: false, username: null };
  if (!botName) botName = (await tg("getMe", {})).username;
  return { configured: true, username: botName };
}

async function setup() {
  const secret = await secretFor(TOKEN);
  await tg("setWebhook", { url: FN_URL, secret_token: secret, allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
  await tg("setMyCommands", {
    commands: [
      { command: "report", description: "Host report now" },
      { command: "alerts", description: "Your deal alerts" },
      { command: "stop", description: "Stop all messages" },
    ],
  });
  await tg("setMyDescription", { description: "FillMyRoom: rooms still empty tonight at up to half price. Booking updates for guests, Accept/Decline and morning reports for hosts." }).catch(() => {});
  return json({ ok: true, ...(await botInfo()) });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  // Telegram webhook
  const tgSecret = req.headers.get("x-telegram-bot-api-secret-token");
  if (tgSecret !== null) {
    if (!TOKEN || tgSecret !== (await secretFor(TOKEN))) return json({ error: "forbidden" }, 401);
    try {
      await handleUpdate(await req.json());
    } catch (e) {
      console.error("update:", (e as Error).message);
    }
    return json({ ok: true }); // always 200 so Telegram doesn't resend
  }

  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  try {
    const id = String(b.id ?? "");
    const kind = b.kind === "booking" ? "booking" : "stay";
    switch (b.action) {
      case "bot": return json(await botInfo());
      case "setup": return await setup();
      case "host_new": return UUID.test(id) && TOKEN ? await hostNew(kind, id) : json({ ok: true, skipped: true });
      case "guest_status": return UUID.test(id) && TOKEN ? await guestStatus(kind, id) : json({ ok: true, skipped: true });
      case "autopilot": return UUID.test(id) && TOKEN ? await autopilotPosted(id) : json({ ok: true, skipped: true });
      case "tick": return TOKEN ? await tick() : json({ ok: true, skipped: "no bot" });
      default: return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    console.error(b.action, (e as Error).message);
    return json({ error: "Something went wrong" }, 500);
  }
});
