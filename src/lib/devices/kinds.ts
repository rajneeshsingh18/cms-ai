/**
 * Device kinds (ADR-021): phones and laptops share one table, one review
 * table and one set of plumbing, and differ in their URLs, spec shape and
 * presentation. This registry is the one place that knows a kind's nouns
 * and paths. Safe for server and client code: no Prisma, no Node APIs. The
 * string values mirror the `DeviceKind` enum in prisma/schema.prisma.
 */

export const DEVICE_KINDS = ['PHONE', 'LAPTOP'] as const;
export type DeviceKind = (typeof DEVICE_KINDS)[number];

export interface DeviceKindInfo {
  kind: DeviceKind;
  /** "phone" */
  noun: string;
  /** "phones" */
  plural: string;
  /** "Phones": the navigation label and the breadcrumb root. */
  label: string;
  /** "/phones": the public section root. */
  basePath: string;
  /** "/dashboard/phones": the admin list. */
  adminPath: string;
  /** Cache tag for every public page of the kind; a device adds `<tag>:<slug>`. */
  cacheTag: string;
}

export const DEVICE_KIND_INFO: Record<DeviceKind, DeviceKindInfo> = {
  PHONE: {
    kind: 'PHONE',
    noun: 'phone',
    plural: 'phones',
    label: 'Phones',
    basePath: '/phones',
    adminPath: '/dashboard/phones',
    cacheTag: 'phones',
  },
  LAPTOP: {
    kind: 'LAPTOP',
    noun: 'laptop',
    plural: 'laptops',
    label: 'Laptops',
    basePath: '/laptops',
    adminPath: '/dashboard/laptops',
    cacheTag: 'laptops',
  },
};

export function isDeviceKind(value: unknown): value is DeviceKind {
  return typeof value === 'string' && (DEVICE_KINDS as readonly string[]).includes(value);
}

/** "/phones/samsung-galaxy-s23-ultra" */
export function devicePath(kind: DeviceKind, slug: string): string {
  return `${DEVICE_KIND_INFO[kind].basePath}/${slug}`;
}

/** "/laptops/brand/dell" */
export function deviceBrandPath(kind: DeviceKind, brandSlug: string): string {
  return `${DEVICE_KIND_INFO[kind].basePath}/brand/${brandSlug}`;
}

/** Page 1 lives at the section root only; /phones/page/1 redirects there. */
export function devicePageHref(kind: DeviceKind, page: number): string {
  const { basePath } = DEVICE_KIND_INFO[kind];
  return page <= 1 ? basePath : `${basePath}/page/${page}`;
}

/** "/dashboard/laptops/<id>", or the list without an id. */
export function adminDevicePath(kind: DeviceKind, id?: string): string {
  const { adminPath } = DEVICE_KIND_INFO[kind];
  return id ? `${adminPath}/${id}` : adminPath;
}

export interface DeviceCacheTags {
  /** Every public page of the kind: listings, hubs, the home strip, related lists, the sitemap. */
  all: string;
  /** One device's page and share card. */
  one: (slug: string) => string;
}

export function deviceCacheTags(kind: DeviceKind): DeviceCacheTags {
  const { cacheTag } = DEVICE_KIND_INFO[kind];
  // Phones keep their original tags (`phones`, `phone:<slug>`), so nothing already cached is orphaned.
  const one = cacheTag.replace(/s$/, '');
  return { all: cacheTag, one: (slug: string): string => `${one}:${slug}` };
}

/** Slugs that would collide with the static routes under a kind's section. */
export const RESERVED_DEVICE_SLUGS = ['brand', 'page'] as const;
