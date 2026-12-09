import { describe, expect, it } from 'vitest';

import { frequencyLabel, FREQUENCY_OPTIONS, sessionTypeLabel, SESSION_TYPE_OPTIONS, toFrequency, toSessionType } from './recommendation-options';

describe('recommendation options match the dashboard lists', () => {
  it('has the nine session types and four frequencies', () => {
    expect(SESSION_TYPE_OPTIONS.map((o) => o.label)).toEqual([
      'Physiotherapy', 'Strength & Conditioning', 'Sports Massage Therapy', 'In-Center Physiotherapy', 'In-Center S&C',
      'Online 1-on-1 Physio', 'Online 1-on-1 S&C', 'Group Formats', 'Home Exercise Plan',
    ]);
    expect(FREQUENCY_OPTIONS.map((o) => o.label)).toEqual(['Daily', 'Weekly', 'Monthly', 'One Time']);
  });
  it('keeps every dashboard value and label as itself', () => {
    for (const o of SESSION_TYPE_OPTIONS) {
      expect(toSessionType(o.value)).toBe(o.value);
      expect(toSessionType(o.label)).toBe(o.value);
    }
    for (const o of FREQUENCY_OPTIONS) {
      expect(toFrequency(o.value)).toBe(o.value);
      expect(toFrequency(o.label)).toBe(o.value);
    }
  });
  it('maps free text the AI wrote onto the lists', () => {
    expect(toSessionType('Physio')).toBe('PHYSIOTHERAPY');
    expect(toSessionType('S&C')).toBe('STRENGTH_AND_CONDITIONING');
    expect(toSessionType('online strength session')).toBe('ONLINE_ONE_ON_ONE_SNC');
    expect(toSessionType('massage')).toBe('SPORTS_MASSAGE_THERAPY');
    expect(toFrequency('twice a week')).toBe('WEEKLY');
    expect(toFrequency('every day')).toBe('DAILY');
    expect(toFrequency('per day')).toBe('DAILY');
  });
  it('turns the old per-week number into Weekly and leaves blanks blank', () => {
    expect(toFrequency(2)).toBe('WEEKLY');
    expect(toFrequency(null)).toBe('');
    expect(toFrequency('')).toBe('');
    expect(toSessionType('')).toBe('');
    expect(toSessionType(null)).toBe('');
    expect(sessionTypeLabel('')).toBe('');
    expect(frequencyLabel('ONE_TIME')).toBe('One Time');
  });
});
