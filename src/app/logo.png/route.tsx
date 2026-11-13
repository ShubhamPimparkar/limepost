import { ImageResponse } from "next/og";

export const dynamic = "force-static";

/** 512×512 PNG logo for structured data (Google needs a raster logo) and the web manifest. */
export function GET() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0b0c10",
      }}
    >
      <div style={{ width: 240, height: 240, borderRadius: 64, background: "#c8f135" }} />
    </div>,
    { width: 512, height: 512 },
  );
}
