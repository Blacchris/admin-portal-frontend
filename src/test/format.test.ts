import { describe, expect, it } from 'vitest';
import { normalizePage } from '../api/client';
import { formatDate, formatMoney, parseAmount } from '../lib/format';

describe('parseAmount', () => {
  it('accepts positive amounts with up to 2 decimals', () => {
    expect(parseAmount('150')).toBe(150);
    expect(parseAmount(' 99.5 ')).toBe(99.5);
    expect(parseAmount('0.01')).toBe(0.01);
  });
  it('rejects anything the backend would reject', () => {
    for (const bad of ['', '0', '0.00', '-5', 'abc', '1.234', '123456789', '1,000']) expect(parseAmount(bad)).toBeNull();
  });
});

describe('formatDate', () => {
  it('handles ISO strings, array timestamps and missing values', () => {
    expect(formatDate('2026-12-11T10:30:00')).toBe('11 Dec 2026');
    expect(formatDate([2026, 12, 11, 10, 30])).toBe('11 Dec 2026');
    expect(formatDate(null)).toBe('—');
    expect(formatDate('not a date')).toBe('—');
  });
});

describe('formatMoney', () => {
  it('formats Ghana cedis', () => expect(formatMoney(1250.5)).toMatch(/1,250\.50/));
});

describe('normalizePage', () => {
  it('reads the flat Spring page shape', () => {
    const page = normalizePage<number>({ content: [1, 2], totalElements: 7, totalPages: 4, number: 1, size: 2 });
    expect(page).toEqual({ content: [1, 2], totalElements: 7, totalPages: 4, number: 1, size: 2 });
  });
  it('reads the grouped page shape', () => {
    const page = normalizePage<number>({ content: [1], page: { totalElements: 3, totalPages: 3, number: 0, size: 1 } });
    expect(page.totalElements).toBe(3);
    expect(page.totalPages).toBe(3);
  });
});
