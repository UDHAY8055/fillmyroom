"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { rupees } from "@/lib/listing";

type Rule = {
  enabled: boolean;
  post_hour: number;
  discount_pct: number;
  rooms: number;
  latest_checkin: string;
};

const HOURS = [14, 15, 16, 17, 18, 19, 20, 21, 22];
const CHECKIN_TIMES = ["10:00 PM", "11:00 PM", "11:59 PM", "1:00 AM", "2:00 AM", "3:00 AM", "4:00 AM"];
// Check-in time on a 0–30 hour scale (1:00 AM → 25) so it can be compared with the posting hour
function checkinHour(t: string) {
  const m = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return 24;
  let h = (Number(m[1]) % 12) + Number(m[2]) / 60;
  if (m[3].toUpperCase() === "PM") h += 12;
  return h < 6 ? h + 24 : h;
}
const DEFAULT_RULE = { enabled: true, post_hour: 19, discount_pct: 40, rooms: 1, latest_checkin: "11:59 PM" };
const hourLabel = (h: number) => `${h > 12 ? h - 12 : h}:00 ${h >= 12 ? "PM" : "AM"}`;
const selectClass = "w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-ink bg-white";

// Host: post tonight's deal automatically every evening
export default function Autopilot({
  propertyId,
  normalPrice,
  wholePlace,
}: {
  propertyId: string;
  normalPrice: number;
  wholePlace: boolean;
}) {
  const [rule, setRule] = useState<Rule | null | undefined>(undefined);
  const [draft, setDraft] = useState<Rule>(DEFAULT_RULE);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    supabase
      .from("autopilot")
      .select("enabled, post_hour, discount_pct, rooms, latest_checkin")
      .eq("property_id", propertyId)
      .maybeSingle()
      .then(({ data }) => {
        setRule((data as Rule) ?? null);
        if (data) setDraft(data as Rule);
      });
  }, [propertyId]);

  async function save(next: Rule) {
    setSaving(true);
    setMsg("");
    const { error } = await supabase
      .from("autopilot")
      .upsert({ property_id: propertyId, ...next, rooms: wholePlace ? 1 : next.rooms, updated_at: new Date().toISOString() });
    setSaving(false);
    if (error) return setMsg(error.message);
    setRule(next);
    setEditing(false);
  }

  if (rule === undefined) return null;
  const price = Math.max(100, Math.round((normalPrice * (100 - draft.discount_pct)) / 100));
  // At least 1 hour between posting and the last check-in, or nobody could book in time
  const windowHours = checkinHour(draft.latest_checkin) - draft.post_hour;
  const timeError = windowHours < 1 ? "Please pick a check-in deadline at least 1 hour after your posting time." : "";
  const on = rule?.enabled;

  return (
    <section className="rounded-3xl border border-line p-5">
      <div className="flex items-start gap-4">
        <div className="text-3xl">🤖</div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold">
            Autopilot {on && <span className="ml-1 text-sm font-semibold text-green-700">● On</span>}
          </h3>
          <p className="text-sm text-muted">
            {on
              ? `Every evening at ${hourLabel(rule!.post_hour)}, tonight's deal goes live by itself at ${rupees(
                  Math.max(100, Math.round((normalPrice * (100 - rule!.discount_pct)) / 100))
                )} (${rule!.discount_pct}% off). Skipped on nights you've blocked or booked.`
              : "Forget to post? Autopilot puts your empty rooms on tonight's deals at the same time every evening."}
          </p>
        </div>
        {!editing && (
          <div className="shrink-0 flex flex-col items-end gap-2">
            <button onClick={() => setEditing(true)} className="text-sm font-semibold underline">
              {rule ? "Edit" : "Set up"}
            </button>
            {rule && (
              <button
                disabled={saving}
                onClick={() => save({ ...rule, enabled: !rule.enabled })}
                className="text-sm font-semibold text-muted underline disabled:opacity-50"
              >
                {rule.enabled ? "Pause" : "Turn on"}
              </button>
            )}
          </div>
        )}
      </div>

      {editing && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-sm font-semibold">Post every day at</span>
              <select
                value={draft.post_hour}
                onChange={(e) => setDraft({ ...draft, post_hour: Number(e.target.value) })}
                className={`mt-1 ${selectClass}`}
              >
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Discount</span>
              <select
                value={draft.discount_pct}
                onChange={(e) => setDraft({ ...draft, discount_pct: Number(e.target.value) })}
                className={`mt-1 ${selectClass}`}
              >
                {[20, 30, 40, 50].map((p) => (
                  <option key={p} value={p}>
                    {p}% off
                  </option>
                ))}
              </select>
            </label>
            {!wholePlace && (
              <label className="block">
                <span className="text-sm font-semibold">Rooms</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={draft.rooms}
                  onChange={(e) => setDraft({ ...draft, rooms: Math.max(1, Math.min(50, Number(e.target.value) || 1)) })}
                  className={`mt-1 ${selectClass}`}
                />
              </label>
            )}
            <label className="block">
              <span className="text-sm font-semibold">Check-in until</span>
              <select
                value={draft.latest_checkin}
                onChange={(e) => setDraft({ ...draft, latest_checkin: e.target.value })}
                className={`mt-1 ${selectClass}`}
              >
                {CHECKIN_TIMES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-sm">
            Tonight&apos;s price will be <b>{rupees(price)}</b> <span className="text-muted">(usually {rupees(normalPrice)})</span>
          </p>
          {timeError && <p className="text-sm text-red-600">{timeError}</p>}
          {msg && <p className="text-sm text-red-600">{msg}</p>}
          <div className="flex gap-3">
            <button
              disabled={saving || !!timeError}
              onClick={() => save({ ...draft, enabled: true })}
              className="flex-1 bg-clay hover:bg-clay-dark disabled:opacity-60 text-white font-semibold rounded-xl py-3 transition"
            >
              {saving ? "Saving…" : "Save & turn on"}
            </button>
            <button
              onClick={() => {
                setDraft(rule ?? DEFAULT_RULE); // throw away unsaved changes
                setMsg("");
                setEditing(false);
              }}
              className="rounded-xl border border-gray-300 px-5 font-semibold"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
