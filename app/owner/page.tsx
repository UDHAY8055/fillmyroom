"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import TonightOffer from "./TonightOffer";
import PlaceSearch from "@/components/PlaceSearch";
import PhotoManager from "./PhotoManager";
import EditProperty from "./EditProperty";
import FutureRequests from "./FutureRequests";
import BlockDates from "./BlockDates";
import Link from "next/link";
import PlaceSwitcher, { type PlaceSummary } from "./PlaceSwitcher";
import RequestsInbox from "./RequestsInbox";
import LocationPicker from "./LocationPicker";
import Earnings from "./Earnings";
import TelegramConnect from "./TelegramConnect";
import Autopilot from "./Autopilot";

const PICK_KEY = "fmr_owner_place";

const TYPES = [
  { value: "room", label: "Room", emoji: "🛏️", from: "#D9B39A", to: "#A65A35" },
  { value: "homestay", label: "Homestay", emoji: "🏡", from: "#C9B48F", to: "#7A6142" },
  { value: "farmhouse", label: "Farmhouse", emoji: "🌾", from: "#A9B88A", to: "#5E7044" },
  { value: "villa", label: "Villa", emoji: "🏰", from: "#B9A6C2", to: "#6B5A78" },
];

type Property = {
  id: string;
  name: string;
  property_type: string;
  town: string;
  address: string;
  normal_price: number;
  max_guests: number;
  approved: boolean;
  photos: string[];
  description?: string;
  amenities?: string[];
  lat?: number | null;
  lng?: number | null;
};

const inputClass =
  "w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-ink";

