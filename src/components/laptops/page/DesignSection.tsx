import { Cable, CircleDot, Laptop, Layers, Palette, Ruler, ShieldCheck, Weight, type LucideIcon } from 'lucide-react';
import LaptopIllustration from '@/components/LaptopIllustration';
import { factValueClass } from '@/components/phones/page/helpers';
import type { LaptopDetail } from '@/lib/laptops/types';
import { laptopDesignFacts, portRows } from './helpers';

/** Icons for the build rows buildLaptopSpecTable() writes; the admin's own rows get a plain marker. */
const FACT_ICONS: Record<string, LucideIcon> = {
  Dimensions: Ruler,
  Thickness: Ruler,
  Weight,
  Materials: Layers,
  'Form factor': Laptop,
  Durability: ShieldCheck,
};

const factLabel = 'flex items-center gap-2 text-sm font-semibold text-steel';
const factIcon = 'size-4 shrink-0 text-graphite';

/**
 * Build facts, colours and ports beside the drawn profile (ADR-021). There is
 * no 3D turntable for laptops in this pass: the side view shows the thickness
 * and the ports the spec sheet lists, on the same spotlit stage the phone
 * viewer uses. Rendered only when there is something to say.
 */
export default function DesignSection({ laptop }: { laptop: LaptopDetail }): React.JSX.Element | null {
  const facts = laptopDesignFacts(laptop.specs);
  const ports = portRows(laptop.specs);
  if (facts.length === 0 && laptop.colors.length === 0 && ports.length === 0) return null;

  return (
    <section id="design" aria-labelledby="design-heading" className="border-t border-hairline py-10 md:py-14">
      <h2 id="design-heading" className="font-condensed text-4xl leading-[1.02] font-extrabold tracking-tight">
        Design and ports
      </h2>
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center lg:gap-16">
        <div className="mx-auto w-full max-w-xl">
          <div className="pv-stage relative aspect-[4/3] w-full overflow-hidden rounded-screen border border-hairline">
            <div className="absolute inset-x-0 top-[15%] bottom-[16%]">
              <LaptopIllustration
                view="side"
                colorHex={laptop.colorHex}
                title={`${laptop.name} in profile, drawn as a generic laptop`}
                className="relative block h-full w-full"
              />
            </div>
          </div>
          <p className="mt-3 text-sm text-pretty text-steel">
            A generic laptop drawn from the spec sheet. The real {laptop.name} may look different.
          </p>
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
          {laptop.colors.length > 0 ? (
            <div className="col-span-2">
              <dt className={factLabel}>
                <Palette aria-hidden="true" strokeWidth={1.75} className={factIcon} />
                {laptop.colors.length === 1 ? 'Colour' : `${laptop.colors.length} colours`}
              </dt>
              <dd className="mt-3">
                <ul className="flex flex-wrap gap-x-5 gap-y-3">
                  {laptop.colors.map((color, index) => (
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
          {ports.length > 0 ? (
            <div className="col-span-2">
              <dt className={factLabel}>
                <Cable aria-hidden="true" strokeWidth={1.75} className={factIcon} />
                Ports
              </dt>
              <dd className="mt-3">
                <ul className="divide-y divide-hairline border-y border-hairline">
                  {ports.map((port) => (
                    <li key={port.label} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] gap-x-4 py-2.5">
                      <span className="text-sm font-semibold text-steel">{port.label}</span>
                      <span className="break-words font-medium">{port.value}</span>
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
