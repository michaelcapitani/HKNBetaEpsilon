import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#002855",
          borderBottom: "14px solid #FFC72C",
          color: "#FFFFFF",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div
          style={{
            fontSize: 60,
            fontWeight: 800,
            color: "#FFC72C",
            letterSpacing: "0.06em",
          }}
        >
          HKN
        </div>
        <div
          style={{
            fontSize: 20,
            fontWeight: 600,
            letterSpacing: "0.18em",
            color: "#E2E8F0",
            marginTop: 4,
          }}
        >
          BETA EPSILON
        </div>
      </div>
    ),
    { ...size }
  );
}
