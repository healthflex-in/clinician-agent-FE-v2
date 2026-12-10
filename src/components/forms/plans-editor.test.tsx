import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { PlansEditor, blankExercise } from './plans-editor';

const hop = { exercise: 'Hop Jump', comments: '', duration: { value: 0, unit: '' },
  set: [{ repetitions: 3, load: '15', unit: 'Kg' }, { repetitions: 3, load: '15', unit: 'Kg' }] };
const squat = { exercise: 'Goblet Squat', comments: 'Upright torso', duration: { value: 30, unit: 'sec' },
  set: [{ repetitions: 10, load: '16', unit: 'Kg' }, { repetitions: 10, load: '18', unit: 'Kg' }, { repetitions: 8, load: '20', unit: 'Kg' }] };

const setup = (plan: any, { ai = new Set<string>(), appointmentId = 'appt1' } = {}) => {
  const onChange = vi.fn();
  const view = render(
    <MemoryRouter initialEntries={[`/assessment/p1/${appointmentId}`]}>
      <Routes><Route path="/:formKey/:patientId/:appointmentId" element={<PlansEditor value={plan} llmUpdatedFields={ai} onChange={onChange} />} /></Routes>
    </MemoryRouter>,
  );
  return { onChange, ...view };
};

describe('Plans editor', () => {
  it('starts a blank plan with one exercise and two blank sets', () => {
    setup({ advice: '', plans: [] });
    expect(screen.getAllByRole('region', { name: /^Exercise \d/ })).toHaveLength(1);
    expect(screen.getByText('Set 1')).toBeInTheDocument();
    expect(screen.getByText('Set 2')).toBeInTheDocument();
    expect(screen.queryByText('Set 3')).not.toBeInTheDocument();
  });

  it('shows as many sets as the doctor mentioned', () => {
    setup({ advice: '', plans: [squat] });
    expect(screen.getByText('Set 3')).toBeInTheDocument();
    expect(screen.getByLabelText('Set 3 repetitions')).toHaveValue(8);
    expect(screen.getByLabelText('Set 2 load')).toHaveValue('18');
  });

  it('shows each exercise with its duration, comments and sets', () => {
    setup({ advice: 'Control landing', plans: [hop, squat] });
    expect(screen.getByLabelText('Advice')).toHaveValue('Control landing');
    expect(screen.getByLabelText('Exercise 2 name')).toHaveValue('Goblet Squat');
    expect(screen.getByLabelText('Exercise 2 duration')).toHaveValue(30);
    expect(screen.getByLabelText('Exercise 2 duration unit')).toHaveValue('sec');
    expect(screen.getByLabelText('Exercise 2 comments')).toHaveValue('Upright torso');
  });

  it('edits one field at a time, so a typed change clears that field\'s AI highlight', () => {
    const { onChange } = setup({ advice: '', plans: [hop] });
    fireEvent.change(screen.getByLabelText('Exercise 1 name'), { target: { value: 'Hop Jumps' } });
    expect(onChange).toHaveBeenLastCalledWith('plan.plans.0.exercise', 'Hop Jumps');
    fireEvent.change(screen.getByLabelText('Set 2 load'), { target: { value: '17.5' } });
    expect(onChange).toHaveBeenLastCalledWith('plan.plans.0.set.1.load', '17.5');
    fireEvent.change(screen.getByLabelText('Exercise 1 duration'), { target: { value: '45' } });
    expect(onChange).toHaveBeenLastCalledWith('plan.plans.0.duration.value', 45);
    fireEvent.change(screen.getByLabelText('Advice'), { target: { value: 'Rest' } });
    expect(onChange).toHaveBeenLastCalledWith('plan.advice', 'Rest');
  });

  it('keeps comments as free multi-line text, left aligned', () => {
    const { onChange } = setup({ advice: '', plans: [hop] });
    const comments = screen.getByLabelText('Exercise 1 comments');
    expect(comments.tagName).toBe('TEXTAREA');
    expect(comments.className).toContain('text-left');
    expect(comments.className).not.toContain('text-right');
    fireEvent.change(comments, { target: { value: 'Land softly.\nKeep the trunk still, then rest 60 seconds between sets.' } });
    expect(onChange).toHaveBeenLastCalledWith('plan.plans.0.comments', 'Land softly.\nKeep the trunk still, then rest 60 seconds between sets.');
  });

  it('writes a default row together with the rest of the list when it is first edited', () => {
    const { onChange } = setup({ advice: '', plans: [] });
    fireEvent.change(screen.getByLabelText('Set 2 repetitions'), { target: { value: '12' } });
    const plans = onChange.mock.calls.at(-1)![1];
    expect(onChange.mock.calls.at(-1)![0]).toBe('plan.plans');
    expect(plans).toHaveLength(1);
    expect(plans[0].set).toHaveLength(2);
    expect(plans[0].set[1].repetitions).toBe(12);
    expect(plans[0].set[0].repetitions).toBe(0);
  });

  it('adds an exercise with two blank sets, and a set to one exercise', () => {
    const { onChange } = setup({ advice: '', plans: [hop] });
    fireEvent.click(screen.getByRole('button', { name: '+ Add Exercise' }));
    let plans = onChange.mock.calls.at(-1)![1];
    expect(plans).toHaveLength(2);
    expect(plans[0].exercise).toBe('Hop Jump');
    expect(plans[1].set).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Add set to exercise 1' }));
    plans = onChange.mock.calls.at(-1)![1];
    expect(plans[0].set).toHaveLength(3);
  });

  it('deletes an exercise, and clears the last one instead of leaving none', () => {
    const { onChange, unmount } = setup({ advice: '', plans: [hop, squat] });
    fireEvent.click(screen.getByRole('button', { name: 'Delete exercise 1' }));
    expect(onChange.mock.calls.at(-1)![1].map((item: any) => item.exercise)).toEqual(['Goblet Squat']);
    unmount();
    const single = setup({ advice: '', plans: [hop] });
    fireEvent.click(screen.getByRole('button', { name: 'Delete exercise 1' }));
    expect(single.onChange.mock.calls.at(-1)![1]).toEqual([blankExercise()]);
  });

  it('deletes a set, but keeps at least one', () => {
    const { onChange } = setup({ advice: '', plans: [squat] });
    fireEvent.click(screen.getByRole('button', { name: 'Delete set 2' }));
    expect(onChange.mock.calls.at(-1)![1][0].set.map((set: any) => set.repetitions)).toEqual([10, 8]);
    const only = setup({ advice: '', plans: [{ ...hop, set: [hop.set[0]] }] });
    expect(within(only.container).getByRole('button', { name: 'Delete set 1' })).toBeDisabled();
  });

  it('hides and shows an exercise\'s details', () => {
    setup({ advice: '', plans: [hop] });
    fireEvent.click(screen.getByRole('button', { name: 'Hide exercise 1' }));
    expect(screen.queryByLabelText('Set 1 repetitions')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Exercise 1 name')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show exercise 1' }));
    expect(screen.getByLabelText('Set 1 repetitions')).toBeInTheDocument();
  });

  it('marks fields the AI filled with a light blue wash, never a yellow one', () => {
    setup({ advice: 'Rest', plans: [hop] }, { ai: new Set(['plan.plans.0.exercise', 'plan.plans.0.set.1.load', 'plan.advice']) });
    expect(screen.getByLabelText('Exercise 1 name').className).toContain('bg-stance-steel/[0.07]');
    expect(screen.getByLabelText('Set 2 load').className).toContain('bg-stance-steel/[0.07]');
    expect(screen.getByLabelText('Set 1 load').className).not.toContain('bg-stance-steel/[0.07]');
    expect(screen.getByLabelText('Exercise 1 name').className).not.toContain('neon');
  });

  it('has no copy or paste button', () => {
    setup({ advice: 'Rest', plans: [hop, squat] });
    expect(screen.queryByRole('button', { name: /copy|paste/i })).not.toBeInTheDocument();
    expect(localStorage.getItem('clinicianPlanClipboard')).toBeNull();
  });
});
