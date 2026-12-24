# FillMyRoom 🌙

**Room still empty tonight? Fill it at half price.**

FillMyRoom is a booking platform for North India, built around one idea: an empty room earns ₹0, so a hotel or homestay owner would rather sell it at half price at 11 PM than leave it empty. Owners post tonight's unsold rooms; late-arriving travellers book them, even after midnight. Guests can also book future dates at the usual price.

**Live demo:** https://fillmyroom.vercel.app &nbsp;·&nbsp; Payments run in **Razorpay test mode**: no real money moves.

> Built solo as a portfolio project by **Udhayveer Singh**, with a focus on automation: a Telegram bot, scheduled jobs, AI features and event-driven backend logic.

---

## What it does

**For travellers**
- Search 413 places across every district of Himachal, Uttarakhand, J&K, Ladakh, Punjab, Chandigarh, Haryana, Delhi, UP and Rajasthan
- Tonight's deals or future dates, with a map with price pins, filters (category, price, amenities, guest favourites), Saved and Recently viewed
- **Pay online** with Razorpay (UPI, card, netbanking): room price plus a ₹49 booking fee, with automatic refunds
- Booking status pages that update live, cancellation, and reviews after the stay
- **"Ask FillMyRoom" AI chatbot:** "Manali mein kal 3 log, ₹1200 tak" → real rooms from the database (understands Hinglish)

**For hosts**
- List a place, post tonight's offer in seconds, accept or decline requests, block dates, pin the exact map location, upload photos
- Earnings dashboard: hosts keep 100% of the room price

## Automations ⚙️

| Automation | How it works |
|---|---|
| **Telegram bot for hosts** | A new paid request arrives on Telegram with **✅ Accept / ❌ Decline** buttons. Tapping one updates the booking and tells the guest. |
| **Morning host report** | Every day at 8 AM: last night's bookings and earnings, arrivals today, pending requests, new reviews. |
| **Guest journey messages** | Confirmation with Google Maps directions and the host's number, a reminder on arrival day, and a "rate your stay" message the next morning. |
| **Deal alerts** | "🔔 Alert me" on a town page. The guest gets a Telegram message when a room tonight drops under their price. |
| **Autopilot deals** | The host sets a rule once, e.g. "7 PM, 40% off". A scheduled job posts tonight's deal every evening and skips blocked or booked nights. |
| **AI listing writer** | Gemini looks at the host's photos and drafts the description and the amenities it can see. |
| **AI review summary** | When a new review arrives, a database trigger asks Gemini for a one-line summary shown on the listing. |
| **Payments housekeeping** | Every 10 minutes: expire requests the host never answered, refund them, clean up unpaid checkouts, retry failed refunds. |
| **Sample data rollover** | A nightly job keeps demo deals fresh. |

## How it's built

```
Next.js 16 (App Router, React 19, Tailwind v4) ── hosted on Vercel
        │  publishable key, protected by row-level security
        ▼
Supabase
 ├─ Postgres: 17 tables, RLS policies, SQL functions, triggers
 ├─ pg_cron: autopilot (15 min), telegram tick (30 min), payments housekeeping (10 min), nightly sample deals
 ├─ pg_net: database triggers call Edge Functions (refunds, Telegram, AI summaries)
 └─ Edge Functions (Deno / TypeScript)
     ├─ payments        Razorpay orders, HMAC signature check, capture, refunds
     ├─ stay-assistant  Gemini chatbot: extract filters → search DB → reply
     ├─ telegram        bot webhook + notifications, reports, alerts
     ├─ ai-tools        listing writer (vision) + review summaries
     └─ notify-owner    optional email alerts
```

Key design choices:
- **Money is server-side only.** The browser can't create bookings directly. The `payments` function verifies the Razorpay signature, checks the amount, captures the payment, and only then shows the request to the host.
- **Refund rules live in the database.** A trigger refunds the full amount if the host declines or never answers, or if the guest cancels early. If the guest cancels after confirmation, only the room price is refunded.
- **Every automation is safe to repeat.** Jobs re-read the database and mark what they've done, so a retry never double-sends or double-refunds.
- **"Night" runs until 6 AM**, so a 2 AM booking counts as last night's stay, and deals disappear once their check-in deadline passes.

## Repository map

```
app/                     pages (traveller side, /owner host dashboard, booking status pages)
components/              UI (search, listing cards, map, chatbot widget, Telegram connect…)
lib/                     helpers (night rules, places database, payments, Telegram links, URL filters)
supabase/schema.sql      full database structure (tables, policies, functions, triggers, cron jobs)
supabase/migrations/     history of database changes
supabase/functions/      Edge Functions (payments, stay-assistant, telegram, ai-tools, notify-owner)
```

## Run it yourself

1. Create a [Supabase](https://supabase.com) project and run `supabase/schema.sql` in the SQL editor. Change the `functions/v1` URLs inside to your project's URL.
2. Deploy the Edge Functions in `supabase/functions/` with JWT verification **off** (they check access themselves). Add the secrets listed in `.env.example`.
3. Copy `.env.example` to `.env.local` and fill in your Supabase URL and publishable key.
4. `npm install` then `npm run dev`, and open http://localhost:3000
5. Optional: create a Telegram bot with @BotFather, add `TELEGRAM_BOT_TOKEN`, then POST `{"action":"setup"}` to the `telegram` function once.

## Testing

Tested with several rounds of manual QA (functional, regression and business-logic), with 15 reported issues fixed. Razorpay test payments: UPI `success@razorpay`, or card `5267 3181 8797 5449` with any future expiry, any CVV and OTP `1234`.

---

*Prototype: listings marked "Sample listing" are demo data.*
