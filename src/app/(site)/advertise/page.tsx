import type { Metadata } from "next";
import { ContactEmail, InfoPage } from "@/components/info-page";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Advertise",
  description: `Reach ${siteConfig.name} readers across news, tech, sports, entertainment and more.`,
  alternates: { canonical: "/advertise" },
};

export default function AdvertisePage() {
  return (
    <InfoPage
      title="Advertise with us"
      intro={`Reach curious readers across news, tech, sports, entertainment, business and more on ${siteConfig.name}.`}
    >
      <h2>Formats</h2>
      <ul>
        <li>
          <strong>Display</strong>: banner and in-article placements across the site.
        </li>
        <li>
          <strong>Newsletter sponsorship</strong>: one sponsor slot in our daily or weekly digest.
        </li>
        <li>
          <strong>Topic sponsorship</strong>: sponsor a section such as Tech or Gaming.
        </li>
      </ul>
      <h2>Our rules</h2>
      <p>
        Ads are always labelled and kept separate from our journalism. Sponsors don&apos;t see or
        approve stories before they publish. Sponsored content, if any, is clearly marked as
        sponsored.
      </p>
      <h2>Get in touch</h2>
      <p>
        Email <ContactEmail subject="Advertising" /> with your brand, goals and dates, and
        we&apos;ll send audience numbers and rates.
      </p>
    </InfoPage>
  );
}
