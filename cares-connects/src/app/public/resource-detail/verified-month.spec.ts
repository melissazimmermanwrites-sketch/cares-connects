import { describe, expect, it } from 'vitest';
import { verifiedMonthLabel } from './resource-detail';

describe('verifiedMonthLabel', () => {
  it('shows the month and year in California time', () => {
    expect(verifiedMonthLabel('2026-12-05T19:00:00.000Z')).toBe('December 2026');
    // 3am UTC on Jan 1 is still Dec 31 in California.
    expect(verifiedMonthLabel('2027-01-01T03:00:00.000Z')).toBe('December 2026');
  });
  it('shows nothing without a date', () => {
    expect(verifiedMonthLabel(null)).toBeNull();
    expect(verifiedMonthLabel('not a date')).toBeNull();
  });
});
