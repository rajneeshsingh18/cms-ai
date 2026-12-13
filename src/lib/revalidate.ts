import 'server-only';
import { revalidatePath, revalidateTag } from 'next/cache';
import { DEVICE_KIND_INFO, deviceCacheTags, devicePath, type DeviceKind } from './devices/kinds';
import { CACHE_TAGS } from './posts';

/**
 * Purges every cached public page that can show the given posts.
 *
 * Listing pages, tag pages, the feed and the sitemap all read through the
 * `posts` tag, and each article also carries `post:<slug>`, so one call keeps
 * the whole public site consistent immediately after an admin edit — no need
 * to wait for the hourly ISR window.
 */
export function revalidatePublicContent(slugs: readonly string[] = []): void {
  revalidateTag(CACHE_TAGS.posts);
  revalidateTag(CACHE_TAGS.tags);
  for (const slug of slugs) revalidateTag(CACHE_TAGS.post(slug));
}

/** Refreshes the admin screens that list posts and tags (they are dynamic, but the router caches them). */
export function revalidateAdminViews(): void {
  revalidatePath('/posts');
  revalidatePath('/tags');
  revalidatePath('/dashboard');
}

/**
 * Purges every cached public page that can show the given devices of one kind
 * (ADR-016, ADR-021): the device pages themselves, the kind's index and its
 * pages, brand hubs, the home strip, related lists and the sitemap all read
 * through the kind's tag. Pass every slug the device has had in this edit (old
 * and new), so a rename also refreshes the old URL's cached 404 or redirect.
 */
export function revalidateDeviceContent(kind: DeviceKind, slugs: readonly string[] = []): void {
  const tags = deviceCacheTags(kind);
  revalidateTag(tags.all);
  for (const slug of slugs) {
    revalidateTag(tags.one(slug));
    // A slug requested before it was published has a cached 404 page; drop it too.
    revalidatePath(devicePath(kind, slug));
  }
}

/** Refreshes the admin screens that list one kind's devices, plus the reader reviews and the dashboard. */
export function revalidateDeviceAdminViews(kind: DeviceKind): void {
  revalidatePath(DEVICE_KIND_INFO[kind].adminPath);
  revalidatePath('/dashboard/reviews');
  revalidatePath('/dashboard');
}

/** Phones: see revalidateDeviceContent. */
export function revalidatePhoneContent(slugs: readonly string[] = []): void {
  revalidateDeviceContent('PHONE', slugs);
}

/** Refreshes the admin screens that list phones and reader reviews. */
export function revalidatePhoneAdminViews(): void {
  revalidateDeviceAdminViews('PHONE');
}

/** Laptops: see revalidateDeviceContent. */
export function revalidateLaptopContent(slugs: readonly string[] = []): void {
  revalidateDeviceContent('LAPTOP', slugs);
}

/** Refreshes the admin screens that list laptops and reader reviews. */
export function revalidateLaptopAdminViews(): void {
  revalidateDeviceAdminViews('LAPTOP');
}
