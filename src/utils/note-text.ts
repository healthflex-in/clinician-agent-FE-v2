/**
 * Version B: the filled form read as a plain-text note, one heading per section.
 * Nothing here changes the form; it only describes what the form holds.
 */
import { frequencyLabel, sessionTypeLabel } from './recommendation-options';

export type ExerciseNote = {
  name: string;
  detail: string; // duration and technique comments
  sets: { set: number; reps: string; load: string }[];
};

export type NoteTable = { head: string[]; rows: string[][]; notes: string[] }; // notes[i] sits under rows[i]'s first cell

export type NoteSection = {
  key: string; // the form section this belongs to, so the progress ribbon can jump to it
  title: string;
  paragraphs: string[];
  items: string[];
  fields?: { label: string; value: string }[]; // labelled lines that are always shown, filled or not
  advice?: string; // Plans: shown under an Advice sub-heading
  exercises?: ExerciseNote[]; // Plans: one small table per exercise
  table?: NoteTable; // Objective assessment: one row per test
};

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value).trim());
const num = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};
const rows = (value: unknown): any[] => (Array.isArray(value) ? value : []);
const joined = (parts: string[]) => parts.filter(Boolean).join(' ');

export function exerciseNote(exercise: any): ExerciseNote | null {
  const name = text(exercise?.exercise);
  const sets = rows(exercise?.set)
    .map((set) => ({ reps: num(set?.repetitions) ? String(num(set.repetitions)) : '', load: joined([text(set?.load), text(set?.unit)]) }))
    .filter((set) => set.reps || set.load)
    .map((set, index) => ({ set: index + 1, ...set }));
  const duration = num(exercise?.duration?.value) ? `Duration ${joined([String(num(exercise.duration.value)), text(exercise.duration.unit)])}` : '';
  const detail = [duration, text(exercise?.comments)].filter(Boolean).join('. ');
  if (!name && !sets.length && !detail) return null;
  return { name: name || 'Exercise', detail, sets };
}

const unitMark = (unit: string) => (/^degrees?$/i.test(unit) ? '°' : unit ? ` ${unit}` : '');

/** One row per named test; a Value column appears only when a test has a single value. */
export function objectiveTable(tests: any[]): NoteTable | undefined {
  const named = tests.filter((test) => text(test?.testName));
  if (!named.length) return undefined;
  const hasValue = named.some((test) => text(test?.value));
  const cell = (test: any, raw: unknown) => {
    const value = text(raw);
    return value && Number.isFinite(Number(value)) ? `${value}${unitMark(text(test?.unitName))}` : value;
  };
  return {
    head: ['Test', 'Left', 'Right', ...(hasValue ? ['Value'] : [])],
    rows: named.map((test) => [text(test.testName), cell(test, test.left), cell(test, test.right), ...(hasValue ? [cell(test, test.value)] : [])]),
    notes: named.map((test) => text(test.comments)),
  };
}

const section = (key: string, title: string, paragraphs: string[] = [], items: string[] = [], extra: Partial<NoteSection> = {}): NoteSection => ({
  key,
  title,
  paragraphs: paragraphs.filter(Boolean),
  items: items.filter(Boolean),
  ...extra,
});

const goalLines = (label: string, goals: unknown): string[] =>
  rows(goals)
    .map((goal) => {
      if (typeof goal === 'string') return goal.trim() && `${label}: ${goal.trim()}`;
      const name = text(goal?.goal);
      if (!name) return '';
      const date = text(goal?.targetDate);
      return `${label}: ${name}${date ? ` (by ${date})` : ''}`;
    })
    .filter(Boolean);

const recommendationLine = (row: any): string => {
  if (typeof row === 'string') return row.trim();
  const type = sessionTypeLabel(row?.sessionType) || text(row?.sessionType);
  const frequency = frequencyLabel(row?.frequency);
  const count = num(row?.sessionCount) ? `${num(row.sessionCount)} sessions` : '';
  const detail = [frequency, count].filter(Boolean).join(', ');
  return type ? (detail ? `${type}: ${detail}` : type) : detail;
};

function followUp(data: any): NoteSection[] {
  const plan = data?.plan ?? {};
  const rpe = num(data?.rpe?.value);
  return [
    section('plan', 'Plans', [], [], {
      advice: text(plan.advice),
      exercises: rows(plan.plans).map(exerciseNote).filter(Boolean) as ExerciseNote[],
    }),
    section('objectiveAssessment', 'Objective assessment', [], [], { table: objectiveTable(rows(data?.objectiveAssessment?.tests)) }),
    section('subjectiveAssessment', 'Subjective assessment', [text(data?.subjectiveAssessment?.assessment)]),
    section('rpe', 'RPE', rpe ? [String(rpe)] : []),
  ];
}

function firstAssessment(data: any): NoteSection[] {
  const clinical = data?.clinicalDetails ?? {};
  const nprs = text(clinical.nprs);
  const goals = data?.patientGoals ?? {};
  return [
    section('clinicalDetails', 'Clinical details', [], [], {
      fields: [
        { label: 'Chief complaint', value: text(clinical.chiefComplaints) },
        { label: 'Clinical history', value: text(clinical.clientHistory) },
        { label: 'NPRS', value: nprs && nprs !== '0' ? `${nprs} out of 10` : '' },
      ],
    }),
    section('subjectiveAssessment', 'Subjective assessment', [text(data?.subjectiveAssessment?.assessment)]),
    section('objectiveAssessment', 'Objective assessment', [], [], { table: objectiveTable(rows(data?.objectiveAssessment?.tests)) }),
    section('patientGoals', 'Goals', [], [...goalLines('Short-term', goals.shortTermGoals), ...goalLines('Long-term', goals.longTermGoals)]),
    section('provisionalDiagnosis', 'Diagnosis', [text(data?.provisionalDiagnosis?.diagnosis)]),
    section('recommendations', 'Recommendations', [], rows(data?.recommendations).map(recommendationLine)),
    section('advice', 'Advice', [text(data?.advice?.advice)]),
    section('doctorsNote', 'Clinical notes', [text(data?.doctorsNote)]),
  ];
}

/** The note for a form: its sections in the dashboard's order, each with the text the form holds. */
export function buildNote(formKey: string, data: any): NoteSection[] {
  if (formKey === 'firstAssessment') return firstAssessment(data);
  if (formKey === 'assessment') return followUp(data);
  return [];
}

export const isEmptySection = (item: NoteSection): boolean =>
  !item.paragraphs.length &&
  !item.items.length &&
  !item.advice &&
  !(item.exercises ?? []).length &&
  !item.table &&
  !(item.fields ?? []).some((field) => field.value);
