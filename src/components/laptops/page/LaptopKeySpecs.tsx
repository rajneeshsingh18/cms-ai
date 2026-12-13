import { BatteryFull, Cpu, Gpu, MemoryStick, Monitor, Weight, type LucideIcon } from 'lucide-react';
import { KeySpecTiles } from '@/components/phones/page/KeySpecs';
import { laptopKeySpecs, type LaptopKeySpecId } from '@/lib/laptops/format';
import type { LaptopDetail } from '@/lib/laptops/types';

const ICONS: Record<LaptopKeySpecId, LucideIcon> = {
  processor: Cpu,
  graphics: Gpu,
  display: Monitor,
  memory: MemoryStick,
  battery: BatteryFull,
  weight: Weight,
};

/** The laptop's six tiles: processor, graphics, display, memory, battery and weight (ADR-021). */
export default function LaptopKeySpecs({ laptop }: { laptop: LaptopDetail }): React.JSX.Element | null {
  return <KeySpecTiles tiles={laptopKeySpecs(laptop.specs, laptop.variants)} icons={ICONS} />;
}
