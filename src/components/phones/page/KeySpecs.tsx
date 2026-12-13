import { AppWindow, BatteryFull, Camera, Cpu, MemoryStick, Smartphone, type LucideIcon } from 'lucide-react';
import Countup from '@/components/phones/motion/Countup';
import type { KeySpec } from '@/lib/devices/format';
import { keySpecs, type KeySpecId } from '@/lib/phones/format';
import type { PhoneDetail } from '@/lib/phones/types';
import { countupParts, lastTileSpan, valueSizeClass } from './helpers';

const ICONS: Record<KeySpecId, LucideIcon> = {
  display: Smartphone,
  chipset: Cpu,
  camera: Camera,
  battery: BatteryFull,
  memory: MemoryStick,
  software: AppWindow,
};

/**
 * The headline numbers under the poster, as a ruled grid of up to six tiles,
 * for any device kind (ADR-021). Plain numbers count up as they scroll in
 * (<Countup>); the server always renders the final value. Renders nothing
 * without tiles.
 */
export function KeySpecTiles<Id extends string>({
  tiles,
  icons,
}: {
  tiles: readonly KeySpec<Id>[];
  icons: Record<Id, LucideIcon>;
}): React.JSX.Element | null {
  if (tiles.length === 0) return null;

  return (
    <section id="key-specs" aria-labelledby="key-specs-heading" className="py-10 md:py-14">
      <h2 id="key-specs-heading" className="font-condensed text-4xl leading-[1.02] font-extrabold tracking-tight">
        Key specs
      </h2>
      <dl
        data-reveal-stagger
        className="mt-6 grid grid-cols-2 border-t border-l border-hairline sm:grid-cols-3 md:mt-8"
      >
        {tiles.map((tile, index) => {
          const Icon: LucideIcon = icons[tile.id];
          const parts = countupParts(tile.value);
          return (
            <div
              key={tile.id}
              className={`flex min-w-0 flex-col border-r border-b border-hairline p-4 sm:p-6 lg:p-8 ${
                index === tiles.length - 1 ? lastTileSpan(tiles.length) : ''
              }`}
            >
              <dt className="flex items-center gap-2 text-sm font-semibold text-steel">
                <Icon aria-hidden="true" strokeWidth={1.75} className="size-[1.125rem] shrink-0 text-graphite" />
                {tile.label}
              </dt>
              <dd
                className={`mt-5 font-condensed leading-[0.95] font-extrabold tracking-tight break-words ${valueSizeClass(
                  tile.value,
                )}`}
              >
                {parts ? (
                  <>
                    <Countup value={parts.value} decimals={parts.decimals} />
                    {parts.suffix ? (
                      <span className={parts.suffix.startsWith(' ') ? 'text-[0.5em] font-bold' : undefined}>
                        {parts.suffix}
                      </span>
                    ) : null}
                  </>
                ) : (
                  tile.value
                )}
              </dd>
              {tile.detail ? <dd className="mt-3 text-sm text-pretty text-steel">{tile.detail}</dd> : null}
            </div>
          );
        })}
      </dl>
    </section>
  );
}

/** The phone's six tiles: display, chipset, main camera, battery, memory and software (keySpecs() leaves out tiles without data). */
export default function KeySpecs({ phone }: { phone: PhoneDetail }): React.JSX.Element | null {
  return <KeySpecTiles tiles={keySpecs(phone.specs, phone.variants)} icons={ICONS} />;
}
