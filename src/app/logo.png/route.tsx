import { ImageResponse } from "next/og";
import { BRAND, LogoMark } from "@/components/logo-mark";

export const dynamic = "force-static";

/** 512×512 PNG logo for structured data (Google needs a raster logo), the manifest and emails. */
export function GET() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: BRAND.lime,
      }}
    >
      <LogoMark variant="tile" size={380} style={{ marginTop: 10 }} />
    </div>,
    { width: 512, height: 512 },
  );
}
