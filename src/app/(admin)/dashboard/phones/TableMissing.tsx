/** Shown instead of the phone manager while the database has no phone tables (Prisma P2021). */
export default function TableMissing({ heading }: { heading: string }): React.JSX.Element {
  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-bold tracking-wide md:text-4xl">{heading}</h1>
      <div role="alert" className="rounded-lg border-2 border-foreground bg-amber-100 p-6 font-mono">
        <p className="font-bold">The phone tables do not exist on this database yet.</p>
        <p className="mt-2">
          Run <code className="rounded bg-white px-1.5 py-0.5">npx prisma db push</code> once against this database. It
          only adds the new tables; posts, tags and messages are not changed. Then reload this page.
        </p>
      </div>
    </div>
  );
}
