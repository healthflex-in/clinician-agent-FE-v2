import React from 'react';

import { SECTION_LABELS } from '@/constants';
import { SectionProgress } from '@/utils/section-progress';
import { SECTION_OPEN_EVENT } from './form-section-card';

type FormProgressProps = {
  sections: SectionProgress[];
};

const SHORT_LABELS: Record<string, string> = {
  plan: 'Plan',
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

/**
 * Progress through the form as a track. A dot sits on the section being filled and
 * moves forward as sections complete. Tapping a stop opens that section and scrolls to it.
 */
export const FormProgress: React.FC<FormProgressProps> = ({ sections }) => {
  const filled = sections.reduce((count, section) => count + section.fieldsFilled, 0);
  const total = sections.reduce((count, section) => count + section.fieldsTotal, 0);
  const percent = total ? Math.round((filled / total) * 100) : 0;

  // The dot rests on the first section that is not complete yet.
  const doneCount = sections.findIndex((section) => !(section.total > 0 && section.filled === section.total));
  const current = doneCount === -1 ? Math.max(sections.length - 1, 0) : doneCount;
  const stops = Math.max(sections.length, 1);
  const dotLeft = ((current + 0.5) / stops) * 100;

  const jumpTo = (key: string) => {
    window.dispatchEvent(new CustomEvent(SECTION_OPEN_EVENT, { detail: key }));
    requestAnimationFrame(() => {
      document
        .getElementById(`form-section-${key}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <nav aria-label="Form progress" className="space-y-3">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-semibold text-stance-steel">Form progress</span>
        <span className="text-xs font-medium tabular-nums text-stance-steel/60">{percent}% filled</span>
      </div>

      <div className="relative pt-2">
        {/* Track: the line, the completed stretch, and the moving dot */}
        <div className="absolute left-0 right-0 top-[15px] h-0.5 rounded-full bg-stance-steel/10" aria-hidden="true" />
        <div
          className="absolute left-0 top-[15px] h-0.5 rounded-full bg-stance-steel transition-[width] duration-700 ease-out motion-reduce:transition-none"
          style={{ width: `${(current / stops) * 100}%` }}
          aria-hidden="true"
        />
        <div
          className="absolute top-[9px] h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-stance-neon ring-4 ring-stance-neon/30 transition-[left] duration-700 ease-out motion-reduce:transition-none"
          style={{ left: `${dotLeft}%` }}
          aria-hidden="true"
        />

        <ol className="relative flex">
          {sections.map((section) => {
            const label = SHORT_LABELS[section.key] ?? SECTION_LABELS[section.key] ?? section.key;
            const complete = section.total > 0 && section.filled === section.total;
            const started = section.filled > 0;
            const countText = `${section.filled}/${section.total}`;
            return (
              <li key={section.key} className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => jumpTo(section.key)}
                  aria-label={`${SECTION_LABELS[section.key] ?? label}, ${countText}`}
                  className="flex w-full flex-col items-center gap-1.5 rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stance-steel/40"
                >
                  <span
                    className={`block h-2.5 w-2.5 rounded-full border-2 transition-colors ${
                      complete
                        ? 'border-stance-steel bg-stance-steel'
                        : started
                        ? 'border-stance-steel bg-white'
                        : 'border-stance-steel/25 bg-white'
                    }`}
                  />
                  <span
                    className={`w-full truncate text-center text-[10px] font-semibold leading-none ${
                      complete || started ? 'text-stance-steel' : 'text-stance-steel/50'
                    }`}
                  >
                    {label}
                  </span>
                  <span className="text-[10px] tabular-nums leading-none text-stance-steel/55">{countText}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
};

export default FormProgress;
