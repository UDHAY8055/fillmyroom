"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type Pin = {
  id: string;
  lat: number;
  lng: number;
  label: string; // price shown on the pin
  href: string;
  name: string;
  sub: string;
  photo?: string | null;
};

// Leaflet is loaded from a CDN in the browser (no npm package needed)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Leaflet = any;
let loading: Promise<Leaflet> | null = null;
function loadLeaflet(): Promise<Leaflet> {
  const w = window as unknown as { L?: Leaflet };
  if (w.L) return Promise.resolve(w.L);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(css);
      const s = document.createElement("script");
      s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      s.async = true;
      s.onload = () => resolve(w.L);
      s.onerror = () => {
        loading = null;
        reject(new Error("map failed to load"));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

// Airbnb-style map: price pins, hover highlight, tap a pin for a mini card
export default function ResultsMap({ pins, active }: { pins: Pin[]; active: string | null }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet>(null);
  const layer = useRef<Leaflet>(null);
  const markers = useRef(new Map<string, Leaflet>());
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<Pin | null>(null);

  // Create the map once
  useEffect(() => {
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !box.current || map.current) return;
        const m = L.map(box.current, { zoomControl: false, scrollWheelZoom: true }).setView([30.9, 76.9], 12);
        L.control.zoom({ position: "topright" }).addTo(m);
        L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
          subdomains: "abcd",
          maxZoom: 19,
        }).addTo(m);
        layer.current = L.layerGroup().addTo(m);
        m.on("click", () => setSelected(null));
        map.current = m;
        // Keep the map sized right when it is shown/hidden (phone "Show map")
        ro = new ResizeObserver(() => m.invalidateSize());
        ro.observe(box.current);
        setReady(true);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      ro?.disconnect();
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // Draw the pins whenever the results change
  useEffect(() => {
    const L = (window as unknown as { L?: Leaflet }).L;
    if (!ready || !L || !map.current) return;
    layer.current.clearLayers();
    markers.current.clear();
    for (const p of pins) {
      const icon = L.divIcon({
        className: "fmr-pin-wrap",
        html: `<div class="fmr-pin">${p.label.replace(/[<>&]/g, "")}</div>`,
        iconSize: [0, 0],
      });
      const mk = L.marker([p.lat, p.lng], { icon, riseOnHover: true }).addTo(layer.current);
      mk.on("click", (e: Leaflet) => {
        L.DomEvent.stopPropagation(e);
        setSelected(p);
      });
      markers.current.set(p.id, mk);
    }
    if (pins.length) {
      map.current.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng])), { padding: [70, 70], maxZoom: 14 });
    }
    setSelected((s) => (s && pins.some((p) => p.id === s.id) ? s : null));
  }, [pins, ready]);

  // Highlight the pin for the card being hovered (or the one tapped)
  useEffect(() => {
    markers.current.forEach((mk, id) => {
      const on = id === active || id === selected?.id;
      mk.getElement()?.querySelector(".fmr-pin")?.classList.toggle("is-active", on);
      mk.setZIndexOffset(on ? 1000 : 0);
    });
  }, [active, selected, pins, ready]);

  return (
    <div className="relative h-full w-full isolate">
      <div ref={box} className="absolute inset-0 rounded-2xl overflow-hidden bg-[#EEF0F2]" />
      {!ready && !failed && <div className="absolute inset-0 grid place-items-center text-sm text-muted">Loading map…</div>}
      {failed && <div className="absolute inset-0 grid place-items-center text-sm text-muted">Map couldn&apos;t load. Check your connection.</div>}
      {selected && (
        <Link
          href={selected.href}
          className="absolute z-[1000] left-3 right-3 bottom-3 sm:left-auto sm:w-80 flex gap-3 rounded-2xl bg-white p-2 pr-4 shadow-xl"
        >
          {selected.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={selected.photo} alt="" className="h-20 w-24 shrink-0 rounded-xl object-cover" />
          ) : (
            <span className="h-20 w-24 shrink-0 rounded-xl bg-gray-100" />
          )}
          <span className="min-w-0 py-1">
            <span className="block font-semibold truncate">{selected.name}</span>
            <span className="block text-sm text-muted truncate">{selected.sub}</span>
            <span className="mt-1 block font-semibold">{selected.label}</span>
          </span>
          <button
            type="button"
            aria-label="Close"
            onClick={(e) => {
              e.preventDefault();
              setSelected(null);
            }}
            className="absolute top-2 right-2 h-6 w-6 rounded-full bg-white text-sm leading-none shadow"
          >
            ✕
          </button>
        </Link>
      )}
    </div>
  );
}
