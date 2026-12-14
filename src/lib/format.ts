import type { ApiDate, ServiceRequestStatus, ServiceType } from '../api/types';

export const STATUS_LABEL: Record<ServiceRequestStatus, string> = {
  PENDING: 'Pending',
  AWAITING_CUSTOMER_RESPONSE: 'Awaiting customer',
  SCHEDULED: 'Scheduled',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  REJECTED: 'Rejected',
};

/** Order used for tabs and summary cards: roughly the life of a request. */
export const STATUS_ORDER: ServiceRequestStatus[] = [
  'PENDING',
  'AWAITING_CUSTOMER_RESPONSE',
  'SCHEDULED',
  'IN_PROGRESS',
  'COMPLETED',
  'REJECTED',
];

export const SERVICE_LABEL: Record<ServiceType, string> = {
  WASTE_COLLECTION: 'Waste collection',
  SEPTIC_COLLECTION: 'Septic collection',
};

export function isStatus(value: string | null): value is ServiceRequestStatus {
  return value !== null && (STATUS_ORDER as string[]).includes(value);
}

function toDate(value: ApiDate | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) {
    const [y, mo, d, h = 0, mi = 0, s = 0] = value;
    return new Date(y, mo - 1, d, h, mi, s);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export function formatDate(value: ApiDate | null | undefined): string {
  const date = toDate(value);
  return date ? dateFmt.format(date) : '—';
}

export function formatDateTime(value: ApiDate | null | undefined): string {
  const date = toDate(value);
  return date ? dateTimeFmt.format(date) : '—';
}

const moneyFmt = new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS' });
export function formatMoney(amount: number): string {
  return moneyFmt.format(amount);
}

/** Up to 8 digits before the decimal point and 2 after, matching the backend's @Digits(integer = 8, fraction = 2). */
export function parseAmount(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value > 0 ? value : null;
}
