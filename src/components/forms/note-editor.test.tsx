import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NoteView } from './note-view';

const type = (label: string, value: string) => {
  const box = screen.getByLabelText(label);
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value } });
};

const followUp = {
  plan: {
    advice: 'Keep walking',
    plans: [
      { exercise: 'Goblet Squat', comments: '', duration: { value: 0, unit: '' }, set: [{ repetitions: 8, load: '10', unit: 'Kg' }, { repetitions: 8, load: '12', unit: 'Kg' }] },
      { exercise: 'Glute Bridges', comments: 'With a red band', duration: { value: 0, unit: '' }, set: [{ repetitions: 10, load: '', unit: '' }] },
    ],
  },
  objectiveAssessment: { tests: [{ testName: 'Hip extension', left: '15', right: '18', unitName: 'degrees', comments: '' }] },
  subjectiveAssessment: { assessment: 'Much better' },
  rpe: { value: 6 },
};

describe('the note stays plain text and can be edited in place', () => {
  it('has no boxes, borders, fills or buttons: it looks like the read-only note', () => {
    const { container } = render(<NoteView formKey="assessment" formData={followUp} onEdit={vi.fn()} />);
    const fields = container.querySelectorAll('input, textarea');
    expect(fields.length).toBeGreaterThan(10);
    fields.forEach((field) => {
      // Only a transparent fill is allowed. No border, ring or coloured background on any field.
      expect(field.className).not.toMatch(/(^|\s)(border|ring|shadow)/);
      expect(field.className).not.toMatch(/bg-(?!transparent)/);
    });
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });

  it('shows the AI-filled values, ready to change', () => {
    render(<NoteView formKey="assessment" formData={followUp} onEdit={vi.fn()} />);
    expect((screen.getByLabelText('Advice') as HTMLTextAreaElement).value).toBe('Keep walking');
    expect((screen.getByLabelText('Exercise 1 name') as HTMLInputElement).value).toBe('Goblet Squat');
    expect((screen.getByLabelText('Exercise 1 set 2 reps') as HTMLInputElement).value).toBe('8');
    expect((screen.getByLabelText('Exercise 1 set 2 load') as HTMLInputElement).value).toBe('12');
    expect((screen.getByLabelText('Exercise 2 note') as HTMLTextAreaElement).value).toBe('With a red band');
    expect((screen.getByLabelText('Test 1 left') as HTMLInputElement).value).toBe('15');
    expect((screen.getByLabelText('RPE') as HTMLInputElement).value).toBe('6');
  });

  it('writes each edit to the right place in the form', () => {
    const onEdit = vi.fn();
    render(<NoteView formKey="assessment" formData={followUp} onEdit={onEdit} />);
    type('Advice', 'Walk twice a day');
    type('Exercise 2 name', 'Glute bridge');
    type('Exercise 1 set 2 load', '14');
    type('Exercise 1 set 2 unit', 'lb');
    type('Test 1 right', '20');
    type('Subjective assessment', 'Pain gone');
    expect(onEdit).toHaveBeenCalledWith('plan.advice', 'Walk twice a day');
    expect(onEdit).toHaveBeenCalledWith('plan.plans.1.exercise', 'Glute bridge');
    expect(onEdit).toHaveBeenCalledWith('plan.plans.0.set.1.load', '14');
    expect(onEdit).toHaveBeenCalledWith('plan.plans.0.set.1.unit', 'lb');
    expect(onEdit).toHaveBeenCalledWith('objectiveAssessment.tests.0.right', '20');
    expect(onEdit).toHaveBeenCalledWith('subjectiveAssessment.assessment', 'Pain gone');
  });

  it('keeps number boxes to whole numbers, so Save never rejects an edit', () => {
    const onEdit = vi.fn();
    render(<NoteView formKey="assessment" formData={followUp} onEdit={onEdit} />);
    type('Exercise 1 set 1 reps', '1a2');
    expect(onEdit).toHaveBeenLastCalledWith('plan.plans.0.set.0.repetitions', 12);
    type('Exercise 1 set 1 reps', '');
    expect(onEdit).toHaveBeenLastCalledWith('plan.plans.0.set.0.repetitions', 0);
    type('RPE', '99');
    expect(onEdit).toHaveBeenLastCalledWith('rpe.value', 10);
    type('RPE', '');
    expect(onEdit).toHaveBeenLastCalledWith('rpe.value', 0);
  });

  it('shows only rows with something in them, but keeps their real position when editing', () => {
    const onEdit = vi.fn();
    const data = {
      plan: {
        advice: '',
        plans: [
          { exercise: '', comments: '', duration: { value: 0, unit: '' }, set: [{ repetitions: 0, load: '', unit: '' }] },
          { exercise: 'Plank', comments: '', duration: { value: 0, unit: '' }, set: [{ repetitions: 0, load: '', unit: '' }, { repetitions: 30, load: '', unit: '' }] },
        ],
      },
      objectiveAssessment: { tests: [{ testName: '', left: '', right: '' }, { testName: 'Grip', left: '30', right: '32' }] },
    };
    render(<NoteView formKey="assessment" formData={data} onEdit={onEdit} />);
    // The blank first exercise, first set and first test are hidden; what is shown keeps its source index.
    expect(screen.queryByLabelText('Exercise 1 name')).toBeNull();
    type('Exercise 2 name', 'Side plank');
    expect(onEdit).toHaveBeenLastCalledWith('plan.plans.1.exercise', 'Side plank');
    type('Exercise 2 set 1 reps', '40');
    expect(onEdit).toHaveBeenLastCalledWith('plan.plans.1.set.1.repetitions', 40);
    type('Test 2 left', '31');
    expect(onEdit).toHaveBeenLastCalledWith('objectiveAssessment.tests.1.left', '31');
  });

  it('shows only the headings on a fresh form: nothing to type into, no grey text, no empty rows', () => {
    const blank = {
      plan: { advice: '', plans: [{ exercise: '', comments: '', duration: { value: 0, unit: '' }, set: [{ repetitions: 0, load: '', unit: '' }, { repetitions: 0, load: '', unit: '' }] }] },
      objectiveAssessment: { tests: [{ testName: '', unitName: '', value: '', dataType: '', left: '', right: '', comments: '' }] },
      subjectiveAssessment: { assessment: '' },
      rpe: { value: 0 },
    };
    const { container } = render(<NoteView formKey="assessment" formData={blank} onEdit={vi.fn()} />);
    expect(container.querySelectorAll('input, textarea')).toHaveLength(0);
    expect(container.querySelectorAll('[placeholder]')).toHaveLength(0);
    expect(container.querySelectorAll('table')).toHaveLength(0);
    for (const heading of ['Plans', 'Objective assessment', 'Subjective assessment', 'RPE']) {
      expect(screen.getByRole('heading', { name: heading })).toBeTruthy();
    }
    expect(screen.queryByText(/Set 1/)).toBeNull();
    expect(screen.queryByText(/out of 10/)).toBeNull();
  });

  it('shows RPE as a single number, nothing else', () => {
    const { container } = render(<NoteView formKey="assessment" formData={followUp} onEdit={vi.fn()} />);
    const rpe = container.querySelector('#form-section-rpe')!;
    expect((rpe.querySelector('input') as HTMLInputElement).value).toBe('6');
    expect(rpe.textContent).toBe('RPE');
  });

  it('keeps a cleared field as an empty line to type into, while the rest of the note has text', () => {
    const onEdit = vi.fn();
    const { rerender } = render(<NoteView formKey="assessment" formData={followUp} onEdit={onEdit} />);
    const box = screen.getByLabelText('Subjective assessment') as HTMLTextAreaElement;
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: '' } });
    expect(onEdit).toHaveBeenLastCalledWith('subjectiveAssessment.assessment', '');
    rerender(<NoteView formKey="assessment" formData={{ ...followUp, subjectiveAssessment: { assessment: '' } }} onEdit={onEdit} />);
    expect(screen.getByLabelText('Subjective assessment')).toBeTruthy();
    fireEvent.blur(screen.getByLabelText('Subjective assessment'));
    expect((screen.getByLabelText('Subjective assessment') as HTMLTextAreaElement).value).toBe('');
  });

  it('deletes a wrong row when its text is cleared: a blank row is no longer shown', () => {
    const { rerender } = render(<NoteView formKey="assessment" formData={followUp} onEdit={vi.fn()} />);
    expect(screen.getByLabelText('Exercise 2 name')).toBeTruthy();
    const cleared = {
      ...followUp,
      plan: { ...followUp.plan, plans: [followUp.plan.plans[0], { exercise: '', comments: '', duration: { value: 0, unit: '' }, set: [{ repetitions: 0, load: '', unit: '' }] }] },
    };
    rerender(<NoteView formKey="assessment" formData={cleared} onEdit={vi.fn()} />);
    expect(screen.queryByLabelText('Exercise 2 name')).toBeNull();
    expect(screen.getByLabelText('Exercise 1 name')).toBeTruthy();
  });

  it('does not lose typed characters while the form echoes the old value back', () => {
    const onEdit = vi.fn();
    const { rerender } = render(<NoteView formKey="assessment" formData={followUp} onEdit={onEdit} />);
    const box = screen.getByLabelText('Subjective assessment') as HTMLTextAreaElement;
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: 'Much better, no pain' } });
    // The form has not caught up yet and still reports the old text.
    rerender(<NoteView formKey="assessment" formData={{ ...followUp }} onEdit={onEdit} />);
    expect(box.value).toBe('Much better, no pain');
    // Once the form echoes the edit and the box loses focus, the box shows the form's value.
    rerender(<NoteView formKey="assessment" formData={{ ...followUp, subjectiveAssessment: { assessment: 'Much better, no pain' } }} onEdit={onEdit} />);
    fireEvent.blur(box);
    expect(box.value).toBe('Much better, no pain');
  });

  it('edits a first assessment, keeping a goal\'s target date and clearing a blank recommendation to null', () => {
    const onEdit = vi.fn();
    const data = {
      clinicalDetails: { chiefComplaints: 'Neck pain', clientHistory: '', nprs: '4' },
      patientGoals: { shortTermGoals: [{ goal: 'Sleep through', targetDate: '2026-12-31' }], longTermGoals: [] },
      recommendations: [{ sessionType: 'PHYSIOTHERAPY', frequency: 'WEEKLY', sessionCount: 6 }],
    };
    render(<NoteView formKey="firstAssessment" formData={data} onEdit={onEdit} />);
    type('Chief complaint', 'Neck and shoulder pain');
    expect(onEdit).toHaveBeenLastCalledWith('clinicalDetails.chiefComplaints', 'Neck and shoulder pain');
    type('Short-term goal 1', 'Sleep eight hours');
    expect(onEdit).toHaveBeenLastCalledWith('patientGoals.shortTermGoals.0', { goal: 'Sleep eight hours', targetDate: '2026-12-31' });
    type('Recommendation 1 sessions', '');
    expect(onEdit).toHaveBeenLastCalledWith('recommendations.0.sessionCount', null);
    type('NPRS', '15');
    expect(onEdit).toHaveBeenLastCalledWith('clinicalDetails.nprs', '10');
  });
});

