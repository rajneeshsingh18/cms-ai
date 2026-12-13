import type { Metadata } from 'next';
import { requireAdminPage } from '@/lib/auth';
import { isAiConfigured } from '@/lib/gemini';
import { phoneTablesExist } from '@/lib/phones/admin';
import { siteConfig } from '@/lib/site';
import PhoneForm from '../PhoneForm';
import { hostOf } from '../form-model';
import TableMissing from '../TableMissing';

export const metadata: Metadata = { title: 'New phone' };

export default async function NewPhonePage(): Promise<React.JSX.Element> {
  await requireAdminPage();
  if (!(await phoneTablesExist())) return <TableMissing heading="New phone" />;
  return <PhoneForm record={null} aiConfigured={isAiConfigured()} siteHost={hostOf(siteConfig.url)} />;
}
