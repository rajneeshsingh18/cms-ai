import type { Metadata } from 'next';
import { draftMode } from 'next/headers';
import { notFound, permanentRedirect } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import JsonLd from '@/components/JsonLd';
import DesignSection from '@/components/laptops/page/DesignSection';
import LaptopHero from '@/components/laptops/page/LaptopHero';
import LaptopKeySpecs from '@/components/laptops/page/LaptopKeySpecs';
import RelatedLaptops from '@/components/laptops/page/RelatedLaptops';
import LaptopStory from '@/components/laptops/story/LaptopStory';
import PhoneMotion from '@/components/phones/motion/PhoneMotion';
import DraftBanner from '@/components/phones/page/DraftBanner';
import PricesSection from '@/components/phones/page/PricesSection';
import QuickAnswers from '@/components/phones/page/QuickAnswers';
import ReviewSection from '@/components/phones/page/ReviewSection';
import SectionNav from '@/components/phones/page/SectionNav';
import SpecsSection from '@/components/phones/page/SpecsSection';
import { hasReview, sectionNavItems } from '@/components/phones/page/helpers';
import ReaderReviews from '@/components/phones/reviews/ReaderReviews';
import {
  getLaptopBySlug,
  getLaptopPreview,
  getLaptopRedirect,
  getPublishedLaptopEntries,
  getRelatedLaptops,
} from '@/lib/laptops/data';
import { buildLaptopSpecTable, laptopQuickAnswers, laptopSubScoreList, laptopVariantLabel } from '@/lib/laptops/format';
import { laptopBreadcrumbs, laptopJsonLd, laptopMetadata, laptopPath } from '@/lib/laptops/seo';
import type { LaptopDetail } from '@/lib/laptops/types';

/*
 * Static, regenerated hourly and on demand (revalidateLaptopContent). No
 * searchParams, cookies() or headers(): draftMode() is the only request API
 * used, and it does not opt the page out of static rendering (ADR-016, ADR-021).
 */
export const revalidate = 3600;
export const dynamicParams = true;

interface LaptopPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const entries = await getPublishedLaptopEntries();
  return entries.map(({ slug }) => ({ slug }));
}

/**
 * The laptop for this URL: the published one, or any saved one in the
 * admin's draft preview. A renamed laptop's old slug redirects (308) to the
 * new one; anything else is a real 404 (no Suspense above this, ADR-015).
 */
async function loadLaptop(slug: string): Promise<{ laptop: LaptopDetail; draft: boolean }> {
  const { isEnabled: draft } = await draftMode();
  const laptop = draft ? await getLaptopPreview(slug) : await getLaptopBySlug(slug);
  if (laptop) return { laptop, draft };
  const current = await getLaptopRedirect(slug);
  if (current && current !== slug) permanentRedirect(laptopPath(current));
  notFound();
}

export async function generateMetadata({ params }: LaptopPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { laptop, draft } = await loadLaptop(slug);
  return laptopMetadata(laptop, { draft });
}

export default async function LaptopPage({ params }: LaptopPageProps): Promise<React.JSX.Element> {
  const { slug } = await params;
  const { laptop, draft } = await loadLaptop(slug);
  const related = await getRelatedLaptops(laptop.id, laptop.brandSlug, laptop.priceFrom, 4);

  // Render time, read once so the hero, the quick answers and the related cards agree on "Launched" versus "Launching".
  const now = Date.now();
  const specGroups = buildLaptopSpecTable({
    specs: laptop.specs,
    variants: laptop.variants,
    colors: laptop.colors,
    launchDate: laptop.launchDate,
  });
  const answers = laptopQuickAnswers({
    name: laptop.name,
    brand: laptop.brand,
    specs: laptop.specs,
    variants: laptop.variants,
    priceFrom: laptop.priceFrom,
    launchDate: laptop.launchDate,
    now,
  });
  const subScores = laptopSubScoreList(laptop.subScores);
  const showReview = hasReview({ ...laptop, subScores: {} }) || subScores.length > 0;
  const navItems = sectionNavItems({ specs: specGroups.length > 0, review: showReview, questions: answers.length > 0 });

  return (
    <div data-phone-page data-laptop-page>
      <JsonLd data={laptopJsonLd(laptop)} />
      {draft ? (
        <DraftBanner published={laptop.published} noun="laptop" exitHref="/api/phones/preview?exit=1&kind=LAPTOP" />
      ) : null}

      <div className="page-container py-4">
        <Breadcrumbs items={laptopBreadcrumbs(laptop)} />
      </div>

      <LaptopHero laptop={laptop} now={now} />
      <SectionNav label={laptop.model} items={navItems} />

      <div className="page-container">
        <LaptopKeySpecs laptop={laptop} />
      </div>

      {/* Full width: the story sets its own container. */}
      <LaptopStory laptop={laptop} />

      <div className="page-container">
        <DesignSection laptop={laptop} />
        <PricesSection phone={laptop} variantLabel={laptopVariantLabel} variantHeading="Configuration" />
        {specGroups.length > 0 ? <SpecsSection name={laptop.name} groups={specGroups} /> : null}
        {showReview ? <ReviewSection phone={laptop} subScores={subScores} /> : null}
        <ReaderReviews phoneId={laptop.id} phoneName={laptop.name} data={laptop.readerReviews} />
        {answers.length > 0 ? <QuickAnswers name={laptop.name} answers={answers} /> : null}
        {related.length > 0 ? <RelatedLaptops laptops={related} now={now} /> : null}
      </div>

      <PhoneMotion />
    </div>
  );
}
