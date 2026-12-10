import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import { ProgressRibbon } from './progress-ribbon';
import { SECTION_OPEN_EVENT } from './form-section-card';
import type { SectionProgress } from '@/utils/section-progress';

const section = (key: string, captured: boolean): SectionProgress =>
  ({ key, captured, filled: captured ? 1 : 0, total: 1, fieldsFilled: captured ? 1 : 0, fieldsTotal: 1 });

const followUp = [section('plan', true), section('objectiveAssessment', false), section('subjectiveAssessment', false), section('rpe', false)];
const first = ['clinicalDetails', 'subjectiveAssessment', 'objectiveAssessment', 'patientGoals', 'provisionalDiagnosis', 'recommendations', 'advice', 'doctorsNote']
  .map((key, index) => section(key, index < 2));

describe('progress ribbon', () => {
  it('shows one segment per section with its label, the next one to fill, and the count', () => {
    render(<ProgressRibbon sections={followUp} />);
    expect(screen.getAllByRole('button')).toHaveLength(4);
    ['Plans', 'Objective', 'Subjective', 'RPE'].forEach((label) => expect(screen.getByText(label, { selector: 'span' })).toBeInTheDocument());
    expect(screen.getByText('1 of 4 filled')).toBeInTheDocument();
    expect(screen.getByText(/^Next:/)).toHaveTextContent('Next: Objective');
  });

  it('marks the filled and the next sections for assistive technology', () => {
    render(<ProgressRibbon sections={followUp} />);
    expect(screen.getByRole('button', { name: 'Plans, filled' })).toBeInTheDocument();
    const objective = screen.getByRole('button', { name: 'Objective Assessments, empty' });
    expect(objective).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('button', { name: 'RPE, empty' })).not.toHaveAttribute('aria-current');
  });

  it('draws a filled segment and the start of the next one in the same navy as the header', () => {
    const { container } = render(<ProgressRibbon sections={followUp} />);
    const bars = container.querySelectorAll('ol li button > span:first-child > span');
    expect(bars[0].className).toContain('bg-stance-steel');
    expect(bars[0].className).not.toContain('bg-stance-neon');
    expect(bars[1].className).toContain('w-2/5');
    expect(bars[1].className).toContain('bg-stance-steel');
    expect(bars[1].className).not.toContain('bg-stance-steel/');
    expect(bars[2].className).toContain('w-0');
  });

  it('drops the segment labels once there are too many to fit, and still names the next section', () => {
    render(<ProgressRibbon sections={first} />);
    expect(screen.getAllByRole('button')).toHaveLength(8);
    expect(screen.queryByText('Diagnosis', { selector: 'span' })).not.toBeInTheDocument();
    expect(screen.getByText(/^Next:/)).toHaveTextContent('Next: Objective');
    expect(screen.getByText('2 of 8 filled')).toBeInTheDocument();
  });

  it('says so when every section is filled', () => {
    render(<ProgressRibbon sections={followUp.map((s) => ({ ...s, captured: true }))} />);
    expect(screen.getByText('All sections filled')).toBeInTheDocument();
    expect(screen.queryByText(/^Next:/)).not.toBeInTheDocument();
    expect(screen.getByText('4 of 4 filled')).toBeInTheDocument();
  });

  it('opens and scrolls to a section when its segment is tapped', () => {
    const opened = vi.fn();
    window.addEventListener(SECTION_OPEN_EVENT, (event) => opened((event as CustomEvent).detail));
    const target = document.createElement('div');
    target.id = 'form-section-rpe';
    target.scrollIntoView = vi.fn();
    document.body.appendChild(target);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });
    render(<ProgressRibbon sections={followUp} />);
    fireEvent.click(screen.getByRole('button', { name: 'RPE, empty' }));
    expect(opened).toHaveBeenCalledWith('rpe');
    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
  });

  it('renders nothing for a form with no sections', () => {
    const { container } = render(<ProgressRibbon sections={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
