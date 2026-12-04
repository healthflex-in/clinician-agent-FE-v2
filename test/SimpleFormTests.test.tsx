/** Current renderer integration tests for the follow-up form (plan rows and objective rows).
 * Audio lifecycle is covered by use-web-socket/use-voice-recorder source tests.
 */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import FormRenderer from '../src/components/forms/form-renderer';
import formSchemas from '../src/schemas/form-schemas';
import { readFileSync } from 'node:fs';

const followUp = {
  plan: {
    advice: '',
    plans: [{ exercise: 'Squats', duration: { value: 0, unit: '' }, comments: '', set: [{ repetitions: 10, load: '20', unit: 'kg' }] }],
  },
  objectiveAssessment: {
    tests: [{ testName: 'Hip External Rotation Range', unitName: 'degrees', value: '', dataType: 'Bilateral', left: '40', right: '45', comments: '' }],
  },
  subjectiveAssessment: { assessment: '' },
  rpe: { value: 0 },
};
const base = { isWebSocketConnected: true, recordingMode: 'idle' as const, autoSubmitOnLLMUpdate: false };
const renderFollowUp = (onChange = vi.fn()) =>
  render(<FormRenderer {...base} schema={formSchemas.assessment} formData={followUp} formKey="assessment" onChange={onChange} />);
const openObjective = () => fireEvent.click(screen.getByText('Objective Assessments'));

describe('Follow-up renderer', () => {
  it('shows the dashboard sections in order, with the plan open first', () => {
    renderFollowUp();
    const titles = ['Plans', 'Objective Assessments', 'Subjective Assessment', 'RPE'].map((title) => screen.getAllByText(title)[0]);
    titles.slice(1).forEach((node, index) =>
      expect(titles[index].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
    expect(screen.getByDisplayValue('Squats')).toBeInTheDocument();
  });

  it('renders existing exercise data and forwards manual edits', () => {
    const onChange = vi.fn();
    renderFollowUp(onChange);
    fireEvent.change(screen.getByLabelText('Exercise 1 name'), { target: { value: 'Lunges' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({
      plan: expect.objectContaining({ plans: expect.arrayContaining([expect.objectContaining({ exercise: 'Lunges' })]) }),
    }));
  });

  it('adds an exercise without overwriting an existing one', () => {
    const onChange = vi.fn();
    renderFollowUp(onChange);
    fireEvent.click(screen.getByRole('button', { name: '+ Add Exercise' }));
    expect(screen.getAllByRole('region', { name: /^Exercise \d/ })).toHaveLength(2);
    expect(screen.getByDisplayValue('Squats')).toBeInTheDocument();
    expect(onChange.mock.calls.at(-1)?.[0].plan.plans).toHaveLength(2);
  });

  it('renders objective measurements and forwards edits', () => {
    const onChange = vi.fn();
    renderFollowUp(onChange);
    openObjective();
    expect(screen.getByDisplayValue('40')).toBeInTheDocument();
    expect(screen.getByDisplayValue('45')).toBeInTheDocument();
    fireEvent.change(screen.getAllByPlaceholderText(/enter comments/i).at(-1)!, { target: { value: 'Improving' } });
    expect(onChange.mock.calls.at(-1)?.[0].objectiveAssessment.tests[0].comments).toBe('Improving');
  });

  it('shows an objective comment as a single line', () => {
    renderFollowUp();
    openObjective();
    const comments = screen.getAllByPlaceholderText(/enter comments/i).at(-1)!;
    expect(comments.className).toContain('h-12');
    expect(comments.className).toContain('resize-none');
  });

  it('lays an objective row out as name, unit and value, data type with left and right, then comments', () => {
    renderFollowUp();
    openObjective();
    const wrapper = (placeholder: RegExp) => screen.getAllByPlaceholderText(placeholder)[0].closest('div[class*="col-span"]') as HTMLElement;
    const grid = wrapper(/enter unit/i).parentElement as HTMLElement;
    expect(grid.className).toContain('grid-cols-10');
    expect(wrapper(/enter test name/i).className).toContain('col-span-10');
    expect(wrapper(/enter unit/i).className).toContain('col-span-5');
    expect(wrapper(/enter value/i).className).toContain('col-span-5');
    expect(wrapper(/enter data type/i).className).toContain('col-span-4');
    expect(wrapper(/enter left/i).className).toContain('col-span-3');
    expect(wrapper(/enter right/i).className).toContain('col-span-3');
    expect(wrapper(/enter comments/i).className).toContain('col-span-10');
    // The narrow boxes get tighter padding so their text is not clipped.
    expect(screen.getByPlaceholderText(/enter left/i).className).toContain('px-2');
    expect(screen.getByPlaceholderText(/enter unit/i).className).not.toContain('px-2');
  });

  it('gives every box in a row the same rounding', () => {
    renderFollowUp();
    openObjective();
    const radius = (el: HTMLElement) => el.className.split(' ').filter((c) => c.startsWith('rounded-'));
    const boxes = ['enter test name', 'enter unit', 'enter value', 'enter data type', 'enter left', 'enter right']
      .map((placeholder) => screen.getAllByPlaceholderText(new RegExp(placeholder, 'i'))[0]);
    boxes.push(screen.getAllByPlaceholderText(/enter comments/i).at(-1)!);
    boxes.forEach((box) => expect(radius(box)).toEqual(['rounded-xl']));
  });

  it('keeps the global input default from outranking a component\'s own rounding', () => {
    const css = readFileSync('src/styles/globalStyles.css', 'utf8');
    expect(css).toMatch(/:where\(input\[type='text'\]/);
    expect(css).not.toMatch(/^input\[type='text'\],/m);
  });
});
