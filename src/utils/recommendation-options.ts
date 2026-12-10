// The dashboard's own lists, so a recommendation saved from the agent is one the dashboard already knows.
export const SESSION_TYPE_OPTIONS = [
  { value: 'PHYSIOTHERAPY', label: 'Physiotherapy' },
  { value: 'STRENGTH_AND_CONDITIONING', label: 'Strength & Conditioning' },
  { value: 'SPORTS_MASSAGE_THERAPY', label: 'Sports Massage Therapy' },
  { value: 'IN_CENTER_PHYSIOTHERAPY', label: 'In-Center Physiotherapy' },
  { value: 'IN_CENTER_SNC', label: 'In-Center S&C' },
  { value: 'ONLINE_ONE_ON_ONE_PHYSIOTHERAPY', label: 'Online 1-on-1 Physio' },
  { value: 'ONLINE_ONE_ON_ONE_SNC', label: 'Online 1-on-1 S&C' },
  { value: 'GROUP_FORMATS', label: 'Group Formats' },
  { value: 'HOME_EXERCISE_PLAN', label: 'Home Exercise Plan' },
] as const;

export const FREQUENCY_OPTIONS = [
  { value: 'DAILY', label: 'Daily' },
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'ONE_TIME', label: 'One Time' },
] as const;

const squash = (value: unknown) => String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim();

/**
 * A session type from anything the form may hold (a dashboard value, a label, or free text the AI wrote)
 * as one of the dashboard's values. Empty stays empty so a blank row is still blank.
 */
export function toSessionType(value: unknown): string {
  const text = squash(value);
  if (!text) return '';
  const exact = SESSION_TYPE_OPTIONS.find((o) => squash(o.value) === text || squash(o.label) === text);
  if (exact) return exact.value;
  const snc = /(strength|s&c|snc|conditioning)/.test(text);
  if (text.includes('home')) return 'HOME_EXERCISE_PLAN';
  if (text.includes('massage')) return 'SPORTS_MASSAGE_THERAPY';
  if (text.includes('group')) return 'GROUP_FORMATS';
  if (text.includes('online')) return snc ? 'ONLINE_ONE_ON_ONE_SNC' : 'ONLINE_ONE_ON_ONE_PHYSIOTHERAPY';
  if (text.includes('center') || text.includes('centre')) return snc ? 'IN_CENTER_SNC' : 'IN_CENTER_PHYSIOTHERAPY';
  return snc ? 'STRENGTH_AND_CONDITIONING' : 'PHYSIOTHERAPY';
}

/**
 * A frequency as one of the four dashboard values. Reports saved before this stored a number of sessions
 * per week, which is a weekly frequency.
 */
export function toFrequency(value: unknown): string {
  if (value === null || value === undefined || String(value).trim() === '') return '';
  const text = squash(value);
  const exact = FREQUENCY_OPTIONS.find((o) => squash(o.value) === text || squash(o.label) === text);
  if (exact) return exact.value;
  if (text.includes('daily') || /per day|every day|each day/.test(text)) return 'DAILY';
  if (text.includes('month')) return 'MONTHLY';
  if (/one time|once only|single/.test(text)) return 'ONE_TIME';
  return 'WEEKLY';
}

export const sessionTypeLabel = (value: unknown): string =>
  SESSION_TYPE_OPTIONS.find((o) => o.value === toSessionType(value))?.label ?? '';
export const frequencyLabel = (value: unknown): string =>
  FREQUENCY_OPTIONS.find((o) => o.value === toFrequency(value))?.label ?? '';
