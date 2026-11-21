import type { Metadata } from "next";
import Link from "next/link";
import { ContactEmail, InfoPage } from "@/components/info-page";
import { categories } from "@/lib/categories";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: `What ${siteConfig.name} is, what we cover and how our stories are made.`,
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <InfoPage title={`About ${siteConfig.name}`} intro={siteConfig.description}>
      <h2>What we cover</h2>
      <p>
        {categories.map((c, i) => (
          <span key={c.slug}>
            <Link href={`/${c.slug}`}>{c.name}</Link>
            {i < categories.length - 2 ? ", " : i === categories.length - 2 ? " and " : "."}
          </span>
        ))}{" "}
        We aim to explain what happened, why it matters and what to watch next, in plain language.
      </p>

      <h2>How our stories are made</h2>
      <ul>
        <li>
          <strong>Original stories</strong> are written and edited by the {siteConfig.name} team and
          our contributors.
        </li>
        <li>
          <strong>Stories based on other outlets&apos; reporting</strong> are written in our own
          words and always credit and link to the original source.
        </li>
        <li>
          <strong>AI-assisted stories</strong> start from an AI draft that an editor checks,
          rewrites and approves before publishing. These stories carry a note saying so.
        </li>
      </ul>
      <p>Every story is reviewed by an editor before it goes live.</p>

      <h2 id="ai">AI illustrations</h2>
      <p>
        Some cover images are illustrations made with an AI image model, and their caption says
        &ldquo;AI-generated&rdquo;. They are symbolic artwork, never pictures of real people or
        events, and are not meant to be read as news photographs.
      </p>

      <h2>Corrections</h2>
      <p>
        If we get something wrong, we fix it and update the story&apos;s date. To report an error,
        email <ContactEmail subject="Correction" /> with the story link.
      </p>

      <h2>Get in touch</h2>
      <p>
        See <Link href="/contact">Contact</Link>, or <Link href="/write-for-us">write for us</Link>.
      </p>
    </InfoPage>
  );
}
