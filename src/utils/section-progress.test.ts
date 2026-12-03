import { describe, expect, it } from 'vitest';
import formSchemas from '@/schemas/form-schemas';
import { sectionProgress } from './section-progress';

const schema = formSchemas.firstAssessment;

describe('section progress', () => {
  it('counts blank form as nothing filled in every section', () => {
    const result = sectionProgress(schema, undefined, 'firstAssessment');
    expect(result.map((s) => s.key)).toEqual([
      'clinicalDetails', 'subjectiveAssessment', 'objectiveAssessment', 'patientGoals',
      'provisionalDiagnosis', 'recommendations', 'advice', 'doctorsNote',
    ]);
    expect(result.every((s) => s.filled === 0 && s.total > 0)).toBe(true);
  });

  it('counts filled fields, including each repeated row', () => {
    const form = {
      clinicalDetails: { chiefComplaints: 'Pain', clientHistory: '', nprs: '7' },
      objectiveAssessment: { tests: [
        { testName: 'Phalen', unitName: '', value: '', left: 'Negative', right: 'Negative', dataType: 'B/L : Positive/ Negative', comments: '' },
        { testName: '', unitName: '', value: '', left: '', right: '', dataType: '', comments: '' },
      ] },
    };
    const byKey = Object.fromEntries(sectionProgress(schema, form, 'firstAssessment').map((s) => [s.key, s]));
    expect(byKey.clinicalDetails.filled).toBe(2);
    expect(byKey.objectiveAssessment.fieldsFilled).toBe(4);
    expect(byKey.objectiveAssessment.fieldsTotal).toBe(14);
    expect(byKey.objectiveAssessment.filled).toBe(1);
    expect(byKey.objectiveAssessment.total).toBe(2);
  });

  it('treats a zero value as a filled number', () => {
    const form = { provisionalDiagnosis: { diagnosis: 'Strain' }, recommendations: [{ sessionType: 'Physio', frequency: 0, sessionCount: null }] };
    const byKey = Object.fromEntries(sectionProgress(schema, form, 'firstAssessment').map((s) => [s.key, s]));
    expect(byKey.recommendations.filled).toBe(2);
  });
});
