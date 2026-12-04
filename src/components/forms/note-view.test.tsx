import { render, screen } from '@testing-library/react';
import { NoteView } from './note-view';

describe('NoteView', () => {
  it('shows dictated text as plain text, with no box around it', () => {
    const { rerender } = render(<NoteView formKey="assessment" formData={null} />);
    rerender(<NoteView formKey="assessment" formData={{ subjectiveAssessment: { assessment: 'Neck tightness' } }} />);
    expect(screen.getByText('Neck tightness').className).not.toMatch(/bg-|border/);
  });

  it('shows a hint before anything is dictated', () => {
    render(<NoteView formKey="firstAssessment" formData={null} />);
    expect(screen.getByText(/Tap the mic and speak/)).toBeTruthy();
  });
});

describe('NoteView tables', () => {
  it('shows Plans with Advice and Exercises, and each exercise with numbered sets', () => {
    render(<NoteView formKey="assessment" formData={{ plan: { advice: 'Keep walking', plans: [{ exercise: 'Glute bridge', set: [{ repetitions: 10, load: 'Red band', unit: '' }, { repetitions: 10, load: 'Red band', unit: '' }] }] } }} />);
    expect(screen.getByRole('heading', { name: 'Plans' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Advice' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Exercises' })).toBeTruthy();
    expect(screen.getByText('Glute bridge')).toBeTruthy();
    expect(screen.getByText('Set 1')).toBeTruthy();
    expect(screen.getByText('Set 2')).toBeTruthy();
  });

  it('shows objective tests as table rows', () => {
    render(<NoteView formKey="assessment" formData={{ objectiveAssessment: { tests: [{ testName: 'Hip extension', left: '15', right: '18', unitName: 'degrees' }] } }} />);
    expect(screen.getByRole('columnheader', { name: 'Left' })).toBeTruthy();
    expect(screen.getByText('15°')).toBeTruthy();
    expect(screen.getByText('18°')).toBeTruthy();
  });
});
