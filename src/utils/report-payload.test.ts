import { describe, expect, it } from 'vitest';
import formSchemas from '@/schemas/form-schemas';
import { buildReportPayload } from './report-payload';

// Field names the dashboard API accepts for AgentFirstAssessmentInput (schema.graphql).
const API_FIELDS = {
  root: ['clinicalDetails', 'subjectiveAssessment', 'objectiveAssessment', 'patientGoals',
    'provisionalDiagnosis', 'recommendations', 'advice', 'doctorsNote'],
  clinicalDetails: ['chiefComplaints', 'clientHistory', 'nprs'],
  objectiveTest: ['testName', 'unitName', 'value', 'left', 'right', 'dataType', 'comments', 'objectId',
    'positiveNegative', 'leftPositiveNegative', 'rightPositiveNegative'],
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
    recommendations: [{ sessionType: 'PHYSIOTHERAPY', frequency: 'ONE_TIME', sessionCount: 2.4 }],
    advice: { advice: 'Rest' },
    doctorsNote: '',
  };

  it('sends only fields the API accepts, at every level', () => {
    const { firstAssessment } = buildReportPayload('firstAssessment', form);
    expect(sortedKeys(firstAssessment).every((key) => API_FIELDS.root.includes(key))).toBe(true);
    expect(sortedKeys(firstAssessment.clinicalDetails)).toEqual([...API_FIELDS.clinicalDetails].sort());
    expect(sortedKeys(firstAssessment.patientGoals.shortTermGoals[0])).toEqual([...API_FIELDS.goal].sort());
    const always = ['testName', 'unitName', 'dataType', 'comments'];
    firstAssessment.objectiveAssessment.tests.forEach((test: object) => {
      // objectId, the result fields and the measurements are sent only when they have something in them.
      expect(sortedKeys(test).every((key) => API_FIELDS.objectiveTest.includes(key))).toBe(true);
      expect(always.every((key) => key in test)).toBe(true);
    });
    firstAssessment.recommendations.forEach((row: object) =>
      expect(sortedKeys(row)).toEqual([...API_FIELDS.recommendation].sort()));
  });

  it('moves Positive and Negative results into the result fields and sends whole session counts', () => {
    const { firstAssessment } = buildReportPayload('firstAssessment', form);
    const [phalen] = firstAssessment.objectiveAssessment.tests;
    expect(phalen.value).toBe('88');
    expect(phalen).toMatchObject({ leftPositiveNegative: 'NEGATIVE', rightPositiveNegative: 'NEGATIVE' });
    expect('left' in phalen || 'right' in phalen).toBe(false);
    expect(firstAssessment.recommendations[0]).toEqual({ sessionType: 'PHYSIOTHERAPY', frequency: 'ONE_TIME', sessionCount: 2 });
  });

  describe('Positive/Negative results of a First Assessment test', () => {
    const tests = (rows: object[]) => buildReportPayload('firstAssessment', {
      objectiveAssessment: { tests: rows },
    }).firstAssessment.objectiveAssessment.tests;
    const bl = 'B/L : Positive/ Negative';

    it('goes in the dashboard result fields, one per side, and not also as text', () => {
      const [belly] = tests([{ testName: 'Belly Press', dataType: bl, left: 'Positive', right: 'Negative' }]);
      expect(belly).toMatchObject({ leftPositiveNegative: 'POSITIVE', rightPositiveNegative: 'NEGATIVE' });
      expect('left' in belly || 'right' in belly).toBe(false);
      expect(belly.positiveNegative).toBeUndefined();
    });

    it('ignores case and spaces', () => {
      const [row] = tests([{ testName: 'X', dataType: bl, left: ' negative ', right: 'POSITIVE' }]);
      expect(row).toMatchObject({ leftPositiveNegative: 'NEGATIVE', rightPositiveNegative: 'POSITIVE' });
    });

    it('gives a single-result test one result', () => {
      const [fromValue, fromLeft] = tests([
        { testName: 'A', dataType: 'Positive/Negative', value: 'Positive' },
        { testName: 'B', dataType: 'Positive/Negative', left: 'Negative' },
      ]);
      expect(fromValue.positiveNegative).toBe('POSITIVE');
      expect('value' in fromValue).toBe(false);
      expect(fromValue.leftPositiveNegative).toBeUndefined();
      expect(fromLeft.positiveNegative).toBe('NEGATIVE');
      expect('left' in fromLeft).toBe(false);
    });

    it('leaves a measurement as text and adds no result field', () => {
      const [rom] = tests([{ testName: 'Shoulder External Rotation Range', dataType: 'Bilateral', unitName: 'degrees', left: 102, right: '100' }]);
      expect(rom).toMatchObject({ left: '102', right: '100' });
      expect(Object.keys(rom).filter((key) => key.includes('PositiveNegative') || key === 'positiveNegative')).toEqual([]);
    });

    it('never sends an empty measurement, which the dashboard would read as NaN', () => {
      const [row] = tests([{ testName: 'Grip', dataType: 'Bilateral', value: '', left: '', right: '31' }]);
      expect(row).toMatchObject({ right: '31' });
      expect('value' in row || 'left' in row).toBe(false);
    });

    it('keeps the catalogue id and sends no empty result fields', () => {
      const [row] = tests([{ objectId: 'abc', testName: 'Belly Press', dataType: bl, left: 'Negative', right: '' }]);
      expect(row.objectId).toBe('abc');
      expect(row.leftPositiveNegative).toBe('NEGATIVE');
      expect('rightPositiveNegative' in row).toBe(false);
    });
  });

  it('sends a goal target date only as a date, never as text', () => {
    const goals = (dates: string[]) => buildReportPayload('firstAssessment', {
      patientGoals: { shortTermGoals: dates.map((targetDate) => ({ goal: 'Fix the shoulder', targetDate })), longTermGoals: [] },
    }).firstAssessment.patientGoals.shortTermGoals.map((row: any) => row.targetDate);
    expect(goals(['2027-01-09', '2027-01-09T00:00:00.000Z', '1 month', 'soon', '', '2027-02-30', '3 months']))
      .toEqual(['2027-01-09', '2027-01-09', '', '', '', '', '']);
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
