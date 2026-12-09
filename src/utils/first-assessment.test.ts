import { describe, expect, it } from 'vitest';
import { assessmentToForm, FIRST_ASSESSMENT_FIELDS, firstAssessmentToForm, hasPersistedAgentChanges, toDashboardFirstAssessment } from './first-assessment';
import { buildReportPayload } from './report-payload';

describe('first assessment round trip', () => {
  it('restores a saved follow-up Agent edit before dashboard records', () => {
    const report = { version: 2, assessment: {
      plan: { advice: 'Updated advice', plans: [{ exercise: 'Squat', set: [{ repetitions: 8 }] }] },
      subjectiveAssessment: { assessment: 'Updated symptom' },
      objectiveAssessment: { tests: [{ testName: 'ROM', right: 130 }] }, rpe: { value: 0 },
    } };
    expect(hasPersistedAgentChanges(report)).toBe(true);
    const form = assessmentToForm(report.assessment);
    expect(form?.plan).toMatchObject({ advice: 'Updated advice', plans: [{ exercise: 'Squat', set: [{ repetitions: 8 }] }] });
    expect(form?.subjectiveAssessment).toEqual({ assessment: 'Updated symptom' });
    // Objective rows are text in the clinician's form, like the first assessment.
    expect(form?.objectiveAssessment.tests[0]).toMatchObject({ testName: 'ROM', right: '130', left: '' });
    expect(form?.rpe).toEqual({ value: 0 });
  });
  it('turns the dashboard result fields back into words and keeps the dropdown id', () => {
    const form = assessmentToForm({
      objectiveAssessment: [{ record: 'r', tests: [
        { objectId: 'abc', testName: 'SLUMP Test', unitName: '', dataType: 'B/L : Positive/ Negative', leftPositiveNegative: 'NEGATIVE', rightPositiveNegative: 'POSITIVE', left: null, right: null, value: null, comments: '' },
        { objectId: 'def', testName: 'Lumbar Flexion Range', unitName: 'cm', dataType: 'Unilateral', value: 12, left: null, right: null, comments: 'Stiff' },
      ] }],
    });
    const [slump, lumbar] = form!.objectiveAssessment.tests;
    expect(slump).toMatchObject({ objectId: 'abc', left: 'Negative', right: 'Positive', value: '' });
    expect(lumbar).toMatchObject({ objectId: 'def', value: '12', unitName: 'cm', dataType: 'Unilateral', comments: 'Stiff' });
  });
  it('saves and reloads a follow-up without changing it', () => {
    const form = assessmentToForm({
      plan: { advice: 'Rest', plans: [{ exercise: 'Squat', comments: '', duration: { value: 5, unit: 'min' }, set: [{ repetitions: 8, load: '20', unit: 'kg' }] }] },
      subjectiveAssessment: { assessment: 'Better' },
      objectiveAssessment: [{ tests: [{ objectId: 'abc', testName: 'SLUMP Test', unitName: '', dataType: 'B/L : Positive/ Negative', leftPositiveNegative: 'NEGATIVE', rightPositiveNegative: 'NEGATIVE', comments: '' }] }],
      rpe: { value: 6 },
    });
    const { assessment } = buildReportPayload('assessment', form);
    expect(assessmentToForm(assessment)).toEqual(form);
  });
  it('uses records only for a newly-created blank Agent draft', () => {
    const blank = { assessment: { plan: { advice: '', plans: [] }, rpe: { value: 0 } } };
    expect(hasPersistedAgentChanges({ ...blank, version: 1, createdAt: 'same', updatedAt: 'same' })).toBe(false);
    expect(hasPersistedAgentChanges({ ...blank, version: 2 })).toBe(true);
  });
  it('preserves the saved API representation through load and serialization', () => {
    const saved = {
      clinicalDetails: { chiefComplaints: 'Pain', clientHistory: 'History', nprs: '7' },
      subjectiveAssessment: { assessment: 'Pain: 5/10' },
      objectiveAssessment: { tests: [
        { objectId: '696a12195d653bf6cbb79a33', testName: 'Belly Press', unitName: '', dataType: 'B/L : Positive/ Negative', leftPositiveNegative: 'POSITIVE', rightPositiveNegative: 'NEGATIVE', comments: '' },
        { testName: 'ROM', unitName: 'degrees', right: '17.5', dataType: 'B/L', comments: '' },
      ] },
      patientGoals: { shortTermGoals: [{ goal: 'Run', targetDate: '2027-01-01' }], longTermGoals: [] },
      provisionalDiagnosis: { diagnosis: 'Lumbar strain' },
      recommendations: [{ sessionType: 'PHYSIOTHERAPY', frequency: 'WEEKLY', sessionCount: 8 }],
      advice: { advice: 'Rest' },
      doctorsNote: '',
    };
    // The same two steps the app takes when it opens a saved First Assessment.
    const form = toDashboardFirstAssessment(firstAssessmentToForm(saved));
    expect(buildReportPayload('firstAssessment', form)).toEqual({ firstAssessment: saved });
  });
  it('opens a report saved before the lists existed: free-text type and a per-week number', () => {
    const form: any = toDashboardFirstAssessment(firstAssessmentToForm({ recommendations: [{ sessionType: 'Physio', frequency: 2, sessionCount: 6 }] }));
    expect(form.recommendations).toEqual([{ sessionType: 'PHYSIOTHERAPY', frequency: 'WEEKLY', sessionCount: 6 }]);
  });
  it('shows a saved First Assessment result as a word, and keeps the catalogue id', () => {
    const form: any = firstAssessmentToForm({ objectiveAssessment: { tests: [
      { objectId: 'abc', testName: 'Belly Press', dataType: 'B/L : Positive/ Negative', leftPositiveNegative: 'POSITIVE', rightPositiveNegative: 'NEGATIVE', comments: '' },
      { testName: 'Grip', dataType: 'Unilateral', value: '31' },
    ] } });
    const [belly, grip] = toDashboardFirstAssessment(form).objectiveAssessment.tests;
    expect(belly).toEqual({ objectId: 'abc', testName: 'Belly Press', value: '', dataType: 'B/L : Positive/ Negative', left: 'Positive', right: 'Negative', comments: '' });
    expect(grip).toMatchObject({ testName: 'Grip', value: '31', left: '', right: '' });
    // Loading twice changes nothing more.
    expect(toDashboardFirstAssessment(toDashboardFirstAssessment(form)).objectiveAssessment.tests).toEqual([belly, grip]);
  });
  it('asks the API for the catalogue id and the result fields of a First Assessment test', () => {
    for (const field of ['objectId', 'positiveNegative', 'leftPositiveNegative', 'rightPositiveNegative']) {
      expect(FIRST_ASSESSMENT_FIELDS).toContain(field);
    }
  });
  it('rejects multiple groups rather than silently discarding one', () => {
    expect(() => firstAssessmentToForm({ objectiveAssessments: [{tests:[]},{tests:[]}] })).toThrow();
  });
});
