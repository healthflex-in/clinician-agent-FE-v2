/** One serializer for manual and automatic report saves. */
const OMIT = new Set(['record', '__typename', '_id', 'createdAt', 'updatedAt']);

function clean(value: any, key = ''): any {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (Array.isArray(value)) return value.map(item => clean(item));
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value)
      .filter(([name, item]) => !OMIT.has(name) && item !== undefined)
      .map(([name, item]) => [name, clean(item, name)]));
  }
  if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Invalid numeric value');
  return key === 'load' && typeof value === 'number' ? String(value) : value;
}

function measurement(value: any) {
  if (value === '' || value === null || value === undefined) return null;
  if (typeof value === 'boolean') throw new Error('Invalid measurement');
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error('Invalid measurement');
  return number;
}

function nonNegative(value: any, label: string, numericText = false) {
  if (value === '' || value === null || value === undefined) return;
  const parsed = Number(value);
  // Loads may contain valid non-numeric descriptions such as "bodyweight".
  if (!Number.isFinite(parsed)) {
    if (numericText) return;
    throw new Error(`${label} must be a valid number`);
  }
  if (parsed < 0) throw new Error(`${label} cannot be negative`);
}

function validatePlanNumbers(data: any) {
  const plans = data?.plan?.plans ?? data?.plans;
  if (!Array.isArray(plans)) return;
  plans.forEach((plan: any) => {
    nonNegative(plan?.duration?.value, 'Duration');
    const sets = plan?.set ?? plan?.sets;
    if (!Array.isArray(sets)) return;
    sets.forEach((set: any) => {
      nonNegative(set?.repetitions, 'Repetitions');
      nonNegative(set?.load, 'Load', true);
    });
  });
}

function tests(rows: any, preserveText = false) {
  if (!Array.isArray(rows)) throw new Error('Invalid assessment tests');
  return rows.map(row => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      throw new Error('Invalid assessment test');
    }
    const result: Record<string, any> = {};
    if ('testName' in row || 'name' in row) result.testName = row.testName ?? row.name ?? '';
    if ('unitName' in row || 'unit' in row) result.unitName = row.unitName ?? row.unit ?? '';
    if ('comments' in row || 'details' in row) result.comments = row.comments ?? row.details ?? '';
    const notes: string[] = [];
    for (const name of ['value', 'left', 'right']) {
      if (Object.prototype.hasOwnProperty.call(row, name)) {
        if (preserveText && typeof row[name] === 'string' && row[name].trim() && !Number.isFinite(Number(row[name]))) {
          notes.push(`${name}: ${row[name].trim()}`);
          result[name] = null;
        } else {
          result[name] = measurement(row[name]);
        }
      }
    }
    if (notes.length) result.comments = [result.comments, ...notes].filter(Boolean).join('; ');
    return result;
  });
}

const has = (object: any, name: string) => Object.prototype.hasOwnProperty.call(object ?? {}, name);
const text = (value: any): string => (value === null || value === undefined ? '' : String(value));
const numberOrNull = (value: any): number | null => {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error('Recommendation numbers must be valid numbers');
  return parsed;
};
const goalRows = (rows: any): { goal: string; targetDate: string }[] =>
  (Array.isArray(rows) ? rows : []).map((row: any) => ({
    goal: text(row?.goal),
    targetDate: text(row?.targetDate),
  }));

/**
 * First assessment payload: the dashboard field set (see schemas/form-schemas.ts).
 * Objective results (value, left, right) stay as text so Positive/Negative can be saved.
 */
function firstAssessmentPayload(data: any) {
  const result: Record<string, any> = {};

  if (has(data, 'clinicalDetails')) {
    result.clinicalDetails = {
      chiefComplaints: text(data.clinicalDetails?.chiefComplaints),
      clientHistory: text(data.clinicalDetails?.clientHistory),
      nprs: text(data.clinicalDetails?.nprs),
    };
  }
  if (has(data, 'subjectiveAssessment')) {
    result.subjectiveAssessment = { assessment: text(data.subjectiveAssessment?.assessment) };
  }
  if (has(data, 'objectiveAssessment')) {
    const rows = Array.isArray(data.objectiveAssessment?.tests) ? data.objectiveAssessment.tests : [];
    result.objectiveAssessment = {
      tests: rows.map((row: any) => ({
        testName: text(row?.testName),
        unitName: text(row?.unitName),
        value: text(row?.value),
        left: text(row?.left),
        right: text(row?.right),
        dataType: text(row?.dataType),
        comments: text(row?.comments),
      })),
    };
  }
  if (has(data, 'patientGoals')) {
    result.patientGoals = {
      shortTermGoals: goalRows(data.patientGoals?.shortTermGoals),
      longTermGoals: goalRows(data.patientGoals?.longTermGoals),
    };
  }
  if (has(data, 'provisionalDiagnosis')) {
    result.provisionalDiagnosis = { diagnosis: text(data.provisionalDiagnosis?.diagnosis) };
  }
  if (has(data, 'recommendations')) {
    result.recommendations = (Array.isArray(data.recommendations) ? data.recommendations : []).map((row: any) => ({
      sessionType: text(row?.sessionType),
      frequency: numberOrNull(row?.frequency),
      sessionCount: numberOrNull(row?.sessionCount),
    }));
  }
  if (has(data, 'advice')) {
    result.advice = { advice: text(data.advice?.advice) };
  }
  if (has(data, 'doctorsNote')) {
    result.doctorsNote = text(data.doctorsNote);
  }
  return result;
}

export function buildReportPayload(formKey: string, form: any): any {
  if (!['assessment', 'firstAssessment', 'snc', 'physio'].includes(formKey)) {
    throw new Error('Unsupported form type');
  }
  if (!form || typeof form !== 'object' || Array.isArray(form)) throw new Error('Invalid form');
  const data = clean(form);
  if (formKey === 'firstAssessment') return { firstAssessment: firstAssessmentPayload(data) };
  validatePlanNumbers(data);
  if (data.objectiveAssessment?.tests) data.objectiveAssessment.tests = tests(data.objectiveAssessment.tests);
  if (data.tests) data.tests = tests(data.tests);
  if (data.rpe && Object.prototype.hasOwnProperty.call(data.rpe, 'value')) {
    data.rpe.value = measurement(data.rpe.value);
    if (data.rpe.value !== null && (data.rpe.value < 0 || data.rpe.value > 10)) throw new Error('RPE must be between 0 and 10');
  }
  return { [formKey]: data };
}

// One ordered queue per appointment; failures do not block subsequent saves.
const saves = new Map<string, Promise<unknown>>();
export async function queueReportSave<T>(appointmentId: string, save: () => Promise<T>): Promise<T> {
  const previous = saves.get(appointmentId) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(save);
  saves.set(appointmentId, next);
  try { return await next; }
  finally { if (saves.get(appointmentId) === next) saves.delete(appointmentId); }
}
