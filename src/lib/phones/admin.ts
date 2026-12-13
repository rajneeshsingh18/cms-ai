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
import type { PhoneInput } from './schema';
import { readStoredSpecs, readStoredSubScores, readStoredVariants } from './schema';
import type { PhoneSpecs, SubScores, Variant } from './types';

/**
 * Admin-side queries and write helpers for phones (ADR-016): the shared
 * device helpers (src/lib/devices/admin.ts, ADR-021) bound to `kind = PHONE`.
 * The phone manager's pages, its Server Actions and the draft-preview route
 * use these; every export keeps its original name.
 */

export {
  ADMIN_LIST_LIMIT,
  MAX_PREVIOUS_SLUGS,
  affectedSlugs,
  cleanReviewHtml,
  deviceTablesExist as phoneTablesExist,
  isMissingTableError,
  isRecordMissingError,
  isSlugTakenError,
  nextPreviousSlugs,
  pruneEmpty,
} from '../devices/admin';

export type AdminPhoneListItem = AdminDeviceListItem;
export type ExistingPhoneState = ExistingDeviceState;
export type PhoneWriteData = DeviceWriteData;

/** Every phone for the admin table, newest edit first; null while the tables do not exist. */
export function listAdminPhones(): Promise<AdminPhoneListItem[] | null> {
  return listAdminDevices('PHONE');
}

/** Everything the edit form needs, as plain JSON (dates as ISO strings, JSON columns validated). */
export interface AdminPhoneRecord extends AdminDeviceRecordBase {
  specs: PhoneSpecs;
  variants: Variant[];
  subScores: SubScores;
}

export function toAdminPhoneRecord(row: Phone): AdminPhoneRecord {
  return {
    ...toAdminRecordBase(row),
    specs: readStoredSpecs(row.specs),
    variants: readStoredVariants(row.variants),
    subScores: readStoredSubScores(row.subScores),
  };
}

/** One phone for the edit form; null when it does not exist, is a laptop, or the tables do not exist. */
export async function getAdminPhone(id: string): Promise<AdminPhoneRecord | null> {
  const row = await getAdminDeviceRow('PHONE', id);
  return row ? toAdminPhoneRecord(row) : null;
}

/** Maps a validated phone payload to the columns Prisma writes (see buildDeviceWriteData). */
export function buildPhoneWriteData(
  input: PhoneInput,
  context: { slug: string; existing: ExistingPhoneState | null; now: Date },
): PhoneWriteData {
  return buildDeviceWriteData('PHONE', input, context);
}
