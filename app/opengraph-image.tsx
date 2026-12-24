import { ImageResponse } from "next/og";
import { Mark } from "./icon";

export const alt = "FillMyRoom · Tonight's empty rooms at up to half price";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The picture shown when the site is shared on WhatsApp, Instagram, X…
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(135deg, #FBF3EE 0%, #F3DCCD 100%)",
          color: "#222",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <Mark size={96} />
          <div style={{ fontSize: 56, fontWeight: 800, color: "#A65A35" }}>FillMyRoom</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, maxWidth: 980 }}>
            Room still empty tonight? Book it at up to half price.
          </div>
          <div style={{ marginTop: 28, fontSize: 34, color: "#5f5f5f" }}>
            Late arrivals welcome · 400+ places in North India · Secure online payment
          </div>
        </div>
        <div style={{ display: "flex", gap: 16 }}>
          {["Manali", "Rishikesh", "Shimla", "Jaipur", "Amritsar", "Leh"].map((t) => (
            <div
              key={t}
              style={{
                display: "flex",
                padding: "10px 22px",
                borderRadius: 999,
                background: "#fff",
                fontSize: 28,
                color: "#7A3E22",
                border: "2px solid #E6C3AE",
              }}
            >
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    size
  );
}
