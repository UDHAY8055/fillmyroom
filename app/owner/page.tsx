"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import TonightOffer from "./TonightOffer";

type Property = {
  id: string;
  name: string;
  property_type: string;
  town: string;
  address: string | null;
  phone: string;
  normal_price: number;
  max_guests: number;
  approved: boolean;
};

const TYPES = [
  { value: "room", label: "Room (hotel / guesthouse)" },
  { value: "homestay", label: "Homestay" },
  { value: "farmhouse", label: "Farmhouse (whole place)" },
  { value: "villa", label: "Villa (whole place)" },
];

const TOWNS = ["Manali", "Kasol", "Shimla", "Dharamshala", "Mussoorie", "Rishikesh"];

const input = "border rounded-lg px-4 py-3 w-full";

export default function OwnerHome() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);

  // Form fields
  const [name, setName] = useState("");
  const [type, setType] = useState("homestay");
  const [town, setTown] = useState("Manali");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [price, setPrice] = useState("");
  const [guests, setGuests] = useState("2");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // 1. Check login, then load this owner's property (if any)
  useEffect(() => {
    async function load() {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        router.replace("/owner/login");
        return;
      }
      setUserId(data.user.id);
      setEmail(data.user.email ?? "");

      const { data: rows } = await supabase
        .from("properties")
        .select("*")
        .eq("owner_id", data.user.id)
        .limit(1);

      setProperty(rows && rows.length > 0 ? rows[0] : null);
      setLoading(false);
    }
    load();
  }, [router]);

  // 2. Save a new property
  async function saveProperty(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    setSaving(true);
    setMessage("");

    const { data, error } = await supabase
      .from("properties")
      .insert({
        owner_id: userId,
        name,
        property_type: type,
        town,
        address: address || null,
        phone,
        normal_price: Number(price),
        max_guests: Number(guests),
      })
      .select()
      .single();

    setSaving(false);
    if (error) return setMessage(error.message);
    setProperty(data);
  }

  async function logOut() {
    await supabase.auth.signOut();
    router.replace("/owner/login");
  }

  if (loading) return <p className="p-8 text-gray-500">Loading…</p>;

  return (
    <main className="min-h-screen w-full p-8 max-w-2xl mx-auto flex flex-col gap-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">FillMyRoom · Owner</h1>
        <button onClick={logOut} className="text-sm text-gray-600 border rounded-lg px-3 py-1">
          Log out
        </button>
      </div>
      <p className="text-gray-600">Welcome, {email} 👋</p>

      {property ? (
        /* ---------- Owner already has a property ---------- */
        <div className="border rounded-2xl p-6 flex flex-col gap-2">
          <p className="text-xs uppercase tracking-wide text-indigo-600 font-semibold">
            {TYPES.find((t) => t.value === property.property_type)?.label}
          </p>
          <h2 className="text-xl font-bold">{property.name}</h2>
          <p className="text-gray-600">
            {property.town}
            {property.address ? ` · ${property.address}` : ""}
          </p>
          <p className="text-gray-600">
            Usual price ₹{property.normal_price.toLocaleString("en-IN")} / night · Up to{" "}
            {property.max_guests} guests
          </p>
          <p className="text-gray-600">Phone: {property.phone}</p>

          {property.approved ? (
            <div className="mt-4">
              <TonightOffer
                propertyId={property.id}
                normalPrice={property.normal_price}
                wholePlace={property.property_type === "farmhouse" || property.property_type === "villa"}
              />
            </div>
          ) : (
            <p className="mt-2 rounded-lg bg-amber-50 text-amber-800 px-4 py-3 text-sm">
              Waiting for approval ⏳ FillMyRoom will check your property before it goes live.
            </p>
          )}
        </div>
      ) : (
        /* ---------- No property yet: show the form ---------- */
        <form onSubmit={saveProperty} className="border rounded-2xl p-6 flex flex-col gap-4">
          <h2 className="text-xl font-bold">Add your property</h2>

          <label className="flex flex-col gap-1 text-sm font-medium">
            Property name
            <input
              className={input}
              placeholder="e.g. Pine View Homestay"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium">
            Type
            <select className={input} value={type} onChange={(e) => setType(e.target.value)}>
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium">
            Town
            <select className={input} value={town} onChange={(e) => setTown(e.target.value)}>
              {TOWNS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium">
            Address / landmark
            <input
              className={input}
              placeholder="e.g. Near Manu Temple, Old Manali"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium">
            Phone (for guests after booking)
            <input
              className={input}
              type="tel"
              placeholder="e.g. 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </label>

          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-1 text-sm font-medium">
              Usual price / night (₹)
              <input
                className={input}
                type="number"
                min={100}
                placeholder="2500"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Max guests
              <input
                className={input}
                type="number"
                min={1}
                value={guests}
                onChange={(e) => setGuests(e.target.value)}
                required
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="bg-indigo-600 text-white rounded-lg py-3 font-semibold disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save property"}
          </button>

          {message && <p className="text-sm text-red-600">{message}</p>}
        </form>
      )}
    </main>
  );
}