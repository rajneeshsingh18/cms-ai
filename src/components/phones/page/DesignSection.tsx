import { CircleDot, Droplets, Layers, Palette, Ruler, Weight, type LucideIcon } from 'lucide-react';
import PhoneViewer from '@/components/phones/viewer/PhoneViewer';
import type { PhoneDetail } from '@/lib/phones/types';
import { designFacts, factValueClass } from './helpers';

/** Icons for the build rows buildSpecTable() writes; the admin's own design rows get a plain marker. */
const FACT_ICONS: Record<string, LucideIcon> = {
  Dimensions: Ruler,
  Weight,
  Materials: Layers,
  'Water and dust': Droplets,
};

const factLabel = 'flex items-center gap-2 text-sm font-semibold text-steel';
const factIcon = 'size-4 shrink-0 text-graphite';

/**
 * Build facts and colours beside the turntable (PhoneViewer, which brings
 * its own fixed-ratio stage; the wrapper only holds its space while it
 * loads). Rendered only when there is something to say about the design.
 */
export default function DesignSection({ phone }: { phone: PhoneDetail }): React.JSX.Element | null {
  const facts = designFacts(phone.specs);
  if (facts.length === 0 && phone.colors.length === 0) return null;

  return (
    <section id="design" aria-labelledby="design-heading" className="border-t border-hairline py-10 md:py-14">
      <h2 id="design-heading" className="font-condensed text-4xl leading-[1.02] font-extrabold tracking-tight">
        Design and colours
      </h2>
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center lg:gap-16">
        <div className="min-h-[22rem] min-w-0">
          <PhoneViewer name={phone.name} colors={phone.colors} lensCount={phone.rearLensCount} />
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-7 border-t-2 border-graphite pt-6">
          {facts.map((fact) => {
            const Icon = FACT_ICONS[fact.label] ?? CircleDot;
            return (
              <div key={fact.label} className={fact.value.length > 12 ? 'col-span-2' : undefined}>
                <dt className={factLabel}>
                  <Icon aria-hidden="true" strokeWidth={1.75} className={factIcon} />
                  {fact.label}
                </dt>
                <dd className={`mt-1.5 break-words ${factValueClass(fact.value)}`}>{fact.value}</dd>
              </div>
            );
          })}
          {phone.colors.length > 0 ? (
            <div className="col-span-2">
              <dt className={factLabel}>
                <Palette aria-hidden="true" strokeWidth={1.75} className={factIcon} />
                {phone.colors.length === 1 ? 'Colour' : `${phone.colors.length} colours`}
              </dt>
              <dd className="mt-3">
                <ul className="flex flex-wrap gap-x-5 gap-y-3">
                  {phone.colors.map((color, index) => (
                    <li key={`${index}-${color.name}`} className="flex items-center gap-2 font-medium">
                      <span
                        aria-hidden="true"
                        className="size-5 shrink-0 rounded-full border border-control"
                        style={{ backgroundColor: color.hex }}
                      />
                      {color.name}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
    </section>
  );
}
