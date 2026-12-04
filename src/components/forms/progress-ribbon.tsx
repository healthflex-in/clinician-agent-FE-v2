import React from 'react';

import { SECTION_LABELS } from '@/constants';
import { SectionProgress } from '@/utils/section-progress';
import { SECTION_OPEN_EVENT } from './form-section-card';

const SHORT_LABELS: Record<string, string> = {
  plan: 'Plans',
  rpe: 'RPE',
  clinicalDetails: 'Clinical',
  subjectiveAssessment: 'Subjective',
  objectiveAssessment: 'Objective',
  patientGoals: 'Goals',
  provisionalDiagnosis: 'Diagnosis',
  recommendations: 'Plans',
  advice: 'Advice',
  doctorsNote: 'Notes',
};

// Labels fit under their segments up to this many sections; beyond it only the next section is named.
const LABELS_FIT = 5;

const labelOf = (key: string) => SHORT_LABELS[key] ?? SECTION_LABELS[key] ?? key;

/** Open a section and scroll to it. */
export const jumpToSection = (key: string) => {
  window.dispatchEvent(new CustomEvent(SECTION_OPEN_EVENT, { detail: key }));
  requestAnimationFrame(() => {
    document.getElementById(`form-section-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
};

/**
 * One segment per section, inside the dark header: neon once the section has something in it, a short
 * white mark on the next one to fill. Tapping a segment jumps to that section.
 */
export const ProgressRibbon: React.FC<{ sections: SectionProgress[] }> = ({ sections }) => {
  if (!sections.length) return null;
  const filledCount = sections.filter((section) => section.captured).length;
  const nextIndex = sections.findIndex((section) => !section.captured);
  const next = nextIndex === -1 ? null : sections[nextIndex];
  const showLabels = sections.length <= LABELS_FIT;

  return (
    <nav aria-label="Form progress" className="mx-auto w-full max-w-3xl px-4 pb-1 pt-1.5 sm:px-5">
      <ol className="flex gap-1.5">
        {sections.map((section, index) => {
          const isNext = index === nextIndex;
          const label = labelOf(section.key);
          return (
            <li key={section.key} className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => jumpToSection(section.key)}
                aria-label={`${SECTION_LABELS[section.key] ?? label}, ${section.captured ? 'filled' : 'empty'}`}
                aria-current={isNext ? 'step' : undefined}
                className="flex min-h-11 w-full flex-col justify-center gap-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stance-steel/40 touch-manipulation"
              >
                <span className="relative block h-2 overflow-hidden rounded-full bg-stance-steel/10">
                  <span
                    className={`absolute inset-y-0 left-0 rounded-full transition-all duration-500 motion-reduce:transition-none ${
                      section.captured ? 'w-full bg-stance-steel' : isNext ? 'w-2/5 bg-stance-steel' : 'w-0'
                    }`}
                  />
                </span>
                {showLabels && (
                  <span
                    className={`truncate text-center text-xs ${
                      section.captured ? 'font-semibold text-stance-steel' : isNext ? 'font-bold text-stance-steel' : 'font-medium text-stance-steel/45'
                    }`}
                  >
                    {label}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="flex items-center justify-between text-xs text-stance-steel/65" aria-live="polite">
        {next ? (
          <span>Next: <b className="font-semibold text-stance-steel">{labelOf(next.key)}</b></span>
        ) : (
          <b className="font-semibold text-stance-steel">All sections filled</b>
        )}
        <span className="tabular-nums">{filledCount} of {sections.length} filled</span>
      </p>
    </nav>
  );
};

export default ProgressRibbon;
