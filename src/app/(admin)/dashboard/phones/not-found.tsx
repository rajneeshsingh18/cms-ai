import Link from 'next/link';
import { secondaryLink } from './form-fields';

/** A phone id that does not exist (deleted, or a mistyped address). */
export default function PhoneNotFound(): React.JSX.Element {
  return (
    <div className="space-y-4">
      <h1 className="font-serif text-3xl font-bold tracking-wide md:text-4xl">Phone not found</h1>
      <p className="max-w-2xl font-mono">
        This phone does not exist. It may have been deleted, or the address is wrong.
      </p>
      <Link href="/dashboard/phones" className={secondaryLink}>
        Back to all phones
      </Link>
    </div>
  );
}
