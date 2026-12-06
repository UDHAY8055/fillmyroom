// Leaflet (open-source maps) loaded from a CDN in the browser, shared by every map on the site
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Leaflet = any;

let loading: Promise<Leaflet> | null = null;

export function loadLeaflet(): Promise<Leaflet> {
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

// Soft Airbnb-like map tiles (OpenStreetMap data, CARTO style)
export function addTiles(L: Leaflet, map: Leaflet) {
  L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: "abcd",
    maxZoom: 19,
  }).addTo(map);
}
