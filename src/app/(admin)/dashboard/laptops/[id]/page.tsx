import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import TableMissing from '@/app/(admin)/dashboard/phones/TableMissing';
import { hostOf } from '@/app/(admin)/dashboard/phones/form-model';
import { requireAdminPage } from '@/lib/auth';
import { isAiConfigured } from '@/lib/gemini';
import { getAdminLaptop, laptopTablesExist } from '@/lib/laptops/admin';
import { laptopIdSchema } from '@/lib/laptops/schema';
import { siteConfig } from '@/lib/site';
import LaptopForm from '../LaptopForm';

export const metadata: Metadata = { title: 'Edit laptop' };

interface EditLaptopPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditLaptopPage({ params }: EditLaptopPageProps): Promise<React.JSX.Element> {
  await requireAdminPage();
  const { id } = await params;
  if (!laptopIdSchema.safeParse(id).success) notFound();

  const record = await getAdminLaptop(id);
  if (!record) {
    if (!(await laptopTablesExist())) return <TableMissing heading="Edit laptop" />;
    notFound();
  }

  return (
    <LaptopForm key={record.id} record={record} aiConfigured={isAiConfigured()} siteHost={hostOf(siteConfig.url)} />
  );
}
