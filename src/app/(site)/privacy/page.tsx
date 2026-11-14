import type { Metadata } from "next";
import Link from "next/link";
import { ContactEmail, InfoPage } from "@/components/info-page";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: `How ${siteConfig.name} collects, uses and protects your information.`,
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  const name = siteConfig.name;
  return (
    <InfoPage title="Privacy policy" updated="14 November 2026">
      <p>
        This policy explains what {name} ({siteConfig.url}) collects when you read, sign in, comment
        or subscribe, why, and the choices you have.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Reading the site</strong>: no account needed. To count how often a story is read,
          your browser marks the story as read for the current tab session; we store only the total
          count per story, not who read it.
        </li>
        <li>
          <strong>Accounts</strong>: your email address, and the name, username and bio you choose.
          If you sign in with Google or GitHub, we receive your name, email and profile picture from
          them.
        </li>
        <li>
          <strong>Comments and saved stories</strong>: the comments you post (shown publicly with
          your display name), reports you make, and the stories you save (private to you).
        </li>
        <li>
          <strong>Newsletter</strong>: your email address, the topics and frequency you pick, and
          when we last emailed you.
        </li>
        <li>
          <strong>Visit statistics</strong>: we use Vercel Web Analytics to count page views, which
          pages are popular, referring sites, and country, browser and device type. It uses no
          cookies and doesn&apos;t identify you or follow you across sites. Vercel Speed Insights
          measures how fast pages load for visitors, with the same protections.
        </li>
        <li>
          <strong>Technical data</strong>: our hosting providers keep standard server logs (such as
          IP address and browser type) for security and troubleshooting.
        </li>
      </ul>

      <h2>Cookies and similar storage</h2>
      <ul>
        <li>
          <strong>Essential</strong>: a cookie that keeps you signed in, and your light/dark theme
          choice stored in your browser.
        </li>
        <li>
          <strong>Advertising</strong>: we show ads through Google AdSense. Third-party vendors,
          including Google, use cookies to serve ads based on your prior visits to this and other
          websites. Google&apos;s use of advertising cookies enables it and its partners to serve
          ads to you based on those visits. You can opt out of personalised advertising in{" "}
          <a href="https://adssettings.google.com" rel="noopener noreferrer" target="_blank">
            Google Ads Settings
          </a>
          , and learn more in{" "}
          <a
            href="https://policies.google.com/technologies/ads"
            rel="noopener noreferrer"
            target="_blank"
          >
            how Google uses information from sites that use its services
          </a>
          . Where the law requires it, we ask for your consent first.
        </li>
        <li>
          <strong>Embedded media</strong>: Some story photos load from Unsplash&apos;s servers,
          which see your browser&apos;s request like any website would. YouTube videos use
          privacy-enhanced mode and set no cookies until you press play. Embedded X or Instagram
          posts load content from those services.
        </li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To run your account, show your comments and keep your saved stories.</li>
        <li>To send the newsletter you asked for (only after you confirm your address).</li>
        <li>To moderate comments and keep the site safe from spam and abuse.</li>
        <li>To see which stories are read most, using totals only.</li>
        <li>To show ads that keep {name} free.</li>
      </ul>
      <p>We don&apos;t sell your personal information.</p>

      <h2>Who processes it for us</h2>
      <p>
        Supabase (database and sign-in), Vercel (hosting and visit statistics), Resend (sending
        email), Google (AdSense ads; Google sign-in if you use it) and GitHub (sign-in if you use
        it). They process data only to provide their service to us.
      </p>

      <h2>How long we keep it</h2>
      <p>
        Account data, comments and saved stories are kept until you delete your account. Newsletter
        addresses are kept while you&apos;re subscribed; after you unsubscribe we keep the address
        only to make sure we don&apos;t email you again.
      </p>

      <h2>Your choices and rights</h2>
      <ul>
        <li>
          Edit your profile or delete your account and everything tied to it from{" "}
          <Link href="/account">your account page</Link>.
        </li>
        <li>
          Unsubscribe or change newsletter topics from the link at the bottom of any newsletter.
        </li>
        <li>
          Ask for a copy of your data, a correction or deletion by emailing{" "}
          <ContactEmail subject="Privacy request" />. You may also have rights under laws such as
          India&apos;s Digital Personal Data Protection Act or the GDPR, including complaining to
          your data protection authority.
        </li>
      </ul>

      <h2>Children</h2>
      <p>
        {name} is not intended for children under 13, and we don&apos;t knowingly collect their
        data.
      </p>

      <h2>Changes</h2>
      <p>
        If we change this policy, we&apos;ll update the date above and, for big changes, tell
        subscribers.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about privacy: <ContactEmail subject="Privacy" />.
      </p>
    </InfoPage>
  );
}
