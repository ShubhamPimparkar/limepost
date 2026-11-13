import type { Metadata } from "next";
import Link from "next/link";
import { ContactEmail, InfoPage } from "@/components/info-page";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: `How to reach ${siteConfig.name}: tips, corrections, advertising and partnerships.`,
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <InfoPage
      title="Contact"
      intro="We read everything. Here's the fastest way to reach the right person."
    >
      <h2>General, tips and corrections</h2>
      <p>
        Email <ContactEmail />. For a correction, include the story link and what needs fixing.
      </p>
      <h2>Advertising</h2>
      <p>
        See <Link href="/advertise">Advertise with us</Link>.
      </p>
      <h2>Writing for us</h2>
      <p>
        See <Link href="/write-for-us">Write for us</Link>.
      </p>
      <h2>Your account and data</h2>
      <p>
        You can change your profile or delete your account from{" "}
        <Link href="/account">your account page</Link>, and change or stop newsletter emails from
        the link at the bottom of any newsletter. See our{" "}
        <Link href="/privacy">privacy policy</Link>.
      </p>
    </InfoPage>
  );
}
