import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireAdminPage } from '@/lib/auth';
import { getDeviceDashboardCounts, type DeviceKindCounts } from '@/lib/devices/admin';
import { prisma } from '@/lib/prisma';
import { BookCopy, CheckCircle, Edit, Laptop, Smartphone, Star, type LucideIcon } from 'lucide-react';

/**
 * Fetches post statistics from the database in parallel.
 */
async function getPostStats() {
  const [totalPosts, publishedPosts, draftPosts] = await Promise.all([
    prisma.post.count(),
    prisma.post.count({ where: { published: true } }),
    prisma.post.count({ where: { published: false } }),
  ]);

  return { totalPosts, publishedPosts, draftPosts };
}

const card = 'bg-white border-2 border-foreground shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rounded-lg';
const cardHeader = 'flex flex-row items-center justify-between space-y-0 pb-2';
const cardTitle = 'text-sm font-mono font-semibold';
const sectionHeading = 'text-xl font-bold font-serif tracking-wider mb-4';

/** The two cards of one device kind: published pages and drafts, with links to its manager. */
function DeviceCards({
  counts,
  label,
  noun,
  adminPath,
  icon: Icon,
}: {
  counts: DeviceKindCounts;
  /** "Phones" */
  label: string;
  /** "phone" */
  noun: string;
  adminPath: string;
  icon: LucideIcon;
}): React.JSX.Element {
  return (
    <>
      <Card className={card}>
        <CardHeader className={cardHeader}>
          <CardTitle className={cardTitle}>Published {label}</CardTitle>
          <Icon className="h-4 w-4 text-green-700" aria-hidden="true" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold font-serif">{counts.published}</div>
          <p className="text-xs font-mono text-foreground/80">
            {label.charAt(0).toUpperCase() + label.slice(1)} pages readers can see.{' '}
            <Link href={adminPath} className="underline underline-offset-2">
              Manage {label.toLowerCase()}
            </Link>
          </p>
        </CardContent>
      </Card>

      <Card className={card}>
        <CardHeader className={cardHeader}>
          <CardTitle className={cardTitle}>{label.charAt(0).toUpperCase() + label.slice(1, -1)} Drafts</CardTitle>
          <Edit className="h-4 w-4 text-amber-700" aria-hidden="true" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold font-serif">{counts.drafts}</div>
          <p className="text-xs font-mono text-foreground/80">
            {label} not yet published.{' '}
            <Link href={`${adminPath}/new`} className="underline underline-offset-2">
              Add a {noun}
            </Link>
          </p>
        </CardContent>
      </Card>
    </>
  );
}

export default async function DashboardPage() {
  await requireAdminPage();
  // Device counts are null until `npx prisma db push` has created the phone tables.
  const [{ totalPosts, publishedPosts, draftPosts }, devices] = await Promise.all([
    getPostStats(),
    getDeviceDashboardCounts(),
  ]);

  return (
    <div>
      <h1 className="text-3xl md:text-4xl font-bold font-serif tracking-wide mb-8">Dashboard</h1>
      <h2 className={sectionHeading}>Posts</h2>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Total Posts Card */}
        <Card className={card}>
          <CardHeader className={cardHeader}>
            <CardTitle className={cardTitle}>Total Posts</CardTitle>
            <BookCopy className="h-4 w-4 text-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-serif">{totalPosts}</div>
            <p className="text-xs font-mono text-foreground/80">All blog posts you have created.</p>
          </CardContent>
        </Card>

        {/* Published Posts Card */}
        <Card className={card}>
          <CardHeader className={cardHeader}>
            <CardTitle className={cardTitle}>Published Posts</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-700" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-serif">{publishedPosts}</div>
            <p className="text-xs font-mono text-foreground/80">Posts available to the public.</p>
          </CardContent>
        </Card>

        {/* Drafts Card */}
        <Card className={card}>
          <CardHeader className={cardHeader}>
            <CardTitle className={cardTitle}>Drafts</CardTitle>
            <Edit className="h-4 w-4 text-amber-700" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-serif">{draftPosts}</div>
            <p className="text-xs font-mono text-foreground/80">Posts not yet published.</p>
          </CardContent>
        </Card>
      </div>

      <h2 className={`${sectionHeading} mt-10`}>Phones and laptops</h2>
      {devices ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <DeviceCards
            counts={devices.phones}
            label="Phones"
            noun="phone"
            adminPath="/dashboard/phones"
            icon={Smartphone}
          />
          <DeviceCards
            counts={devices.laptops}
            label="Laptops"
            noun="laptop"
            adminPath="/dashboard/laptops"
            icon={Laptop}
          />

          <Card className={card}>
            <CardHeader className={cardHeader}>
              <CardTitle className={cardTitle}>Reader Reviews Waiting</CardTitle>
              <Star className="h-4 w-4 text-amber-700" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-serif">{devices.pendingReviews}</div>
              <p className="text-xs font-mono text-foreground/80">
                Reviews to approve or reject.{' '}
                <Link href="/dashboard/reviews" className="underline underline-offset-2">
                  Moderate reviews
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div role="alert" className="rounded-lg border-2 border-foreground bg-amber-100 p-6 font-mono">
          <p className="font-bold">The phone tables do not exist on this database yet.</p>
          <p className="mt-2">
            Run <code className="rounded bg-white px-1.5 py-0.5">npx prisma db push</code> once against this database to
            add them. Posts, tags and messages are not changed.
          </p>
        </div>
      )}
    </div>
  );
}
