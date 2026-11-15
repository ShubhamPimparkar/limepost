import { SiteShell } from "@/components/layout/site-shell";

// The headline ticker in the shell shows the newest posts, so even static pages (About, Privacy…)
// refresh every 5 minutes instead of keeping the headlines from build time.
export const revalidate = 300;

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
