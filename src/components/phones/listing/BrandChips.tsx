import Link from 'next/link';
import { DEVICE_KIND_INFO, deviceBrandPath, type DeviceKind } from '@/lib/devices/kinds';
import type { BrandWithCount } from '@/lib/phones/types';

interface BrandChipsProps {
  brands: BrandWithCount[];
  /** Phones (the default) or laptops: decides the paths, the "All …" chip and the wording (ADR-021). */
  kind?: DeviceKind;
  /** Published devices in total, for the "All phones" chip. */
  total: number;
  /** Slug of the brand hub on screen. Leave it out on /phones and its archive pages. */
  currentBrand?: string;
  /** On /phones itself "All phones" is the current page; on /phones/page/N it is the current section. */
  isFirstPage?: boolean;
  className?: string;
}

const chipClass =
  'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 font-medium transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-graphite';
const idleClass = 'border-hairline bg-paper text-graphite hover:border-graphite';
const activeClass = 'border-graphite bg-graphite text-paper';

function Chip({
  href,
  label,
  count,
  current,
  noun,
}: {
  href: string;
  label: string;
  count: number;
  current?: 'page' | 'true';
  /** "phone" or "laptop", for the screen-reader count. */
  noun: string;
}): React.JSX.Element {
  return (
    <Link
      href={href}
      prefetch={false}
      aria-current={current}
      className={`${chipClass} ${current ? activeClass : idleClass}`}
    >
      {label}
      <span className={`text-sm tabular-nums ${current ? 'text-paper' : 'text-steel'}`} aria-hidden="true">
        {count}
      </span>
      <span className="sr-only">
        , {count} {count === 1 ? noun : `${noun}s`}
      </span>
    </Link>
  );
}

/**
 * Server component: a link to every brand hub with its phone count, plus
 * "All phones". The chip of the listing on screen is filled and carries
 * aria-current.
 */
export default function BrandChips({
  brands,
  kind = 'PHONE',
  total,
  currentBrand,
  isFirstPage = false,
  className,
}: BrandChipsProps): React.JSX.Element | null {
  if (brands.length === 0) return null;
  const { noun, plural, basePath } = DEVICE_KIND_INFO[kind];
  const capital = noun.charAt(0).toUpperCase() + noun.slice(1);
  return (
    <nav aria-label={`${capital} brands`} className={className}>
      <ul className="flex flex-wrap gap-2">
        <li>
          <Chip
            href={basePath}
            label={`All ${plural}`}
            count={total}
            current={currentBrand ? undefined : isFirstPage ? 'page' : 'true'}
            noun={noun}
          />
        </li>
        {brands.map((brand) => (
          <li key={brand.brandSlug}>
            <Chip
              href={deviceBrandPath(kind, brand.brandSlug)}
              label={brand.brand}
              count={brand.count}
              current={brand.brandSlug === currentBrand ? 'page' : undefined}
              noun={noun}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}
