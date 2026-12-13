import { ArrowUpRight } from 'lucide-react';
import type { DeviceDetailBase } from '@/lib/devices/types';
import { AMAZON_DISCLOSURE, isAmazonUrl } from '@/lib/phones/affiliate';
import { formatInr, formatLongDate, variantLabel as phoneVariantLabel } from '@/lib/phones/format';
import type { Variant } from '@/lib/phones/types';
import Section from './Section';
import { sortStores } from './helpers';

/** What the prices section reads from a phone or a laptop. */
export type PriceableDevice<V extends Variant = Variant> = Pick<
  DeviceDetailBase<unknown, V, unknown>,
  'name' | 'variants' | 'stores' | 'priceUpdatedAt'
>;

/**
 * Launch prices per variant, then retailer links. Every figure comes from
 * the admin; the section says plainly what kind of price each one is and,
 * when the admin recorded it, when the prices were checked. That date shows
 * whether or not there are store links: the page title names its month.
 *
 * Amazon links never show a price and carry the Associates disclosure
 * (affiliate.ts explains the programme's rules). Shared by every device kind
 * (ADR-021): the kind passes its own variant label and column heading.
 */
export default function PricesSection<V extends Variant>({
  phone,
  variantLabel = phoneVariantLabel,
  variantHeading = 'Variant (RAM + storage)',
}: {
  /** The device whose prices are shown (the prop keeps its phone-era name). */
  phone: PriceableDevice<V>;
  /** "12 GB + 256 GB" for phones; laptops add the chip. */
  variantLabel?: (variant: V) => string;
  variantHeading?: string;
}): React.JSX.Element {
  const { variants } = phone;
  const stores = sortStores(phone.stores);
  const anyLaunchPrice = variants.some((variant) => typeof variant.price === 'number' && variant.price > 0);
  const anyStorePrice = stores.some(
    (store) => !isAmazonUrl(store.url) && typeof store.price === 'number' && store.price > 0,
  );
  const anyAmazon = stores.some((store) => isAmazonUrl(store.url));
  const disclosure = anyAmazon
    ? stores.some((store) => !isAmazonUrl(store.url))
      ? `${AMAZON_DISCLOSURE} Other store links may earn us a commission too.`
      : AMAZON_DISCLOSURE
    : 'We may earn a commission when you buy through these links.';
  const checked = phone.priceUpdatedAt ? (
    <>
      Prices checked on <time dateTime={phone.priceUpdatedAt}>{formatLongDate(phone.priceUpdatedAt)}</time>.
    </>
  ) : null;

  return (
    <Section
      id="prices"
      title={`${phone.name} price in India`}
      intro={
        anyLaunchPrice
          ? 'Launch prices by memory variant. Prices at retailers may be higher or lower.'
          : stores.length > 0
            ? anyStorePrice
              ? 'Where to buy it, with the prices we found.'
              : 'Where to buy it.'
            : null
      }
    >
      {variants.length > 0 ? (
        <table className="w-full text-left tabular-nums">
          <caption className="sr-only">{phone.name} launch prices in India by variant</caption>
          <thead>
            <tr className="border-b-2 border-graphite text-sm text-steel">
              <th scope="col" className="pb-3 font-semibold">
                {variantHeading}
              </th>
              <th scope="col" className="pb-3 text-right font-semibold">
                Launch price
              </th>
            </tr>
          </thead>
          <tbody>
            {variants.map((variant, index) => (
              <tr key={`${index}-${variant.ramGb}-${variant.storageGb}`} className="border-b border-hairline">
                <th scope="row" className="py-4 pr-4 text-base font-semibold sm:text-lg">
                  {variantLabel(variant)}
                </th>
                <td className="py-4 text-right">
                  {typeof variant.price === 'number' && variant.price > 0 ? (
                    <span className="font-condensed text-[1.75rem] leading-none font-bold tracking-tight sm:text-3xl">
                      {formatInr(variant.price)}
                    </span>
                  ) : (
                    <span className="text-steel">Not announced</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      {stores.length > 0 ? (
        <div className={variants.length > 0 ? 'mt-10' : undefined}>
          <h3 className="font-condensed text-2xl font-bold tracking-tight">Where to buy</h3>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {stores.map((store, index) => (
              <li key={`${index}-${store.store}`}>
                <a
                  href={store.url}
                  target="_blank"
                  rel="sponsored nofollow noopener"
                  className="flex min-h-16 items-center gap-4 rounded-screen-sm border border-control px-5 py-3 transition-colors hover:border-graphite hover:bg-glass"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold break-words">{store.store}</span>
                    <span className="block text-sm text-steel tabular-nums">
                      {isAmazonUrl(store.url)
                        ? 'Check price on Amazon'
                        : typeof store.price === 'number' && store.price > 0
                          ? formatInr(store.price)
                          : 'Price on the store’s site'}
                    </span>
                  </span>
                  <ArrowUpRight aria-hidden="true" strokeWidth={2} className="size-5 shrink-0" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-pretty text-steel">
            {checked ? <>{checked} </> : null}
            {disclosure}
          </p>
        </div>
      ) : (
        <p className={`max-w-xl text-pretty text-steel ${variants.length > 0 ? 'mt-6' : ''}`}>
          {anyLaunchPrice
            ? 'Retailer prices vary. Check the store you prefer for today’s price.'
            : `Prices for the ${phone.name} in India have not been announced yet.`}
          {checked ? <> {checked}</> : null}
        </p>
      )}
    </Section>
  );
}
