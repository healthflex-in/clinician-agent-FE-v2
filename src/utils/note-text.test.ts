import { buildNote, exerciseNote, isEmptySection, objectiveTable } from './note-text';

describe('note text', () => {
  it('numbers each set of an exercise', () => {
    const exercise = { exercise: 'Squats', duration: { value: 0, unit: 'Min' }, comments: 'Slow', set: [{ repetitions: 3, load: '15', unit: 'Kg' }, { repetitions: 6, load: '', unit: 'Kg' }] };
    expect(exerciseNote(exercise)).toEqual({
      name: 'Squats',
      detail: 'Slow',
      sets: [{ set: 1, reps: '3', load: '15 Kg' }, { set: 2, reps: '6', load: 'Kg' }],
    });
    expect(exerciseNote({ exercise: '', set: [] })).toBeNull();
  });

  it('puts tests in a table, with degrees as a mark and comments under the name', () => {
    const table = objectiveTable([
      { testName: 'Knee flexion', left: '110', right: '130', unitName: 'degrees', comments: 'pain at end' },
      { testName: "Phalen'S", left: 'Negative', right: 'Negative' },
      { testName: '' },
    ]);
    expect(table?.head).toEqual(['Test', 'Left', 'Right']);
    expect(table?.rows).toEqual([['Knee flexion', '110°', '130°'], ["Phalen'S", 'Negative', 'Negative']]);
    expect(table?.notes).toEqual(['pain at end', '']);
  });

  it('adds a Value column only when a test has a single value', () => {
    const table = objectiveTable([{ testName: 'Grip', value: '30', unitName: 'Kg' }]);
    expect(table?.head).toEqual(['Test', 'Left', 'Right', 'Value']);
    expect(table?.rows[0]).toEqual(['Grip', '', '', '30 Kg']);
  });

  it('builds the follow-up note: Plans (advice and exercises), objective, subjective, RPE', () => {
    const note = buildNote('assessment', { plan: { advice: 'Rest', plans: [{ exercise: 'Bridge', set: [{ repetitions: 10, load: 'Red', unit: '' }] }] }, rpe: { value: 7 } });
    expect(note.map((s) => s.title)).toEqual(['Plans', 'Objective assessment', 'Subjective assessment', 'RPE']);
    expect(note[0].advice).toBe('Rest');
    expect(note[0].exercises?.[0].sets).toEqual([{ set: 1, reps: '10', load: 'Red' }]);
    expect(isEmptySection(note[1])).toBe(true);
    expect(note[3].paragraphs).toEqual(['RPE 7 out of 10']);
  });

  it('keeps Plans empty until something is dictated', () => {
    expect(isEmptySection(buildNote('assessment', { plan: { advice: '', plans: [] } })[0])).toBe(true);
  });

  it('builds first-assessment headings', () => {
    const note = buildNote('firstAssessment', { clinicalDetails: { chiefComplaints: 'Knee pain', nprs: 6 }, recommendations: [{ sessionType: 'Physio', frequency: 2, sessionCount: 6 }] });
    expect(note[0].fields).toEqual([
      { label: 'Chief complaint', value: 'Knee pain' },
      { label: 'Clinical history', value: '' },
      { label: 'NPRS', value: '6 out of 10' },
    ]);
    expect(note.find((s) => s.title === 'Recommendations')?.items).toEqual(['Physio: 2 per week, 6 sessions']);
  });

  it('reads goals and recommendations the backend sends as plain strings', () => {
    const note = buildNote('firstAssessment', {
      patientGoals: { shortTermGoals: ['Reduce pain to 2 out of 10'], longTermGoals: [{ goal: 'Return to lifting', targetDate: '' }] },
      recommendations: ['Physiotherapy twice a week for six sessions'],
    });
    expect(note.find((s) => s.title === 'Goals')?.items).toEqual(['Short-term: Reduce pain to 2 out of 10', 'Long-term: Return to lifting']);
    expect(note.find((s) => s.title === 'Recommendations')?.items).toEqual(['Physiotherapy twice a week for six sessions']);
  });
});
