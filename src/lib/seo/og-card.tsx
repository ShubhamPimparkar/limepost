import { LogoMark } from "@/components/logo-mark";
import { siteConfig } from "@/lib/site";

export const ogSize = { width: 1200, height: 630 };

/**
 * Shared 1200×630 share-card layout for next/og (Satori: flexbox only, inline styles,
 * no CSS variables — colours are hex).
 */
export function OgCard({
  eyebrow,
  title,
  color,
  footer,
}: {
  eyebrow: string;
  title: string;
  color: string;
  footer?: string;
}) {
  const titleSize = title.length > 90 ? 52 : title.length > 60 ? 62 : 74;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#0b0c10",
        color: "#f4f5f7",
        paddingTop: 64,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "0 72px" }}>
        <LogoMark variant="color" size={48} />
        <div style={{ fontSize: 38, fontWeight: 700, letterSpacing: -1 }}>
          {siteConfig.name.toLowerCase()}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 28, padding: "0 72px 56px" }}>
        <div
          style={{
            display: "flex",
            alignSelf: "flex-start",
            background: color,
            color: "#0b0c10",
            fontSize: 26,
            fontWeight: 700,
            padding: "8px 20px",
            borderRadius: 999,
          }}
        >
          {eyebrow}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: titleSize,
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: -2,
          }}
        >
          {title}
        </div>
        {footer ? (
          <div style={{ display: "flex", fontSize: 26, color: "#a6acba" }}>{footer}</div>
        ) : null}
      </div>

      <div style={{ display: "flex", height: 14, background: color }} />
    </div>
  );
}
