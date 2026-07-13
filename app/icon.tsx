import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f4efe5",
        }}
      >
        <div
          style={{
            position: "relative",
            width: 296,
            height: 296,
            borderRadius: 148,
            background: "#191b18",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              position: "absolute",
              width: 178,
              height: 12,
              borderRadius: 6,
              background: "#ff5a36",
              transform: "rotate(-28deg)",
            }}
          />
          <div
            style={{
              position: "absolute",
              width: 28,
              height: 28,
              borderRadius: 14,
              background: "#f4efe5",
              transform: "translate(67px, -37px)",
            }}
          />
        </div>
      </div>
    ),
    size,
  );
}
