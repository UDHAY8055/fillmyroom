// Emails the property owner when a traveller books tonight or requests future dates.
// Called by a database trigger with { kind: "booking" | "reservation", id }.
// Each row is emailed at most once (notified_at), so repeat calls do nothing.
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const SITE = "https://fillmyroom.vercel.app";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const fmt = (d: string) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let kind = "", id = "";
  try {
    ({ kind, id } = await req.json());
  } catch {
    return json({ error: "bad body" }, 400);
  }
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["booking", "reservation"].includes(kind)) return json({ error: "bad input" }, 400);

  const user = Deno.env.get("SMTP_USER");
  const pass = Deno.env.get("SMTP_PASS");
  if (!user || !pass) return json({ skipped: "email not set up yet" });

  const table = kind === "booking" ? "bookings" : "reservations";
  const fields =
    kind === "booking"
      ? "id, guest_name, arrival_time, guests, tonight_offers(offer_date, price, properties(name, town, owner_id))"
      : "id, guest_name, arrival_time, guests, check_in, check_out, total_price, properties(name, town, owner_id)";

  // Claim the row so it is only ever emailed once
  const { data: row, error } = await db
    .from(table)
    .update({ notified_at: new Date().toISOString() })
    .eq("id", id)
    .is("notified_at", null)
    .select(fields)
    .maybeSingle();
  if (error) return json({ error: error.message }, 500);
  if (!row) return json({ skipped: "already sent or not found" });

  // deno-lint-ignore no-explicit-any
  const r = row as any;
  const prop = kind === "booking" ? r.tonight_offers?.properties : r.properties;
  if (!prop) return json({ error: "property missing" }, 500);

  const { data: owner } = await db.auth.admin.getUserById(prop.owner_id);
  const to = owner?.user?.email;
  if (!to) return json({ skipped: "owner has no email" });

  const guests = `${r.guests ?? 1} guest${(r.guests ?? 1) > 1 ? "s" : ""}`;
  const subject =
    kind === "booking"
      ? `New booking tonight: ${r.guest_name} at ${prop.name}`
      : `Stay request: ${r.guest_name} at ${prop.name}, ${fmt(r.check_in)} – ${fmt(r.check_out)}`;
  const lines =
    kind === "booking"
      ? [
          ["Guest", r.guest_name],
          ["Guests", guests],
          ["Arriving", r.arrival_time],
          ["Night of", fmt(r.tonight_offers.offer_date)],
          ["Price", `₹${r.tonight_offers.price}`],
        ]
      : [
          ["Guest", r.guest_name],
          ["Guests", guests],
          ["Dates", `${fmt(r.check_in)} – ${fmt(r.check_out)}`],
          ["Arriving", r.arrival_time],
          ["Total", `₹${r.total_price}`],
        ];
  const action = kind === "booking" ? "Confirm it soon — the guest is on the way." : "Accept or decline it from your dashboard.";

  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#222">
  <h2 style="color:#A65A35;margin:0 0 4px">FillMyRoom</h2>
  <p style="font-size:18px;margin:16px 0 8px"><b>${esc(subject)}</b></p>
  <table style="border-collapse:collapse;width:100%;font-size:15px">${lines
    .map(([k, v]) => `<tr><td style="padding:6px 0;color:#717171">${esc(k)}</td><td style="padding:6px 0"><b>${esc(v)}</b></td></tr>`)
    .join("")}</table>
  <p style="margin:16px 0">${esc(action)}</p>
  <a href="${SITE}/owner" style="display:inline-block;background:#A65A35;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Open Host dashboard</a>
  <p style="color:#717171;font-size:12px;margin-top:24px">${esc(prop.name)}, ${esc(prop.town)}</p>
</div>`;
  const text = `${subject}\n\n${lines.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${action}\n${SITE}/owner`;

  try {
    const transport = nodemailer.createTransport({
      host: Deno.env.get("SMTP_HOST") ?? "smtp.gmail.com",
      port: Number(Deno.env.get("SMTP_PORT") ?? 465),
      secure: true,
      auth: { user, pass },
    });
    await transport.sendMail({ from: `FillMyRoom <${Deno.env.get("SMTP_FROM") ?? user}>`, to, subject, text, html });
  } catch (e) {
    await db.from(table).update({ notified_at: null }).eq("id", id); // allow a retry
    return json({ error: `send failed: ${(e as Error).message}` }, 502);
  }
  return json({ sent: to });
});
