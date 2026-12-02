"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

const MAX_PHOTOS = 5;
const BUCKET = "property-photos";

// Make a phone photo small (max 1600px, JPEG) before uploading
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not read photo"))),
      "image/jpeg",
      0.8
    )
  );
}

export default function PhotoManager({
  propertyId,
  ownerId,
  photos,
  onChange,
}: {
  propertyId: string;
  ownerId: string;
  photos: string[];
  onChange: (photos: string[]) => void;
}) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function save(list: string[]) {
    const { error } = await supabase.from("properties").update({ photos: list }).eq("id", propertyId);
    if (error) throw error;
    onChange(list);
  }

  async function addPhotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError("");
    const chosen = Array.from(files).slice(0, MAX_PHOTOS - photos.length);
    const list = [...photos];
    try {
      for (let i = 0; i < chosen.length; i++) {
        setBusy(`Uploading ${i + 1} of ${chosen.length}…`);
        const blob = await shrink(chosen[i]);
        const path = `${ownerId}/${propertyId}/${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage
          .from(BUCKET)
          .upload(path, blob, { contentType: "image/jpeg" });
        if (error) throw error;
        list.push(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
      }
      await save(list);
    } catch (e) {
      setError(
        e instanceof Error && e.message.includes("read")
          ? "This photo type isn't supported. Please use a JPG or PNG."
          : "Upload failed. Please try again."
      );
      if (list.length > photos.length) await save(list).catch(() => {});
    }
    setBusy("");
  }

  async function removePhoto(url: string) {
    if (!window.confirm("Delete this photo?")) return;
    setBusy("Deleting…");
    setError("");
    const path = url.split(`/${BUCKET}/`)[1];
    await supabase.storage.from(BUCKET).remove([path]);
    try {
      await save(photos.filter((p) => p !== url));
    } catch {
      setError("Could not delete. Please try again.");
    }
    setBusy("");
  }

  async function makeCover(url: string) {
    setError("");
    try {
      await save([url, ...photos.filter((p) => p !== url)]);
    } catch {
      setError("Could not change cover. Please try again.");
    }
  }

  return (
    <div className="rounded-3xl border border-line shadow-[0_6px_20px_rgba(0,0,0,0.06)] p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Photos</h2>
          <p className="text-sm text-muted">
            {photos.length === 0
              ? "Places with photos get booked much faster."
              : `${photos.length} of ${MAX_PHOTOS} · the first photo is your cover`}
          </p>
        </div>
        {busy && <span className="text-sm font-semibold text-clay">{busy}</span>}
      </div>

      <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-3">
        {photos.map((url, i) => (
          <div key={url} className="relative aspect-square rounded-2xl overflow-hidden bg-gray-100 group">
            <img src={url} alt="" className="w-full h-full object-cover" />
            {i === 0 && (
              <span className="absolute top-2 left-2 bg-white text-ink text-xs font-semibold rounded-full px-2.5 py-1 shadow">
                Cover
              </span>
            )}
            <div className="absolute bottom-2 right-2 flex gap-1.5">
              {i !== 0 && (
                <button
                  type="button"
                  onClick={() => makeCover(url)}
                  disabled={!!busy}
                  className="bg-white/95 text-xs font-semibold rounded-full px-2.5 py-1 shadow hover:bg-white"
                >
                  Make cover
                </button>
              )}
              <button
                type="button"
                onClick={() => removePhoto(url)}
                disabled={!!busy}
                aria-label="Delete photo"
                className="bg-white/95 text-xs rounded-full w-7 h-7 shadow hover:bg-white"
              >
                🗑
              </button>
            </div>
          </div>
        ))}

        {photos.length < MAX_PHOTOS && (
          <label
            className={`aspect-square rounded-2xl border-2 border-dashed border-gray-300 grid place-items-center text-center cursor-pointer hover:border-clay hover:bg-clay-light/40 transition ${
              busy ? "pointer-events-none opacity-50" : ""
            }`}
          >
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                addPhotos(e.target.files);
                e.target.value = "";
              }}
            />
            <span>
              <span className="block text-3xl text-muted">+</span>
              <span className="block text-sm font-semibold">Add photos</span>
            </span>
          </label>
        )}
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </div>
  );
}