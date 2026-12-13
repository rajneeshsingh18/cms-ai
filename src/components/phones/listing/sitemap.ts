import type { MetadataRoute } from 'next';
import type { DeviceIndexEntry } from '@/lib/devices/data';
import { DEVICE_KIND_INFO, deviceBrandPath, devicePageHref, devicePath, type DeviceKind } from '@/lib/devices/kinds';
import { productImageUrls } from '@/lib/devices/seo';
import { escapeXml } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';

/** The newest of some ISO dates, or null when there are none. */
export function latestDate(isoDates: readonly string[]): Date | null {
  let newest = Number.NEGATIVE_INFINITY;
  for (const iso of isoDates) {
    const time = Date.parse(iso);
    if (time > newest) newest = time;
  }
  return Number.isFinite(newest) ? new Date(newest) : null;
}

/**
 * Sitemap entries for one device section (ADR-021): its index and archive
 * pages, one hub per brand, and every device that is not `noindex`, each with
 * its own lastModified and its photo. Nothing while no device of the kind is
 * published (the index is then an empty, noindex page).
 *
 * Next 15.5 writes image URLs into the XML verbatim, so they are escaped here.
 */
export function deviceSitemapEntries(
  kind: DeviceKind,
  entries: readonly DeviceIndexEntry[],
  perPage: number,
): MetadataRoute.Sitemap {
  const newest = latestDate(entries.map((entry) => entry.updatedAt));
  if (!newest) return [];

  const pages = Math.max(1, Math.ceil(entries.length / perPage));
  const brands = new Map<string, string[]>();
  for (const entry of entries) brands.set(entry.brandSlug, [...(brands.get(entry.brandSlug) ?? []), entry.updatedAt]);

  return [
    {
      url: absoluteUrl(DEVICE_KIND_INFO[kind].basePath),
      lastModified: newest,
      changeFrequency: 'daily',
      priority: 0.7,
    },
    ...Array.from({ length: pages - 1 }, (_, index) => ({
      url: absoluteUrl(devicePageHref(kind, index + 2)),
      lastModified: newest,
      changeFrequency: 'daily' as const,
      priority: 0.4,
    })),
    ...[...brands.entries()].map(([brandSlug, dates]) => ({
      url: absoluteUrl(deviceBrandPath(kind, brandSlug)),
      lastModified: latestDate(dates) ?? newest,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
    ...entries
      .filter((entry) => !entry.noindex)
      .map((entry) => {
        const image = productImageUrls(entry.imageUrl)[0];
        return {
          url: absoluteUrl(devicePath(kind, entry.slug)),
          lastModified: new Date(entry.updatedAt),
          changeFrequency: 'weekly' as const,
          priority: 0.8,
          ...(image ? { images: [escapeXml(absoluteUrl(image))] } : {}),
        };
      }),
  ];
}

/** The phone section's entries: /phones, its archive pages, brand hubs and every indexable phone. */
export function phoneSitemapEntries(entries: readonly DeviceIndexEntry[], perPage: number): MetadataRoute.Sitemap {
  return deviceSitemapEntries('PHONE', entries, perPage);
}