describe('fields the AI left empty can still be filled in', () => {
  it('lets the clinician type NPRS and a diagnosis once the note has text', () => {
    const onEdit = vi.fn();
    const data = { clinicalDetails: { chiefComplaints: 'Left knee pain', clientHistory: '', nprs: '' }, provisionalDiagnosis: { diagnosis: '' }, advice: { advice: '' }, doctorsNote: '' };
    render(<NoteView formKey="firstAssessment" formData={data} onEdit={onEdit} />);
    type('NPRS', '6');
    expect(onEdit).toHaveBeenLastCalledWith('clinicalDetails.nprs', '6');
    type('Diagnosis', 'ACL reconstruction, anterior knee pain');
    expect(onEdit).toHaveBeenLastCalledWith('provisionalDiagnosis.diagnosis', 'ACL reconstruction, anterior knee pain');
    type('Clinical notes', 'Review in a week');
    expect(onEdit).toHaveBeenLastCalledWith('doctorsNote', 'Review in a week');
  });

  it('shows recommendations as a table of plain text, with no dropdowns', () => {
    const data = { clinicalDetails: { chiefComplaints: 'Knee pain' }, recommendations: [{ sessionType: 'PHYSIOTHERAPY', frequency: 'WEEKLY', sessionCount: 6 }] };
    const { container } = render(<NoteView formKey="firstAssessment" formData={data} onEdit={vi.fn()} />);
    expect(container.querySelectorAll('select')).toHaveLength(0);
    expect((screen.getByLabelText('Recommendation 1 session type') as HTMLInputElement).value).toBe('Physiotherapy');
    expect((screen.getByLabelText('Recommendation 1 frequency') as HTMLInputElement).value).toBe('Weekly');
    expect((screen.getByLabelText('Recommendation 1 sessions') as HTMLInputElement).value).toBe('6');
    expect(screen.getByText('Session type')).toBeTruthy();
    expect(screen.getByText('Frequency')).toBeTruthy();
  });

  it('shows what the AI said as the matching dashboard name', () => {
    const data = { clinicalDetails: { chiefComplaints: 'Knee pain' }, recommendations: [{ sessionType: 'S&C online', frequency: 2, sessionCount: 4 }] };
    render(<NoteView formKey="firstAssessment" formData={data} onEdit={vi.fn()} />);
    expect((screen.getByLabelText('Recommendation 1 session type') as HTMLInputElement).value).toBe('Online 1-on-1 S&C');
    expect((screen.getByLabelText('Recommendation 1 frequency') as HTMLInputElement).value).toBe('Weekly');
  });

  it('matches typed words to the dashboard value when the clinician leaves the box', () => {
    const onEdit = vi.fn();
    const data = { clinicalDetails: { chiefComplaints: 'Knee pain' }, recommendations: [{ sessionType: 'PHYSIOTHERAPY', frequency: 'WEEKLY', sessionCount: 6 }] };
    render(<NoteView formKey="firstAssessment" formData={data} onEdit={onEdit} />);
    const freq = screen.getByLabelText('Recommendation 1 frequency');
    fireEvent.focus(freq);
    fireEvent.change(freq, { target: { value: 'once a month' } });
    expect(onEdit).not.toHaveBeenCalled();
    fireEvent.blur(freq);
    expect(onEdit).toHaveBeenLastCalledWith('recommendations.0.frequency', 'MONTHLY');
    const kind = screen.getByLabelText('Recommendation 1 session type');
    fireEvent.focus(kind);
    fireEvent.change(kind, { target: { value: 'massage' } });
    fireEvent.blur(kind);
    expect(onEdit).toHaveBeenLastCalledWith('recommendations.0.sessionType', 'SPORTS_MASSAGE_THERAPY');
    type('Recommendation 1 sessions', '8');
    expect(onEdit).toHaveBeenLastCalledWith('recommendations.0.sessionCount', 8);
  });

  it('leaves one empty row to add a recommendation to, and defaults it to Weekly', () => {
    const onEdit = vi.fn();
    const data = { clinicalDetails: { chiefComplaints: 'Knee pain' }, recommendations: [{ sessionType: 'PHYSIOTHERAPY', frequency: 'WEEKLY', sessionCount: 6 }] };
    render(<NoteView formKey="firstAssessment" formData={data} onEdit={onEdit} />);
    const box = screen.getByLabelText('Recommendation 2 session type');
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: 'strength and conditioning' } });
    fireEvent.blur(box);
    expect(onEdit).toHaveBeenCalledWith('recommendations.1.sessionType', 'STRENGTH_AND_CONDITIONING');
    expect(onEdit).toHaveBeenCalledWith('recommendations.1.frequency', 'WEEKLY');
  });

  it('uses the default blank row when the AI wrote no recommendation', () => {
    const onEdit = vi.fn();
    const data = { clinicalDetails: { chiefComplaints: 'Knee pain' }, recommendations: [{ sessionType: '', frequency: null, sessionCount: null }] };
    render(<NoteView formKey="firstAssessment" formData={data} onEdit={onEdit} />);
    const box = screen.getByLabelText('Recommendation 1 session type');
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: 'physio' } });
    fireEvent.blur(box);
    expect(onEdit).toHaveBeenCalledWith('recommendations.0.sessionType', 'PHYSIOTHERAPY');
  });

  it('shows nothing to type into on a fresh form', () => {
    const { container } = render(<NoteView formKey="firstAssessment" formData={{}} onEdit={vi.fn()} />);
    expect(container.querySelectorAll('input, textarea')).toHaveLength(0);
  });
});

describe('NoteView without an edit handler', () => {
  it('stays read-only text', () => {
    render(<NoteView formKey="assessment" formData={followUp} />);
    expect(screen.queryByLabelText('Advice')).toBeNull();
    expect(screen.getByText('Keep walking')).toBeTruthy();
  });
});
