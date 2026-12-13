import Link from 'next/link';
import type { SpecTableGroup } from '@/lib/devices/format';
import Section from './Section';

/**
 * The full specification sheet: one captioned table per group, all server
 * rendered (it is the page's main body text for search engines). Shared by
 * every device kind (ADR-021): the groups come from the kind's table builder.
 *
 * Phones stack each row as label over value. That needs block display on
 * table elements, which makes WebKit drop their table semantics, so the
 * roles are restated explicitly. From `sm` the rows are ordinary table rows,
 * and from `md` the groups flow into two columns.
 */
export default function SpecsSection({
  name,
  groups,
}: {
  name: string;
  groups: readonly SpecTableGroup<string>[];
}): React.JSX.Element {
  return (
    <Section id="specs" title="Full specifications" intro={`Everything we have on the ${name}, group by group.`}>
      <div className="md:columns-2 md:gap-x-10 lg:gap-x-12">
        {groups.map((group) => {
          const headingId = `specs-${group.id}`;
          return (
            <div key={group.id} data-reveal className="mb-10 break-inside-avoid">
              <h3 id={headingId} className="font-condensed text-2xl leading-tight font-bold tracking-tight">
                {group.label}
              </h3>
              <table
                role="table"
                aria-labelledby={headingId}
                className="mt-3 block w-full border-t-2 border-graphite text-left sm:table"
              >
                <tbody role="rowgroup" className="block sm:table-row-group">
                  {group.rows.map((row, index) => (
                    <tr
                      key={`${index}-${row.label}`}
                      role="row"
                      className="block border-b border-hairline py-3 sm:table-row sm:py-0"
                    >
                      <th
                        role="rowheader"
                        scope="row"
                        className="block text-sm font-semibold text-steel sm:table-cell sm:w-[40%] sm:py-3 sm:pr-4 sm:align-top sm:text-[0.9375rem]"
                      >
                        {row.label}
                      </th>
                      <td role="cell" className="mt-0.5 block break-words sm:table-cell sm:py-3 sm:align-top">
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
      <p className="text-sm text-steel">
        Spotted a mistake?{' '}
        <Link
          href="/contact"
          prefetch={false}
          className="font-semibold text-graphite underline decoration-badge decoration-2 underline-offset-4 hover:decoration-graphite"
        >
          Tell us
        </Link>
        .
      </p>
    </Section>
  );
}
