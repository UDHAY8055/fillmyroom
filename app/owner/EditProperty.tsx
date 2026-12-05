"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { AMENITIES } from "@/lib/listing";

type Editable = {
  id: string;
  name: string;
  address: string;
  normal_price: number;
  max_guests: number;
  description?: string;
  amenities?: string[];
};

const inputClass =
  "w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-ink bg-white";

// "Edit details" panel for the owner's property (name, address, price, guests, phone)
export default function EditProperty({
  property,
  onSaved,
}: {
  property: Editable;
  onSaved: (p: Partial<Editable>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(property.name);
  const [address, setAddress] = useState(property.address);
  const [price, setPrice] = useState(String(property.normal_price));
  const [guests, setGuests] = useState(String(property.max_guests));
  const [phone, setPhone] = useState("");
  const [description, setDescription] = useState(property.description ?? "");
  const [amenities, setAmenities] = useState<string[]>(property.amenities ?? []);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  async function openPanel() {
    setOpen(true);
    setMsg("");
    const { data } = await supabase
      .from("property_contacts")
      .select("phone")
      .eq("property_id", property.id)
      .maybeSingle();
    setPhone((data?.phone as string) ?? "");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    const changes = {
      name,
      address,
      normal_price: Number(price),
      max_guests: Number(guests),
      description: description.trim(),
      amenities,
    };
    const { error } = await supabase.from("properties").update(changes).eq("id", property.id);
    if (!error && phone.trim()) {
      const { error: e2 } = await supabase
        .from("property_contacts")
        .upsert({ property_id: property.id, phone: phone.trim() });
      if (e2) {
        setSaving(false);
        setMsg(e2.message);
        return;
      }
    }
    setSaving(false);
    if (error) {
      setMsg(error.message);
      return;
    }
    onSaved(changes);
    setOpen(false);
  }

  if (!open) {
    return (
      <button
        onClick={openPanel}
        className="text-sm font-semibold underline rounded-lg px-2 py-1 hover:bg-gray-100"
      >
        Edit details
      </button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 grid place-items-end sm:place-items-center"
      onClick={() => setOpen(false)}
    >
      <form
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Edit your place</h2>
          <button type="button" onClick={() => setOpen(false)} className="text-2xl text-muted" aria-label="Close">
            ×
          </button>
        </div>
        <label className="block">
          <span className="text-sm font-semibold">Property name</span>
          <input required value={name} onChange={(e) => setName(e.target.value)} className={`mt-1 ${inputClass}`} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold">Address / landmark</span>
          <input required value={address} onChange={(e) => setAddress(e.target.value)} className={`mt-1 ${inputClass}`} />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className="text-sm font-semibold">Usual price / night (₹)</span>
            <input required type="number" min="100" value={price} onChange={(e) => setPrice(e.target.value)} className={`mt-1 ${inputClass}`} />
          </label>
          <label className="block">
            <span className="text-sm font-semibold">Max guests</span>
            <input required type="number" min="1" value={guests} onChange={(e) => setGuests(e.target.value)} className={`mt-1 ${inputClass}`} />
          </label>
        </div>
        <label className="block">
          <span className="text-sm font-semibold">Describe your place</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            maxLength={1500}
            placeholder="e.g. Cosy wooden room with a balcony facing the Dhauladhar range, 5 minutes' walk from the bus stand."
            className={`mt-1 ${inputClass}`}
          />
        </label>
        <div>
          <span className="text-sm font-semibold">What do you offer?</span>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {AMENITIES.map((a) => {
              const on = amenities.includes(a.value);
              return (
                <button
                  type="button"
                  key={a.value}
                  onClick={() =>
                    setAmenities(on ? amenities.filter((x) => x !== a.value) : [...amenities, a.value])
                  }
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm text-left transition ${
                    on ? "border-ink border-2 bg-gray-50 font-semibold" : "border-gray-300 hover:border-ink"
                  }`}
                >
                  <span>{a.icon}</span>
                  {a.label}
                </button>
              );
            })}
          </div>
        </div>
        <label className="block">
          <span className="text-sm font-semibold">Phone (shown only to confirmed guests)</span>
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile" className={`mt-1 ${inputClass}`} />
        </label>
        {msg && <p className="text-sm text-red-600">{msg}</p>}
        <button
          disabled={saving}
          className="w-full bg-clay hover:bg-clay-dark disabled:opacity-60 text-white font-semibold rounded-xl py-3.5 transition"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
      </form>
    </div>
  );
}
