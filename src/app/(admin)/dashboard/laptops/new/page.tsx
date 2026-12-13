import type { Metadata } from 'next';
import TableMissing from '@/app/(admin)/dashboard/phones/TableMissing';
import { hostOf } from '@/app/(admin)/dashboard/phones/form-model';
import { requireAdminPage } from '@/lib/auth';
import { isAiConfigured } from '@/lib/gemini';
import { laptopTablesExist } from '@/lib/laptops/admin';
import { siteConfig } from '@/lib/site';
import LaptopForm from '../LaptopForm';

export const metadata: Metadata = { title: 'New laptop' };

export default async function NewLaptopPage(): Promise<React.JSX.Element> {
  await requireAdminPage();
  if (!(await laptopTablesExist())) return <TableMissing heading="New laptop" />;
  return <LaptopForm record={null} aiConfigured={isAiConfigured()} siteHost={hostOf(siteConfig.url)} />;
}
