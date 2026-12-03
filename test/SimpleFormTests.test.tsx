/** Current renderer integration tests for the follow-up form (plan rows and objective rows).
 * Audio lifecycle is covered by use-web-socket/use-voice-recorder source tests.
 */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import FormRenderer from '../src/components/forms/form-renderer';
import formSchemas from '../src/schemas/form-schemas';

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
    fireEvent.change(screen.getByPlaceholderText(/enter exercise/i), { target: { value: 'Lunges' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({
      plan: expect.objectContaining({ plans: expect.arrayContaining([expect.objectContaining({ exercise: 'Lunges' })]) }),
    }));
  });

  it('adds an exercise row without overwriting an existing row', () => {
    const onChange = vi.fn();
    renderFollowUp(onChange);
    fireEvent.click(screen.getByRole('button', { name: /Add Plan$/i }));
    expect(screen.getAllByPlaceholderText(/enter exercise/i)).toHaveLength(2);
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
});
