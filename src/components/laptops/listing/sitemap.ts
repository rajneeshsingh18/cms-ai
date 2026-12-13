import type { MetadataRoute } from 'next';
import { deviceSitemapEntries } from '@/components/phones/listing/sitemap';
import type { DeviceIndexEntry } from '@/lib/devices/data';

/** The laptop section's entries: /laptops, its archive pages, brand hubs and every indexable laptop (ADR-021). */
export function laptopSitemapEntries(entries: readonly DeviceIndexEntry[], perPage: number): MetadataRoute.Sitemap {
  return deviceSitemapEntries('LAPTOP', entries, perPage);
}
