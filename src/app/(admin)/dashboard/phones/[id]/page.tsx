import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/lib/auth';
import { isAiConfigured } from '@/lib/gemini';
import { getAdminPhone, phoneTablesExist } from '@/lib/phones/admin';
import { phoneIdSchema } from '@/lib/phones/schema';
import { siteConfig } from '@/lib/site';
import PhoneForm from '../PhoneForm';
import { hostOf } from '../form-model';
import TableMissing from '../TableMissing';

export const metadata: Metadata = { title: 'Edit phone' };

interface EditPhonePageProps {
  params: Promise<{ id: string }>;
}

export default async function EditPhonePage({ params }: EditPhonePageProps): Promise<React.JSX.Element> {
  await requireAdminPage();
  const { id } = await params;
  if (!phoneIdSchema.safeParse(id).success) notFound();

  const record = await getAdminPhone(id);
  if (!record) {
    if (!(await phoneTablesExist())) return <TableMissing heading="Edit phone" />;
    notFound();
  }

  return (
    <PhoneForm key={record.id} record={record} aiConfigured={isAiConfigured()} siteHost={hostOf(siteConfig.url)} />
  );
}
