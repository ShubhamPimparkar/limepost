import { ImageResponse } from "next/og";
import { BRAND, LogoMark } from "@/components/logo-mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** iOS home-screen icon: the ink lemon on a lemon-yellow tile (iOS rounds the corners itself). */
export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: BRAND.lemon,
      }}
    >
      <LogoMark variant="tile" size={150} />
    </div>,
    size,
  );
}
