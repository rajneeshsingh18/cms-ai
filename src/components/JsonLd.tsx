import { serializeJsonLd } from '@/lib/seo';

/** Renders schema.org structured data. Input is escaped by {@link serializeJsonLd}. */
export default function JsonLd({
  data,
}: {
  data: Record<string, unknown> | Record<string, unknown>[];
}): React.JSX.Element {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
