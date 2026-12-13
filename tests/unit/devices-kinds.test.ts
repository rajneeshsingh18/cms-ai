import { describe, expect, it } from 'vitest';
import {
  DEVICE_KINDS,
  DEVICE_KIND_INFO,
  RESERVED_DEVICE_SLUGS,
  adminDevicePath,
  deviceBrandPath,
  deviceCacheTags,
  devicePageHref,
  devicePath,
  isDeviceKind,
} from '@/lib/devices/kinds';
import { deviceBreadcrumbs } from '@/lib/devices/seo';
import { PHONE_CACHE_TAGS } from '@/lib/phones/data';
import { RESERVED_PHONE_SLUGS } from '@/lib/phones/types';
import { LAPTOP_CACHE_TAGS } from '@/lib/laptops/data';
import { RESERVED_LAPTOP_SLUGS } from '@/lib/laptops/types';
import { primaryNav } from '@/lib/site';

/**
 * The device kind registry (ADR-021): the one place that knows a kind's nouns,
 * paths and cache tags. Phones keep every path and tag they had before laptops.
 */

describe('device kinds', () => {
  it('knows two kinds, with phones first', () => {
    expect(DEVICE_KINDS).toEqual(['PHONE', 'LAPTOP']);
    expect(isDeviceKind('LAPTOP')).toBe(true);
    expect(isDeviceKind('TABLET')).toBe(false);
    expect(isDeviceKind(undefined)).toBe(false);
  });

  it('keeps the phone paths and tags exactly as before, and gives laptops their own', () => {
    expect(devicePath('PHONE', 'samsung-galaxy-s23')).toBe('/phones/samsung-galaxy-s23');
    expect(deviceBrandPath('PHONE', 'samsung')).toBe('/phones/brand/samsung');
    expect(devicePageHref('PHONE', 1)).toBe('/phones');
    expect(devicePageHref('PHONE', 3)).toBe('/phones/page/3');
    expect(deviceCacheTags('PHONE')).toMatchObject({ all: 'phones' });
    expect(deviceCacheTags('PHONE').one('x')).toBe('phone:x');
    expect(PHONE_CACHE_TAGS.phones).toBe('phones');
    expect(PHONE_CACHE_TAGS.phone('x')).toBe('phone:x');

    expect(devicePath('LAPTOP', 'dell-xps-13')).toBe('/laptops/dell-xps-13');
    expect(deviceBrandPath('LAPTOP', 'dell')).toBe('/laptops/brand/dell');
    expect(devicePageHref('LAPTOP', 2)).toBe('/laptops/page/2');
    expect(LAPTOP_CACHE_TAGS.laptops).toBe('laptops');
    expect(LAPTOP_CACHE_TAGS.laptop('x')).toBe('laptop:x');
    expect(adminDevicePath('LAPTOP')).toBe('/dashboard/laptops');
    expect(adminDevicePath('PHONE', 'abc')).toBe('/dashboard/phones/abc');
  });

  it('reserves the same slugs for every kind and labels the breadcrumb root by kind', () => {
    expect(RESERVED_DEVICE_SLUGS).toEqual(['brand', 'page']);
    expect(RESERVED_PHONE_SLUGS).toBe(RESERVED_DEVICE_SLUGS);
    expect(RESERVED_LAPTOP_SLUGS).toBe(RESERVED_DEVICE_SLUGS);
    const device = { brand: 'Dell', brandSlug: 'dell', model: 'XPS 13', slug: 'dell-xps-13' };
    expect(deviceBreadcrumbs('LAPTOP', device).map((crumb) => crumb.name)).toEqual([
      'Home',
      'Laptops',
      'Dell',
      'XPS 13',
    ]);
    expect(deviceBreadcrumbs('PHONE', device)[1]).toEqual({ name: 'Phones', path: '/phones' });
  });

  it('puts both sections in the primary navigation, phones before laptops', () => {
    const hrefs = primaryNav.map((item) => item.href);
    expect(hrefs.indexOf('/laptops')).toBe(hrefs.indexOf('/phones') + 1);
    expect(DEVICE_KIND_INFO.LAPTOP).toMatchObject({ noun: 'laptop', plural: 'laptops', label: 'Laptops' });
  });
});
