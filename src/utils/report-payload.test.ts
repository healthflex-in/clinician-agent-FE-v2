import { describe, expect, it } from 'vitest';
import formSchemas from '@/schemas/form-schemas';
import { buildReportPayload } from './report-payload';

// Field names the dashboard API accepts for AgentFirstAssessmentInput (schema.graphql).
const API_FIELDS = {
  root: ['clinicalDetails', 'subjectiveAssessment', 'objectiveAssessment', 'patientGoals',
    'provisionalDiagnosis', 'recommendations', 'advice', 'doctorsNote'],
  clinicalDetails: ['chiefComplaints', 'clientHistory', 'nprs'],
  objectiveTest: ['testName', 'unitName', 'value', 'left', 'right', 'dataType', 'comments', 'objectId'],
  goal: ['goal', 'targetDate'],
  recommendation: ['sessionType', 'frequency', 'sessionCount'],
};

const sortedKeys = (value: object) => Object.keys(value).sort();

describe('first assessment save payload', () => {
  const form = {
    ...formSchemas.firstAssessment,
    clinicalDetails: { chiefComplaints: 'Pain', clientHistory: 'History', nprs: '7' },
    subjectiveAssessment: { assessment: 'Pain: 5/10' },
    objectiveAssessment: { tests: [
      { testName: 'Phalen', unitName: '', value: 88, left: 'Negative', right: 'Negative', dataType: 'B/L : Positive/ Negative', comments: '' },
    ] },
    patientGoals: { shortTermGoals: [{ goal: 'Run', targetDate: '' }], longTermGoals: [] },
    provisionalDiagnosis: { diagnosis: 'Strain' },
    recommendations: [{ sessionType: 'Physio', frequency: 2, sessionCount: 2.4 }],
    advice: { advice: 'Rest' },
    doctorsNote: '',
  };

  it('sends only fields the API accepts, at every level', () => {
    const { firstAssessment } = buildReportPayload('firstAssessment', form);
    expect(sortedKeys(firstAssessment).every((key) => API_FIELDS.root.includes(key))).toBe(true);
    expect(sortedKeys(firstAssessment.clinicalDetails)).toEqual([...API_FIELDS.clinicalDetails].sort());
    expect(sortedKeys(firstAssessment.patientGoals.shortTermGoals[0])).toEqual([...API_FIELDS.goal].sort());
    firstAssessment.objectiveAssessment.tests.forEach((test: object) =>
      // objectId is sent only for catalogue tests, so it is optional here.
      expect(sortedKeys(test).filter((key) => key !== 'objectId')).toEqual(
        API_FIELDS.objectiveTest.filter((key) => key !== 'objectId').sort()));
    firstAssessment.recommendations.forEach((row: object) =>
      expect(sortedKeys(row)).toEqual([...API_FIELDS.recommendation].sort()));
  });

  it('keeps Positive and Negative results as text and sends whole session counts', () => {
    const { firstAssessment } = buildReportPayload('firstAssessment', form);
    expect(firstAssessment.objectiveAssessment.tests[0].value).toBe('88');
    expect(firstAssessment.objectiveAssessment.tests[0].left).toBe('Negative');
    expect(firstAssessment.recommendations[0]).toEqual({ sessionType: 'Physio', frequency: 2, sessionCount: 2 });
  });
});

// Field names the dashboard API accepts for AgentAssessmentInput (assessment.graphql, physio.graphql).
const FOLLOW_UP_FIELDS = {
  root: ['plan', 'subjectiveAssessment', 'objectiveAssessment', 'rpe'],
  plan: ['advice', 'plans'],
  planRow: ['exercise', 'comments', 'set', 'duration'],
  set: ['repetitions', 'load', 'unit'],
  duration: ['value', 'unit'],
};

