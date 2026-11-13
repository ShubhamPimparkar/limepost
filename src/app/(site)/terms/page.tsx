import type { Metadata } from "next";
import Link from "next/link";
import { ContactEmail, InfoPage } from "@/components/info-page";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of use",
  description: `The rules for using ${siteConfig.name}, including accounts and comments.`,
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  const name = siteConfig.name;
  return (
    <InfoPage title="Terms of use" updated="13 November 2026">
      <p>
        By using {name} you agree to these terms. If you don&apos;t agree, please don&apos;t use the
        site.
      </p>

      <h2>Our content</h2>
      <p>
        Stories, images and design on {name} belong to us or our licensors. You may share links and
        short quotes with credit and a link back. Please don&apos;t republish whole stories without
        permission.
      </p>
      <p>
        We work to be accurate, but stories are for general information and aren&apos;t professional
        (financial, legal, medical or other) advice.
      </p>

      <h2>Accounts</h2>
      <p>
        You&apos;re responsible for activity on your account. Keep your email secure. You can delete
        your account at any time from <Link href="/account">your account page</Link>.
      </p>

      <h2>Comments</h2>
      <p>
        You keep ownership of your comments and give us permission to show them on {name}. Please:
      </p>
      <ul>
        <li>Be respectful. No harassment, hate speech, threats or personal attacks.</li>
        <li>No spam, advertising or repeated links.</li>
        <li>Don&apos;t post anything illegal, or other people&apos;s personal information.</li>
        <li>Stay on topic.</li>
      </ul>
      <p>
        We may hold, hide or remove comments and suspend accounts that break these rules. Readers
        can report comments for review.
      </p>

      <h2>Links and ads</h2>
      <p>
        We link to other websites and show ads from third parties. We&apos;re not responsible for
        their content or practices.
      </p>

      <h2>Liability</h2>
      <p>
        {name} is provided &quot;as is&quot;. To the extent the law allows, we aren&apos;t liable
        for losses arising from using the site.
      </p>

      <h2>Changes and law</h2>
      <p>
        We may update these terms; the date above shows the latest version. These terms are governed
        by the laws of India.
      </p>

      <h2>Contact</h2>
      <p>
        <ContactEmail subject="Terms" />
      </p>
    </InfoPage>
  );
}