export default function OwnerPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [property, setProperty] = useState<Property | null | undefined>(undefined);
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [adding, setAdding] = useState(false); // showing the "list another place" form

  const [name, setName] = useState("");
  const [type, setType] = useState("room");
  const [town, setTown] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [price, setPrice] = useState("");
  const [guests, setGuests] = useState("2");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [calKey, setCalKey] = useState(0);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        router.replace("/owner/login");
        return;
      }
      setEmail(data.user.email ?? "");
      setUserId(data.user.id);
      const { data: rows } = await supabase
        .from("properties")
        .select("id, name, town, property_type, approved, photos")
        .eq("owner_id", data.user.id)
        .order("created_at", { ascending: true });
      const list = (rows as PlaceSummary[]) ?? [];
      setPlaces(list);
      if (list.length === 0) {
        setProperty(null);
        return;
      }
      let saved: string | null = null;
      try {
        saved = localStorage.getItem(PICK_KEY);
      } catch {}
      const pick = list.find((p) => p.id === saved) ?? list[0];
      await openPlace(pick.id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  // Load everything for one place and remember the choice
  async function openPlace(id: string) {
    setAdding(false);
    setProperty(undefined);
    setCalKey((k) => k + 1);
    try {
      localStorage.setItem(PICK_KEY, id);
    } catch {}
    const { data } = await supabase.from("properties").select("*").eq("id", id).single();
    setProperty((data as Property) ?? null);
    window.scrollTo({ top: 0 });
  }

  // Keep the switcher list in step after edits (name, town, photos)
  function updateProperty(p: Property) {
    setProperty(p);
    setPlaces((list) =>
      list.map((x) =>
        x.id === p.id ? { ...x, name: p.name, town: p.town, property_type: p.property_type, photos: p.photos } : x
      )
    );
  }

  async function addProperty(e: React.FormEvent) {
    e.preventDefault();
    if (!town) {
      setError("Please pick your town from the suggestions.");
      return;
    }
    setSaving(true);
    setError("");
    const { data, error } = await supabase
      .from("properties")
      .insert({
        owner_id: userId,
        name,
        property_type: type,
        town,
        address,
        normal_price: Number(price),
        max_guests: Number(guests),
      })
      .select()
      .single();
    if (error) {
      setSaving(false);
      setError(error.message);
      return;
    }
    // Phone goes into the private table (only the owner can read it)
    const { error: phoneError } = await supabase
      .from("property_contacts")
      .insert({ property_id: data.id, phone });
    setSaving(false);
    if (phoneError) setError(phoneError.message);
    else {
      const p = data as Property;
      setPlaces((list) => [
        ...list,
        { id: p.id, name: p.name, town: p.town, property_type: p.property_type, approved: p.approved, photos: p.photos },
      ]);
      setName("");
      setAddress("");
      setPrice("");
      setAdding(false);
      setProperty(p);
      try {
        localStorage.setItem(PICK_KEY, p.id);
      } catch {}
    }
  }

  async function logOut() {
    await supabase.auth.signOut();
    router.push("/");
  }

  // Checking the login: show a loader, not the dashboard
  if (!userId) {
    return (
      <main className="max-w-3xl mx-auto px-5 py-16 w-full">
        <div className="h-8 w-48 rounded-lg bg-gray-100 animate-pulse" />
        <div className="mt-6 h-40 rounded-3xl bg-gray-100 animate-pulse" />
      </main>
    );
  }

  return (
    <main className="max-w-3xl mx-auto px-5 py-8 w-full">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Host dashboard</h1>
          <p className="mt-1 text-sm text-muted">{email}</p>
        </div>
        <button
          onClick={logOut}
          className="text-sm font-semibold rounded-full border border-gray-300 px-4 py-2 hover:bg-gray-50"
        >
          Log out
        </button>
      </div>

      {places.length > 0 && userId && <RequestsInbox key={calKey} ownerId={userId} onOpen={openPlace} />}
      {places.length > 0 && userId && (
        <div className="mt-6">
          <TelegramConnect />
        </div>
      )}

      {places.length > 0 && (
        <PlaceSwitcher
          places={places}
          selectedId={adding ? null : property?.id ?? null}
          onSelect={openPlace}
          onAddNew={() => {
            setError("");
            setAdding(true);
          }}
        />
      )}

      {/* Loading */}
      {property === undefined && !adding && (
        <div className="mt-8 h-40 rounded-3xl bg-gray-100 animate-pulse" />
      )}

      {/* Add property form */}
      {(property === null || adding) && (
        <form onSubmit={addProperty} className="mt-8 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold">{adding ? "List another place" : "Tell us about your place"}</h2>
              <p className="text-sm text-muted">
                {adding ? "It goes live after a quick check, like your first one." : "You only do this once."}
              </p>
            </div>
            {adding && (
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="shrink-0 text-sm font-semibold underline rounded-lg px-2 py-1 hover:bg-gray-100"
              >
                Cancel
              </button>
            )}
          </div>

          <div>
            <p className="text-sm font-semibold mb-2">What kind of place is it?</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {TYPES.map((t) => (
                <button
                  type="button"
                  key={t.value}
                  onClick={() => setType(t.value)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    type === t.value ? "border-ink border-2 bg-gray-50" : "border-gray-300 hover:border-ink"
                  }`}
                >
                  <div className="text-2xl">{t.emoji}</div>
                  <div className="mt-2 text-sm font-semibold">{t.label}</div>
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="text-sm font-semibold">Property name</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Pine View Homestay" className={`mt-1 ${inputClass}`} />
          </label>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="block">
              <span className="text-sm font-semibold">Town</span>
              <div className="mt-1">
                <PlaceSearch
                  placeholder="Start typing, e.g. Kasol"
                  onSelect={(p) => setTown(p.name)}
                  onType={() => setTown("")}
                  inputClassName={inputClass}
                />
            </div>
            </div>
            <label className="block">
              <span className="text-sm font-semibold">Phone</span>
              <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile" className={`mt-1 ${inputClass}`} />
            </label>
          </div>

          <label className="block">
            <span className="text-sm font-semibold">Address / landmark</span>
            <input required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="e.g. Near Hadimba Temple" className={`mt-1 ${inputClass}`} />
          </label>

          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="text-sm font-semibold">Usual price / night (₹)</span>
              <input required type="number" min="100" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="2000" className={`mt-1 ${inputClass}`} />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Max guests</span>
              <input required type="number" min="1" value={guests} onChange={(e) => setGuests(e.target.value)} className={`mt-1 ${inputClass}`} />
            </label>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button
            disabled={saving}
            className="w-full bg-clay hover:bg-clay-dark disabled:opacity-60 text-white font-semibold rounded-xl py-3.5 transition"
          >
            {saving ? "Saving…" : "Save property"}
          </button>
        </form>
      )}

      {/* Property card */}
      {property && !adding && (() => {
        const t = TYPES.find((x) => x.value === property.property_type) ?? TYPES[0];
        return (
          <div className="mt-8 space-y-6">
            <div className="rounded-3xl border border-line shadow-[0_6px_20px_rgba(0,0,0,0.06)] p-5 flex gap-5 items-start sm:items-center">
                {property.photos?.[0] ? (
                <img
                  src={property.photos[0]}
                  alt=""
                  className="w-24 h-24 shrink-0 rounded-2xl object-cover"
                />
              ) : (
                <div
                  className="w-24 h-24 shrink-0 rounded-2xl grid place-items-center text-4xl"
                  style={{ backgroundImage: `linear-gradient(135deg, ${t.from}, ${t.to})` }}
                >
                  {t.emoji}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-clay">{t.label}</p>
                <h2 className="text-xl font-semibold truncate">{property.name}</h2>
                <p className="text-sm text-muted truncate">
                  {property.town} · {property.address}
                </p>
                <p className="text-sm text-muted">
                  Usually ₹{property.normal_price.toLocaleString("en-IN")} / night · up to {property.max_guests} guests
                </p>
                <div className="mt-2 -ml-2 flex flex-wrap items-center gap-1">
                  <EditProperty
                    property={property}
                    onSaved={(changes) => updateProperty({ ...property, ...changes })}
                  />
                  {property.approved && (
                    <Link
                      href={`/stay/${property.id}`}
                      className="text-sm font-semibold underline rounded-lg px-2 py-1 hover:bg-gray-100"
                    >
                      View public page
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {!property.description && (
              <div className="rounded-2xl border border-dashed border-gray-300 p-4 text-sm text-muted">
                Tip: tap <span className="font-semibold text-ink">Edit details</span> to add a short description and
                what you offer (Wi-Fi, hot water, parking…). Guests trust places with details.
              </div>
            )}

            {property.approved ? (
              <TonightOffer
                propertyId={property.id}
                normalPrice={property.normal_price}
                wholePlace={property.property_type === "farmhouse" || property.property_type === "villa"}
              />
            ) : (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5">
                <h3 className="font-semibold">Waiting for approval ⏳</h3>
                <p className="mt-1 text-sm text-muted">
                  We&apos;ll check your property and approve it soon. Meanwhile, add photos below, places with photos get
                  booked much faster.
                </p>
              </div>
            )}

            {property.approved && (
              <Autopilot
                key={`auto-${property.id}`}
                propertyId={property.id}
                normalPrice={property.normal_price}
                wholePlace={property.property_type === "farmhouse" || property.property_type === "villa"}
              />
            )}

            {property.approved && (
              <>
                <FutureRequests propertyId={property.id} onChange={() => setCalKey((k) => k + 1)} />
                <BlockDates propertyId={property.id} refreshKey={calKey} />
              </>
            )}

            <Earnings key={`earn-${property.id}-${calKey}`} propertyId={property.id} />

            <LocationPicker
              propertyId={property.id}
              town={property.town}
              lat={property.lat}
              lng={property.lng}
              onSaved={(lat, lng) => updateProperty({ ...property, lat, lng })}
            />

            <PhotoManager
              propertyId={property.id}
              ownerId={userId}
              photos={property.photos ?? []}
              onChange={(photos) => updateProperty({ ...property, photos })}
            />
          </div>
        );
      })()}
    </main>
  );
}