describe('follow-up assessment payload', () => {
  const form = {
    ...formSchemas.assessment,
    plan: {
      advice: 'Rest the knee',
      plans: [{
        exercise: 'Goblet squat', comments: 'Slow', duration: { value: 5, unit: 'minutes' },
        set: [{ repetitions: 10, load: '16', unit: 'kg' }, { repetitions: 10, load: 16, unit: 'kg' }],
      }, { exercise: '', comments: '', duration: { value: 0, unit: '' }, set: [{ repetitions: 0, load: '', unit: '' }] }],
    },
    objectiveAssessment: { tests: [
      { objectId: 'abc', testName: 'SLUMP Test', unitName: '', value: '', left: 'Negative', right: 'negative', dataType: 'B/L : Positive/ Negative', comments: '' },
      { objectId: 'def', testName: 'Hip External Rotation Range', unitName: 'degrees', value: '', left: '40', right: 45, dataType: 'Bilateral', comments: '' },
      { objectId: 'ghi', testName: 'Lumbar Flexion Range', unitName: 'cm', value: '12', left: '', right: '', dataType: 'Unilateral', comments: 'Stiff' },
      { testName: 'Custom test', unitName: '', value: '', left: 'Positive', right: '', dataType: 'Positive / Negative', comments: '' },
      { testName: 'Balance', unitName: '', value: '', left: 'wobbly', right: '8', dataType: '', comments: 'Eyes closed' },
      { testName: '', unitName: '', value: '', left: '', right: '', dataType: '', comments: '' },
    ] },
    subjectiveAssessment: { assessment: 'Better' },
    rpe: { value: 7 },
  };
  const { assessment } = buildReportPayload('assessment', form);

  it('sends only the fields the dashboard accepts, at every level', () => {
    expect(sortedKeys(assessment)).toEqual([...FOLLOW_UP_FIELDS.root].sort());
    expect(sortedKeys(assessment.plan)).toEqual([...FOLLOW_UP_FIELDS.plan].sort());
    assessment.plan.plans.forEach((row: any) => {
      expect(sortedKeys(row)).toEqual([...FOLLOW_UP_FIELDS.planRow].sort());
      expect(sortedKeys(row.duration)).toEqual([...FOLLOW_UP_FIELDS.duration].sort());
      row.set.forEach((set: object) => expect(sortedKeys(set)).toEqual([...FOLLOW_UP_FIELDS.set].sort()));
    });
  });

  it('keeps plan rows with whole numbers and string loads, and drops blank rows', () => {
    expect(assessment.plan.plans).toHaveLength(1);
    expect(assessment.plan.plans[0].set).toEqual([
      { repetitions: 10, load: '16', unit: 'kg' }, { repetitions: 10, load: '16', unit: 'kg' },
    ]);
    expect(assessment.plan.plans[0].duration).toEqual({ value: 5, unit: 'minutes' });
  });

  it('does not save the blank sets the form starts with', () => {
    const { assessment: saved } = buildReportPayload('assessment', {
      plan: { advice: '', plans: [{
        exercise: 'Bike warm-up', comments: '', duration: { value: 5, unit: 'min' },
        set: [{ repetitions: 0, load: '', unit: '' }, { repetitions: 0, load: '', unit: '' }],
      }, {
        exercise: 'Squat', comments: '', duration: { value: 0, unit: '' },
        set: [{ repetitions: 8, load: '', unit: '' }, { repetitions: 0, load: '', unit: '' }, { repetitions: 0, load: 'red band', unit: '' }],
      }] },
    });
    expect(saved.plan.plans[0].set).toEqual([]);
    expect(saved.plan.plans[1].set).toEqual([
      { repetitions: 8, load: '', unit: '' }, { repetitions: 0, load: 'red band', unit: '' },
    ]);
  });

  it('wraps the objective rows in a one-group array', () => {
    expect(Array.isArray(assessment.objectiveAssessment)).toBe(true);
    expect(assessment.objectiveAssessment).toHaveLength(1);
    expect(assessment.objectiveAssessment[0].tests).toHaveLength(5);
  });

  it('moves a Positive or Negative result into the dashboard result fields, not the number boxes', () => {
    const slump = assessment.objectiveAssessment[0].tests[0];
    expect(slump).toMatchObject({ objectId: 'abc', leftPositiveNegative: 'NEGATIVE', rightPositiveNegative: 'NEGATIVE' });
    expect(slump).not.toHaveProperty('left');
    expect(slump).not.toHaveProperty('right');
  });

  it('sends measurements as numbers, and a Unilateral measurement in value', () => {
    const [, hip, lumbar] = assessment.objectiveAssessment[0].tests;
    expect(hip).toMatchObject({ left: 40, right: 45 });
    expect(lumbar).toMatchObject({ value: 12, comments: 'Stiff' });
    expect(lumbar).not.toHaveProperty('left');
  });

  it('uses the single result field for a Positive / Negative test', () => {
    const custom = assessment.objectiveAssessment[0].tests[3];
    expect(custom).toMatchObject({ positiveNegative: 'POSITIVE' });
    expect(custom).not.toHaveProperty('leftPositiveNegative');
  });

  it('keeps unreadable text in the comments instead of failing the save', () => {
    const balance = assessment.objectiveAssessment[0].tests[4];
    expect(balance.comments).toBe('Eyes closed; left: wobbly');
    expect(balance).toMatchObject({ right: 8 });
    expect(balance).not.toHaveProperty('left');
  });

  it('sends RPE as a whole number and rejects values outside 0 to 10', () => {
    expect(assessment.rpe).toEqual({ value: 7 });
    expect(() => buildReportPayload('assessment', { ...form, rpe: { value: 11 } })).toThrow('RPE');
    expect(buildReportPayload('assessment', { ...form, rpe: { value: '' } }).assessment).not.toHaveProperty('rpe');
  });

  it('no longer supports the standalone snc and physio forms', () => {
    expect(() => buildReportPayload('snc', {})).toThrow('Unsupported form type');
    expect(() => buildReportPayload('physio', {})).toThrow('Unsupported form type');
  });
});
