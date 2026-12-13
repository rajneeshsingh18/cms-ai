import type { Metadata } from 'next';
import Link from 'next/link';
import LegalDocument, { type LegalSection } from '@/components/LegalDocument';
import { buildOpenGraph } from '@/lib/seo';
import { siteConfig } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Terms and conditions',
  description: `The terms for reading ${siteConfig.name} and contacting us.`,
  alternates: { canonical: '/terms' },
  openGraph: buildOpenGraph({ url: '/terms' }),
};

/*
 * A plain-language starting point written for this site's actual features
 * (reviews, affiliate links, AI-assisted drafting, the contact form). It is
 * not legal advice: have it reviewed, and add a governing-law clause for the
 * owner's jurisdiction, before relying on it.
 */
const sections: LegalSection[] = [
  {
    id: 'about',
    title: 'About these terms',
    body: (
      <p>
        These terms apply to everyone who reads {siteConfig.name} or contacts us through it. By using the site you agree
        to them. If you do not agree, please do not use the site. Our <Link href="/privacy">privacy policy</Link>{' '}
        explains how we handle personal information.
      </p>
    ),
  },
  {
    id: 'using-the-site',
    title: 'Using the site',
    body: (
      <>
        <p>You are welcome to read, link to and share the site. When you use it, please do not:</p>
        <ul>
          <li>try to access the admin area or other parts of the site you are not authorised to use;</li>
          <li>
            interfere with the site&apos;s security or overload it, for example with aggressive automated requests;
          </li>
          <li>use the contact form to send spam, malware or unlawful content.</li>
        </ul>
        <p>Automated access, such as search-engine crawling, should follow the rules in our robots.txt file.</p>
      </>
    ),
  },
  {
    id: 'content',
    title: 'Reviews and accuracy',
    body: (
      <>
        <p>
          Our reviews and articles reflect our opinion at the time of writing. Specifications, prices, availability and
          software updates change after a phone launches, and can differ between countries and retailers. Check the
          details with the manufacturer or retailer before you buy.
        </p>
        <p>
          Some articles are drafted with the help of AI writing tools. The content is for general information only and
          is not professional, financial or legal advice.
        </p>
      </>
    ),
  },
  {
    id: 'affiliate-links',
    title: 'Affiliate links',
    body: (
      <p>
        Some links to retailers may be affiliate links. If you buy something after following one, we may earn a
        commission at no extra cost to you. As an Amazon Associate we earn from qualifying purchases. The retailer, not
        us, sets the price and handles the sale, delivery, returns and warranty.
      </p>
    ),
  },
  {
    id: 'copyright',
    title: 'Copyright and trademarks',
    body: (
      <>
        <p>
          The articles, images we created and the design of this site belong to {siteConfig.name} unless stated
          otherwise. You may quote short excerpts with a credit and a link to the original article. Please ask before
          republishing a full article.
        </p>
        <p>
          Product names, logos and brands belong to their owners. Mentioning them does not mean we are affiliated with
          or endorsed by the manufacturer.
        </p>
      </>
    ),
  },
  {
    id: 'messages',
    title: 'Messages you send us',
    body: (
      <p>
        When you contact us, make sure what you send is accurate and that you have the right to share it. We may use
        suggestions, such as a phone you would like reviewed, without any obligation to you. We will not publish your
        message or your name without your permission.
      </p>
    ),
  },
  {
    id: 'other-websites',
    title: 'Links to other websites',
    body: (
      <p>
        We link to manufacturers, retailers and other sources. We do not control those websites and are not responsible
        for their content, products or privacy practices.
      </p>
    ),
  },
  {
    id: 'disclaimer',
    title: 'No warranty',
    body: (
      <p>
        The site is provided &ldquo;as is&rdquo;. To the extent the law allows, we make no promises that it will always
        be available, error-free or up to date.
      </p>
    ),
  },
  {
    id: 'liability',
    title: 'Limitation of liability',
    body: (
      <p>
        To the extent the law allows, we are not liable for any loss arising from your use of the site or from decisions
        you make based on its content, including purchases. Nothing in these terms limits any liability that cannot be
        limited by law.
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    body: (
      <p>
        We may update these terms. The date at the top of this page shows when they last changed. If you keep using the
        site after a change, the updated terms apply.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        Questions about these terms? Send us a message through the <Link href="/contact">contact page</Link>.
      </p>
    ),
  },
];

export default function TermsPage(): React.JSX.Element {
  return (
    <LegalDocument
      title="Terms and conditions"
      intro="The rules for reading this site and contacting us, in plain language."
      sections={sections}
    />
  );
}
