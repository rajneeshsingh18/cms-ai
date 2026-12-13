import { Laptop, Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import DeletePhoneButton from '@/app/(admin)/dashboard/phones/DeletePhoneButton';
import TableMissing from '@/app/(admin)/dashboard/phones/TableMissing';
import { primaryLink } from '@/app/(admin)/dashboard/phones/form-fields';
import { requireAdminPage } from '@/lib/auth';
import { ADMIN_LIST_LIMIT, listAdminLaptops, type AdminLaptopListItem } from '@/lib/laptops/admin';
import { formatInr, formatScore } from '@/lib/laptops/format';
import { laptopPath } from '@/lib/laptops/seo';
import { deleteLaptopAction } from './actions';

export const metadata: Metadata = { title: 'Laptops' };

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

const actionLink =
  'inline-flex min-h-11 items-center rounded-md border-2 border-foreground bg-amber-100 px-3 font-mono text-sm font-semibold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-[translate,box-shadow,background-color] hover:translate-x-0.5 hover:translate-y-0.5 hover:bg-amber-200 hover:shadow-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground motion-reduce:transition-none';

function None(): React.JSX.Element {
  return (
    <>
      <span aria-hidden="true">—</span>
      <span className="sr-only">None</span>
    </>
  );
}

function StatusBadges({ laptop }: { laptop: AdminLaptopListItem }): React.JSX.Element {
  return (
    <span className="flex flex-wrap gap-1.5">
      <span
        className={`inline-block rounded-none border-2 px-2 py-0.5 font-mono text-xs font-bold ${
          laptop.published
            ? 'border-green-900 bg-green-200 text-green-900'
            : 'border-amber-900 bg-amber-200 text-amber-900'
        }`}
      >
        {laptop.published ? 'Published' : 'Draft'}
      </span>
      {laptop.noindex ? (
        <span className="inline-block rounded-none border-2 border-foreground/60 bg-white px-2 py-0.5 font-mono text-xs font-bold">
          Hidden from search
        </span>
      ) : null}
    </span>
  );
}

function RowActions({ laptop }: { laptop: AdminLaptopListItem }): React.JSX.Element {
  return (
    <div className="flex flex-wrap gap-2">
      <Link href={`/dashboard/laptops/${laptop.id}`} className={actionLink}>
        Edit<span className="sr-only"> {laptop.name}</span>
      </Link>
      {laptop.published ? (
        <a href={laptopPath(laptop.slug)} target="_blank" rel="noopener noreferrer" className={actionLink}>
          View<span className="sr-only"> {laptop.name} (opens in a new tab)</span>
        </a>
      ) : (
        <a
          href={`/api/phones/preview?id=${laptop.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className={actionLink}
        >
          Preview<span className="sr-only"> {laptop.name} (opens in a new tab)</span>
        </a>
      )}
      <DeletePhoneButton
        id={laptop.id}
        name={laptop.name}
        published={laptop.published}
        reviewCount={laptop.reviewCount}
        focusAfterId="laptops-heading"
        deleteAction={deleteLaptopAction}
        noun="laptop"
      />
    </div>
  );
}

function Updated({ iso }: { iso: string }): React.JSX.Element {
  return <time dateTime={iso}>{dateFormat.format(new Date(iso))}</time>;
}

/**
 * The laptop manager's list (ADR-021): every laptop, newest edit first, with
 * its status and the numbers readers see. A table on wide screens, cards on
 * phones. The phone manager's twin.
 */
export default async function LaptopsPage(): Promise<React.JSX.Element> {
  await requireAdminPage();
  const laptops = await listAdminLaptops();
  if (laptops === null) return <TableMissing heading="Laptops" />;

  const published = laptops.filter((laptop) => laptop.published).length;
  const drafts = laptops.length - published;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1
            id="laptops-heading"
            tabIndex={-1}
            className="font-serif text-3xl font-bold tracking-wide outline-none md:text-4xl"
          >
            Laptops
          </h1>
          <p className="mt-2 font-mono text-foreground/80">
            {laptops.length === 0
              ? 'Spec pages for laptops, built from what you enter here.'
              : `${laptops.length} ${laptops.length === 1 ? 'laptop' : 'laptops'}: ${published} published, ${drafts} ${drafts === 1 ? 'draft' : 'drafts'}.`}
          </p>
        </div>
        <Link href="/dashboard/laptops/new" className={primaryLink}>
          <Plus className="size-4" aria-hidden="true" />
          New laptop
        </Link>
      </div>

      {laptops.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-foreground/60 bg-amber-50 p-8 text-center font-mono">
          <Laptop className="mx-auto size-10" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-2xl font-bold">No laptops yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm">
            Add your first laptop: type the brand and model, paste a spec sheet and let AI fill in the specifications.
            Check them, then publish.
          </p>
          <div className="mt-5 flex justify-center">
            <Link href="/dashboard/laptops/new" className={primaryLink}>
              <Plus className="size-4" aria-hidden="true" />
              Add a laptop
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-lg border-2 border-foreground md:block">
            <table className="w-full border-collapse font-mono text-sm">
              <caption className="sr-only">All laptops, most recently updated first</caption>
              <thead className="bg-amber-100">
                <tr className="border-b-2 border-foreground text-left">
                  <th scope="col" className="px-3 py-2 font-bold">
                    Laptop
                  </th>
                  <th scope="col" className="px-3 py-2 font-bold">
                    Status
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">
                    Score
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">
                    From
                  </th>
                  <th scope="col" className="px-3 py-2 font-bold">
                    Updated
                  </th>
                  <th scope="col" className="px-3 py-2 font-bold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {laptops.map((laptop) => (
                  <tr key={laptop.id} className="border-b border-foreground/20 align-top last:border-b-0">
                    <th scope="row" className="px-3 py-3 text-left font-normal">
                      <Link
                        href={`/dashboard/laptops/${laptop.id}`}
                        className="font-serif text-base font-bold break-words underline-offset-2 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                      >
                        {laptop.name}
                      </Link>
                      <span className="block text-xs break-all text-foreground/75">/laptops/{laptop.slug}</span>
                    </th>
                    <td className="px-3 py-3">
                      <StatusBadges laptop={laptop} />
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {laptop.score !== null ? formatScore(laptop.score) : <None />}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                      {laptop.priceFrom !== null ? formatInr(laptop.priceFrom) : <None />}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <Updated iso={laptop.updatedAt} />
                    </td>
                    <td className="px-3 py-3">
                      <RowActions laptop={laptop} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-4 md:hidden">
            {laptops.map((laptop) => (
              <li key={laptop.id} className="rounded-lg border-2 border-foreground p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="font-serif text-lg font-bold break-words">
                    <Link href={`/dashboard/laptops/${laptop.id}`} className="underline-offset-2 hover:underline">
                      {laptop.name}
                    </Link>
                  </h2>
                  <StatusBadges laptop={laptop} />
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 font-mono text-sm">
                  <div>
                    <dt className="text-xs text-foreground/75">Score</dt>
                    <dd className="tabular-nums">{laptop.score !== null ? formatScore(laptop.score) : <None />}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-foreground/75">From</dt>
                    <dd className="tabular-nums">
                      {laptop.priceFrom !== null ? formatInr(laptop.priceFrom) : <None />}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-foreground/75">Updated</dt>
                    <dd>
                      <Updated iso={laptop.updatedAt} />
                    </dd>
                  </div>
                </dl>
                <div className="mt-4">
                  <RowActions laptop={laptop} />
                </div>
              </li>
            ))}
          </ul>

          {laptops.length >= ADMIN_LIST_LIMIT ? (
            <p className="font-mono text-sm text-foreground/80">
              Showing the {ADMIN_LIST_LIMIT} most recently updated laptops.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
