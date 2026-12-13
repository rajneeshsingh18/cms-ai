import type { Metadata } from 'next';
import Link from 'next/link';
import LegalDocument, { type LegalSection } from '@/components/LegalDocument';
import { buildOpenGraph } from '@/lib/seo';
import { siteConfig } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: `What personal information ${siteConfig.name} collects, why, and your choices.`,
  alternates: { canonical: '/privacy' },
  openGraph: buildOpenGraph({ url: '/privacy' }),
};

/*
 * Describes what the code actually does (checked against it):
 * - public pages set no cookies; Clerk runs only on admin routes (middleware.ts);
 * - the contact form stores name, email, topic and message (ContactMessage);
 * - reader reviews store a display name, rating, optional title, text and date
 *   (PhoneReview, ADR-020): no email and no IP; only approved ones are public;
 * - client IPs are held in memory only, for rate limiting (lib/rate-limit.ts);
 * - article images load straight from Cloudinary;
 * - Vercel Speed Insights, when deployed on Vercel, is cookieless.
 * Update this page whenever any of that changes. Not legal advice.
 */
const sections: LegalSection[] = [
  {
    id: 'summary',
    title: 'Summary',
    body: (
      <ul>
        <li>
          We collect the details you type into the contact form or a phone review, and the technical data any website
          needs to work.
        </li>
        <li>Public pages set no cookies. We do not use advertising trackers.</li>
        <li>We do not sell or rent your personal information.</li>
      </ul>
    ),
  },
  {
    id: 'what-we-collect',
    title: 'What we collect',
    body: (
      <>
        <p>
          <strong>Messages you send.</strong> When you use the <Link href="/contact">contact form</Link>, we store your
          name, email address, the topic you choose and your message.
        </p>
        <p>
          <strong>Reviews you post.</strong> When you review a phone, we store the display name you choose, your star
          rating, the optional title, your review and the date. We do not ask for your email address. A moderator reads
          every review first. Approved reviews are public on the phone&apos;s page, under the name you chose, and count
          towards its reader rating.
        </p>
        <p>
          <strong>Technical data.</strong> Like every website, our servers receive your IP address, browser type and the
          page you asked for. Our hosting provider processes this to deliver pages and protect the site from abuse. We
          keep IP addresses in memory for a short time to stop the contact and review forms being flooded; we do not
          store them with your message or review.
        </p>
        <p>
          <strong>Performance measurements.</strong> We may measure how quickly pages load for visitors. These
          measurements are anonymous and do not use cookies.
        </p>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies',
    body: (
      <p>
        Reading the site does not set any cookies. The admin area is only for the site&apos;s administrators; when they
        sign in, our sign-in provider sets cookies that keep them signed in. Retailers and other websites you visit
        through our links may set their own cookies under their own policies.
      </p>
    ),
  },
  {
    id: 'how-we-use-it',
    title: 'How we use it',
    body: (
      <ul>
        <li>to read and reply to your message;</li>
        <li>to publish your review once a moderator approves it;</li>
        <li>to keep the site secure and working, for example by blocking spam;</li>
        <li>to understand, in aggregate, which content is useful.</li>
      </ul>
    ),
  },
  {
    id: 'service-providers',
    title: 'Service providers',
    body: (
      <>
        <p>We use a small number of providers to run the site. They process data on our behalf:</p>
        <ul>
          <li>our hosting provider, which serves the pages;</li>
          <li>Neon, which hosts the database where contact messages and reviews are stored;</li>
          <li>Cloudinary, which delivers article images straight to your browser and so receives your IP address;</li>
          <li>Clerk, which handles sign-in for administrators only.</li>
        </ul>
        <p>We do not share your information with advertisers.</p>
      </>
    ),
  },
  {
    id: 'retention',
    title: 'How long we keep it',
    body: (
      <p>
        We keep contact messages only as long as we need them to respond and follow up, then delete them. You can ask us
        to delete your message sooner. Reviews, including ones we decline to publish, stay in our database until an
        administrator deletes them; ask us and we will remove yours. Server logs are kept by our hosting provider for a
        limited period under its own retention policy.
      </p>
    ),
  },
  {
    id: 'your-rights',
    title: 'Your choices and rights',
    body: (
      <p>
        You can ask to see, correct or delete the personal information we hold about you by sending a message through
        the <Link href="/contact">contact page</Link>. Depending on where you live, data-protection law may give you
        further rights, such as objecting to how we use your data or complaining to a regulator.
      </p>
    ),
  },
  {
    id: 'security',
    title: 'Security',
    body: (
      <p>
        The site is served over HTTPS, and only signed-in administrators can read contact messages and reviews waiting
        for moderation. No method of storing or sending data is completely secure, but we take reasonable steps to
        protect it.
      </p>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    body: <p>This site is not aimed at children, and we do not knowingly collect their personal information.</p>,
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: <p>If we change this policy, we will update the date at the top of this page.</p>,
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        Questions about your privacy? Send us a message through the <Link href="/contact">contact page</Link>.
      </p>
    ),
  },
];

export default function PrivacyPage(): React.JSX.Element {
  return (
    <LegalDocument
      title="Privacy policy"
      intro="What we collect when you read the site, contact us or review a phone, why we collect it, and your choices."
      sections={sections}
    />
  );
}
