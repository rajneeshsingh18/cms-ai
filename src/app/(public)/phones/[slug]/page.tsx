import type { Metadata } from 'next';
import { draftMode } from 'next/headers';
import { notFound, permanentRedirect } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import JsonLd from '@/components/JsonLd';
import PhoneMotion from '@/components/phones/motion/PhoneMotion';
import DesignSection from '@/components/phones/page/DesignSection';
import DraftBanner from '@/components/phones/page/DraftBanner';
import KeySpecs from '@/components/phones/page/KeySpecs';
import PhoneHero from '@/components/phones/page/PhoneHero';
import PricesSection from '@/components/phones/page/PricesSection';
import QuickAnswers from '@/components/phones/page/QuickAnswers';
import RelatedPhones from '@/components/phones/page/RelatedPhones';
import ReviewSection from '@/components/phones/page/ReviewSection';
import SectionNav from '@/components/phones/page/SectionNav';
import SpecsSection from '@/components/phones/page/SpecsSection';
import { hasReview, sectionNavItems } from '@/components/phones/page/helpers';
import ReaderReviews from '@/components/phones/reviews/ReaderReviews';
import PhoneStory from '@/components/phones/story/PhoneStory';
import {
  getPhoneBySlug,
  getPhonePreview,
  getPhoneRedirect,
  getPublishedPhoneEntries,
  getRelatedPhones,
} from '@/lib/phones/data';
import { buildSpecTable, quickAnswers } from '@/lib/phones/format';
import { phoneBreadcrumbs, phoneJsonLd, phoneMetadata, phonePath } from '@/lib/phones/seo';
import type { PhoneDetail } from '@/lib/phones/types';

/*
 * Static, regenerated hourly and on demand (revalidatePhoneContent). No
 * searchParams, cookies() or headers(): draftMode() is the only request API
 * used, and it does not opt the page out of static rendering.
 */
export const revalidate = 3600;
export const dynamicParams = true;

interface PhonePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const entries = await getPublishedPhoneEntries();
  return entries.map(({ slug }) => ({ slug }));
}

/**
 * The phone for this URL: the published one, or any saved one in the
 * admin's draft preview. A renamed phone's old slug redirects (308) to the
 * new one; anything else is a real 404 (no Suspense above this, ADR-015).
 */
async function loadPhone(slug: string): Promise<{ phone: PhoneDetail; draft: boolean }> {
  const { isEnabled: draft } = await draftMode();
  const phone = draft ? await getPhonePreview(slug) : await getPhoneBySlug(slug);
  if (phone) return { phone, draft };
  const current = await getPhoneRedirect(slug);
  if (current && current !== slug) permanentRedirect(phonePath(current));
  notFound();
}

export async function generateMetadata({ params }: PhonePageProps): Promise<Metadata> {
  const { slug } = await params;
  const { phone, draft } = await loadPhone(slug);
  return phoneMetadata(phone, { draft });
}

export default async function PhonePage({ params }: PhonePageProps): Promise<React.JSX.Element> {
  const { slug } = await params;
  const { phone, draft } = await loadPhone(slug);
  const related = await getRelatedPhones(phone.id, phone.brandSlug, phone.priceFrom, 4);

  /*
   * Render time, read once so the hero, the quick answers and the related
   * cards agree on "Launched" versus "Launching" (a server component, so the
   * browser never re-reads it). It is the time of the last regeneration: with
   * revalidate = 3600, at most an hour old when a request arrives, and that
   * request still gets the older page while the new one renders.
   */
  const now = Date.now();
  const specGroups = buildSpecTable({
    specs: phone.specs,
    variants: phone.variants,
    colors: phone.colors,
    launchDate: phone.launchDate,
  });
  const answers = quickAnswers({
    name: phone.name,
    specs: phone.specs,
    variants: phone.variants,
    priceFrom: phone.priceFrom,
    launchDate: phone.launchDate,
    now,
  });
  const showReview = hasReview(phone);
  const navItems = sectionNavItems({ specs: specGroups.length > 0, review: showReview, questions: answers.length > 0 });

  return (
    <div data-phone-page>
      <JsonLd data={phoneJsonLd(phone)} />
      {draft ? <DraftBanner published={phone.published} /> : null}

      <div className="page-container py-4">
        <Breadcrumbs items={phoneBreadcrumbs(phone)} />
      </div>

      <PhoneHero phone={phone} now={now} />
      <SectionNav label={phone.model} items={navItems} />

      <div className="page-container">
        <KeySpecs phone={phone} />
      </div>

      {/* Full width: the story sets its own container. */}
      <PhoneStory phone={phone} />

      <div className="page-container">
        <DesignSection phone={phone} />
        <PricesSection phone={phone} />
        {specGroups.length > 0 ? <SpecsSection name={phone.name} groups={specGroups} /> : null}
        {showReview ? <ReviewSection phone={phone} /> : null}
        <ReaderReviews phoneId={phone.id} phoneName={phone.name} data={phone.readerReviews} />
        {answers.length > 0 ? <QuickAnswers name={phone.name} answers={answers} /> : null}
        {related.length > 0 ? <RelatedPhones phones={related} now={now} /> : null}
      </div>

      <PhoneMotion />
    </div>
  );
}
