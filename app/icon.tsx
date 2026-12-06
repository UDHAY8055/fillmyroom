import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

// App icon: a little house with a crescent moon, on clay
export default function Icon() {
  return new ImageResponse(<Mark size={512} />, size);
}

export function Mark({ size }: { size: number }) {
  const s = size / 512;
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#A65A35",
        borderRadius: 112 * s,
      }}
    >
      <svg width={340 * s} height={340 * s} viewBox="0 0 100 100" fill="none">
        <path d="M14 48 L50 18 L86 48" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M24 42 V84 H76 V42" stroke="#fff" strokeWidth="8" strokeLinejoin="round" />
        <path d="M44 84 V64 H56 V84" stroke="#fff" strokeWidth="7" strokeLinejoin="round" />
        <path d="M78 6 A13 13 0 1 0 92 24 A10 10 0 1 1 78 6 Z" fill="#FFE2B8" />
      </svg>
    </div>
  );
}
