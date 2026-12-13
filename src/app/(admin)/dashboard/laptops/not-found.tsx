import Link from 'next/link';
import { secondaryLink } from '@/app/(admin)/dashboard/phones/form-fields';

/** A laptop id that does not exist (deleted, a phone's id, or a mistyped address). */
export default function LaptopNotFound(): React.JSX.Element {
  return (
    <div className="space-y-4">
      <h1 className="font-serif text-3xl font-bold tracking-wide md:text-4xl">Laptop not found</h1>
      <p className="max-w-2xl font-mono">
        This laptop does not exist. It may have been deleted, or the address is wrong.
      </p>
      <Link href="/dashboard/laptops" className={secondaryLink}>
        Back to all laptops
      </Link>
    </div>
  );
}
