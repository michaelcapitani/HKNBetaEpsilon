import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const crestBase64 = fs
  .readFileSync(path.join(process.cwd(), "public/brand/ieee-hkn-crest.png"))
  .toString("base64");
const crestDataUri = `data:image/png;base64,${crestBase64}`;

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FFFFFF",
          padding: 18,
        }}
      >
        <img
          src={crestDataUri}
          alt="IEEE-HKN Crest"
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
          }}
        />
      </div>
    ),
    { ...size }
  );
}
