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

  it('marks a section captured once it has something in it', () => {
    const blank = sectionProgress(schema, undefined, 'firstAssessment');
    expect(blank.every((s) => !s.captured)).toBe(true);
    const form = {
      clinicalDetails: { chiefComplaints: '', clientHistory: '', nprs: '7' },
      objectiveAssessment: { tests: [{ testName: '', unitName: 'cm', value: '', left: '', right: '', dataType: 'Bilateral', comments: '' }] },
      advice: { advice: 'Rest' },
    };
    const byKey = Object.fromEntries(sectionProgress(schema, form, 'firstAssessment').map((s) => [s.key, s]));
    expect(byKey.clinicalDetails.captured).toBe(true);
    expect(byKey.advice.captured).toBe(true);
    // A row with a unit and data type but no test name is not a captured test.
    expect(byKey.objectiveAssessment.captured).toBe(false);
    expect(byKey.doctorsNote.captured).toBe(false);
  });

  it('reads the follow-up form: default blank sets, 0 and 0 duration do not count', () => {
    const followUp = formSchemas.assessment;
    expect(sectionProgress(followUp, formSchemas.assessment, 'assessment').every((s) => !s.captured)).toBe(true);
    const form = {
      plan: { advice: '', plans: [{ exercise: 'Squat', duration: { value: 0, unit: '' }, comments: '', set: [{ repetitions: 8, load: '', unit: '' }, { repetitions: 0, load: '', unit: '' }] }] },
      objectiveAssessment: { tests: [{ testName: 'Phalen', unitName: '', value: '', left: 'Negative', right: 'Negative', dataType: '', comments: '' }] },
      subjectiveAssessment: { assessment: '' },
      rpe: { value: 7 },
    };
    const result = sectionProgress(followUp, form, 'assessment');
    expect(result.map((s) => [s.key, s.captured])).toEqual([
      ['plan', true], ['objectiveAssessment', true], ['subjectiveAssessment', false], ['rpe', true],
    ]);
  });

  it('treats a zero value as a filled number', () => {
    const form = { provisionalDiagnosis: { diagnosis: 'Strain' }, recommendations: [{ sessionType: 'Physio', frequency: 0, sessionCount: null }] };
    const byKey = Object.fromEntries(sectionProgress(schema, form, 'firstAssessment').map((s) => [s.key, s]));
    expect(byKey.recommendations.filled).toBe(2);
  });
});
