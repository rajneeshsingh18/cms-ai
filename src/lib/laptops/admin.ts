import 'server-only';
import type { Phone } from '@prisma/client';
import {
  buildDeviceWriteData,
  getAdminDeviceRow,
  listAdminDevices,
  toAdminRecordBase,
  type AdminDeviceListItem,
  type AdminDeviceRecordBase,
  type DeviceWriteData,
  type ExistingDeviceState,
} from '../devices/admin';
import type { LaptopInput } from './schema';
import { readStoredLaptopSpecs, readStoredLaptopSubScores, readStoredLaptopVariants } from './schema';
import type { LaptopSpecs, LaptopSubScores, LaptopVariant } from './types';

/**
 * Admin-side queries and write helpers for laptops (ADR-021): the shared
 * device helpers (src/lib/devices/admin.ts) bound to `kind = LAPTOP`. The
 * laptop manager's pages and Server Actions use these.
 */

export {
  ADMIN_LIST_LIMIT,
  affectedSlugs,
  deviceTablesExist as laptopTablesExist,
  isMissingTableError,
  isRecordMissingError,
  isSlugTakenError,
} from '../devices/admin';

export type AdminLaptopListItem = AdminDeviceListItem;
export type ExistingLaptopState = ExistingDeviceState;
export type LaptopWriteData = DeviceWriteData;

/** Every laptop for the admin table, newest edit first; null while the tables do not exist. */
export function listAdminLaptops(): Promise<AdminLaptopListItem[] | null> {
  return listAdminDevices('LAPTOP');
}

/** Everything the edit form needs, as plain JSON (dates as ISO strings, JSON columns validated). */
export interface AdminLaptopRecord extends AdminDeviceRecordBase {
  specs: LaptopSpecs;
  variants: LaptopVariant[];
  subScores: LaptopSubScores;
}

export function toAdminLaptopRecord(row: Phone): AdminLaptopRecord {
  return {
    ...toAdminRecordBase(row),
    specs: readStoredLaptopSpecs(row.specs),
    variants: readStoredLaptopVariants(row.variants),
    subScores: readStoredLaptopSubScores(row.subScores),
  };
}

/** One laptop for the edit form; null when it does not exist, is a phone, or the tables do not exist. */
export async function getAdminLaptop(id: string): Promise<AdminLaptopRecord | null> {
  const row = await getAdminDeviceRow('LAPTOP', id);
  return row ? toAdminLaptopRecord(row) : null;
}

/** Maps a validated laptop payload to the columns Prisma writes (see buildDeviceWriteData). */
export function buildLaptopWriteData(
  input: LaptopInput,
  context: { slug: string; existing: ExistingLaptopState | null; now: Date },
): LaptopWriteData {
  return buildDeviceWriteData('LAPTOP', input, context);
}
