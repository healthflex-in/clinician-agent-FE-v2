import { FORM_SECTIONS } from '@/constants';

export type SectionProgress = {
  key: string;
  filled: number; // shown numerator: named tests for Objective, filled fields elsewhere
  total: number; // shown denominator: test rows for Objective, all fields elsewhere
  fieldsFilled: number; // field counts
  fieldsTotal: number;
  captured: boolean; // the section has something in it: a named test for Objective, any entry elsewhere
};

const isFilled = (value: unknown): boolean => {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (typeof value === 'number') return Number.isFinite(value);
  return true;
};

// One entry per leaf field. Repeated rows (tests, goals, recommendations) count every
// field of every row present in the form, and at least one blank row.
const leafFills = (schemaNode: any, valueNode: any): boolean[] => {
  if (Array.isArray(schemaNode)) {
    const rows = Array.isArray(valueNode) && valueNode.length > 0 ? valueNode : [undefined];
    return rows.flatMap((row) => leafFills(schemaNode[0], row));
  }
  if (schemaNode && typeof schemaNode === 'object') {
    return Object.keys(schemaNode)
      .filter((key) => key !== 'record')
      .flatMap((key) => leafFills(schemaNode[key], valueNode?.[key]));
  }
  // A number equal to the schema's own 0 default is a blank box, not an entry (RPE, repetitions, duration).
  return [isFilled(valueNode) && !(schemaNode === 0 && valueNode === 0)];
};

/** How many fields are filled in each top-level section of a form, in dashboard order. */
export function sectionProgress(schema: any, formData: any, formKey: string): SectionProgress[] {
  const keys = FORM_SECTIONS[formKey as keyof typeof FORM_SECTIONS] ?? [];
  return keys
    .filter((key) => schema && key in schema)
    .map((key) => {
      const fills = leafFills(schema[key], formData?.[key]);
      const filled = fills.filter(Boolean).length;
      if (key === 'objectiveAssessment') {
        // Objective counts tests: a row counts once it has a name.
        const rows = Array.isArray(formData?.[key]?.tests) ? formData[key].tests : [];
        const named = rows.filter((row: any) => isFilled(row?.testName)).length;
        return {
          key,
          filled: named,
          total: Math.max(rows.length, 1),
          fieldsFilled: filled,
          fieldsTotal: fills.length,
          captured: named > 0,
        };
      }
      return { key, filled, total: fills.length, fieldsFilled: filled, fieldsTotal: fills.length, captured: filled > 0 };
    });
}
