import React from 'react';

import { buildNote, isEmptySection } from '@/utils/note-text';
import { FREQUENCY_OPTIONS, SESSION_TYPE_OPTIONS, toFrequency, toSessionType } from '@/utils/recommendation-options';

/** Sets one value by dotted path ("plan.plans.0.exercise"). */
export type EditField = (path: string, value: any) => void;

const asText = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);
const whole = (value: unknown): string => (Number(value) ? String(Number(value)) : '');
const filled = (value: unknown): boolean => asText(value).trim() !== '';

// The note is plain text. These inputs look exactly like the read-only note: no border, no fill, no
// focus ring, no buttons. The clinician just taps the text and edits it; clearing text removes it.
const PLAIN =
  'block resize-none appearance-none bg-transparent p-0 text-[15px] leading-relaxed text-stance-steel/90 ' +
  'placeholder:text-stance-steel/30 focus:outline-none';
const SUB_HEADING = 'text-sm font-semibold text-stance-steel/70';
const TABLE_HEAD = 'pb-1 pr-3 text-left text-xs font-semibold text-stance-steel/55';
const TABLE_ROW = 'border-t border-stance-steel/10';

// A row with nothing in it is not part of the note, so a fresh form shows only the headings. Clearing
// a row's text deletes it, and Save already drops blank rows.
const blankSet = (set: any) => !filled(set?.load) && !filled(set?.unit) && !Number(set?.repetitions);
const blankExercise = (item: any) =>
  !filled(item?.exercise) && !filled(item?.comments) && !Number(item?.duration?.value) && list(item?.set).every(blankSet);
const blankTest = (test: any) => !['testName', 'left', 'right', 'value', 'comments'].some((key) => filled(test?.[key]));
const goalText = (goal: any) => (typeof goal === 'string' ? goal : asText(goal?.goal));
const blankRecommendation = (row: any) =>
  !filled(typeof row === 'string' ? row : row?.sessionType) && !Number(row?.sessionCount);

function shown<T>(items: T[], blank: (item: T) => boolean): [T, number][] {
  return items.map((item, index) => [item, index] as [T, number]).filter(([item]) => !blank(item));
}

/**
 * What the clinician is typing wins while the box has focus, so an incoming value (the form echoing
 * the edit back, or a late AI update) can never move the cursor or drop a character.
 */
function useDraft(value: string, commit: (next: string) => void) {
  const [draft, setDraft] = React.useState(value);
  const focused = React.useRef(false);
  React.useEffect(() => {
    if (!focused.current) setDraft(value);
  }, [value]);
  return {
    value: draft,
    onChange: (next: string) => {
      setDraft(next);
      commit(next);
    },
    onFocus: () => {
      focused.current = true;
    },
    onBlur: () => {
      focused.current = false;
      setDraft(value);
    },
  };
}

// True once the note has any text. A fresh blank form shows only headings; after dictation, a field the
// AI left empty (NPRS, diagnosis...) becomes a tappable line so the clinician can fill it in.
const NoteOpen = React.createContext(false);

type FieldProps = {
  label: string;
  value: unknown;
  onCommit: (next: string) => void;
  placeholder?: string;
  multiline?: boolean;
  /** Whole numbers only, optionally capped, so what Save validates (reps, RPE, pain) is always valid. */
  digits?: boolean;
  max?: number;
  /** Nothing is shown until there is text. Once the box has focus it stays until the clinician leaves it. */
  hideWhenEmpty?: boolean;
  /** Width follows the text, so a number and its unit sit side by side and a long word is never cut off. */
  fit?: boolean;
  className?: string;
};

const Field: React.FC<FieldProps> = ({ label, value, onCommit, placeholder, multiline, digits, max, hideWhenEmpty, fit, className = '' }) => {
  const draft = useDraft(asText(value), onCommit);
  const [active, setActive] = React.useState(false);
  const open = React.useContext(NoteOpen);
  const hint = placeholder ?? (hideWhenEmpty && open ? 'Add' : undefined);
  const area = React.useRef<HTMLTextAreaElement>(null);
  React.useLayoutEffect(() => {
    if (!multiline || !area.current) return;
    area.current.style.height = 'auto';
    area.current.style.height = `${area.current.scrollHeight}px`;
  }, [multiline, draft.value]);

  const change = (raw: string) => {
    if (!digits) return draft.onChange(raw);
    const only = raw.replace(/\D/g, '');
    draft.onChange(max !== undefined && Number(only) > max ? String(max) : only);
  };
  const shared = {
    'aria-label': label,
    placeholder: hint,
    value: draft.value,
    onFocus: () => {
      draft.onFocus();
      setActive(true);
    },
    onBlur: () => {
      draft.onBlur();
      setActive(false);
    },
    // Full width unless the caller gave it a width (a narrow number next to its label).
    className: `${PLAIN} ${fit || /(^|\s)w-/.test(className) ? '' : 'w-full'} ${className}`,
    style: fit ? { width: `${Math.max(draft.value.length, 2) + 1}ch` } : undefined,
  };
  if (hideWhenEmpty && !open && !active && !draft.value) return null;
  return multiline ? (
    <textarea ref={area} rows={1} {...shared} onChange={(event) => change(event.target.value)} className={`${shared.className} overflow-hidden whitespace-pre-wrap`} />
  ) : (
    <input type="text" {...shared} inputMode={digits ? 'numeric' : undefined} onChange={(event) => change(event.target.value)} />
  );
};

// Plain text, like the rest of the note. Whatever is said or typed is matched to the dashboard's list: the
// note shows the list's own name, and that is what gets saved. Nothing to pick from.
const Mapped: React.FC<{ label: string; value: string; options: readonly { value: string; label: string }[]; hint: string; onCommit: (next: string) => void }> = ({ label, value, options, hint, onCommit }) => {
  const shownText = options.find((option) => option.value === value)?.label ?? '';
  const [draft, setDraft] = React.useState(shownText);
  const focused = React.useRef(false);
  React.useEffect(() => {
    if (!focused.current) setDraft(shownText);
  }, [shownText]);
  return (
    <input
      type="text"
      aria-label={label}
      placeholder={hint}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={() => {
        focused.current = false;
        onCommit(draft);
        setDraft(shownText);
      }}
      className={`${PLAIN} w-full`}
    />
  );
};

const Section: React.FC<{ id: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
  <section id={`form-section-${id}`} className="scroll-mt-2">
    <h2 className="text-base font-bold text-stance-steel">{title}</h2>
    <div className="mt-1 space-y-3">{children}</div>
  </section>
);

const Exercise: React.FC<{ index: number; exercise: any; onEdit: EditField }> = ({ index, exercise, onEdit }) => {
  const base = `plan.plans.${index}`;
  const sets = shown(list(exercise?.set), blankSet);
  const duration = Number(exercise?.duration?.value);
  const n = index + 1;
  return (
    <div>
      <Field label={`Exercise ${n} name`} placeholder="Exercise" value={exercise?.exercise} onCommit={(v) => onEdit(`${base}.exercise`, v)} className="font-medium text-stance-steel" />
      {filled(exercise?.comments) && (
        <Field label={`Exercise ${n} note`} multiline value={exercise?.comments} onCommit={(v) => onEdit(`${base}.comments`, v)} className="text-sm text-stance-steel/60" />
      )}
      {duration > 0 && (
        <div className="flex items-baseline gap-1 text-sm text-stance-steel/60">
          <span>Duration</span>
          <Field label={`Exercise ${n} duration`} digits value={whole(exercise?.duration?.value)} onCommit={(v) => onEdit(`${base}.duration.value`, v === '' ? 0 : Number(v))} className="w-8 text-sm text-stance-steel/60" />
          <Field label={`Exercise ${n} duration unit`} value={exercise?.duration?.unit} onCommit={(v) => onEdit(`${base}.duration.unit`, v)} className="w-16 text-sm text-stance-steel/60" />
        </div>
      )}
      {sets.length > 0 && (
        <table className="mt-1 w-full text-[15px]">
          <thead>
            <tr>
              <th className={TABLE_HEAD}>Set</th>
              <th className={TABLE_HEAD}>Reps</th>
              <th className={TABLE_HEAD}>Load</th>
            </tr>
          </thead>
          <tbody>
            {sets.map(([set, j], position) => (
              <tr key={j} className={TABLE_ROW}>
                <td className="whitespace-nowrap py-1 pr-3">Set {position + 1}</td>
                <td className="py-1 pr-3"><Field label={`Exercise ${n} set ${position + 1} reps`} digits value={whole(set?.repetitions)} onCommit={(v) => onEdit(`${base}.set.${j}.repetitions`, v === '' ? 0 : Number(v))} className="w-10 tabular-nums" /></td>
                <td className="py-1 pr-3">
                  <div className="flex gap-1">
                    <Field label={`Exercise ${n} set ${position + 1} load`} value={set?.load} onCommit={(v) => onEdit(`${base}.set.${j}.load`, v)} fit className="tabular-nums" />
                    <Field label={`Exercise ${n} set ${position + 1} unit`} value={set?.unit} onCommit={(v) => onEdit(`${base}.set.${j}.unit`, v)} fit className="tabular-nums" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

const ObjectiveTable: React.FC<{ data: any; onEdit: EditField }> = ({ data, onEdit }) => {
  const tests = shown(list(data?.objectiveAssessment?.tests), blankTest);
  if (!tests.length) return null;
  // A Value column appears only when a test carries a single value, as in the read-only note.
  const showValue = tests.some(([test]) => filled(test?.value));
  const cell = (test: any, i: number, side: 'left' | 'right' | 'value') => (
    <td className="py-1.5 pr-3 tabular-nums">
      <Field label={`Test ${i + 1} ${side}`} value={test?.[side]} onCommit={(v) => onEdit(`objectiveAssessment.tests.${i}.${side}`, v)} className="w-20 tabular-nums" />
    </td>
  );
  return (
    <table className="mt-1 w-full text-[15px]">
      <thead>
        <tr>
          <th className={TABLE_HEAD}>Test</th>
          <th className={TABLE_HEAD}>Left</th>
          <th className={TABLE_HEAD}>Right</th>
          {showValue && <th className={TABLE_HEAD}>Value</th>}
        </tr>
      </thead>
      <tbody>
        {tests.map(([test, i]) => (
          <tr key={i} className={`${TABLE_ROW} align-top`}>
            <td className="py-1.5 pr-3">
              <Field label={`Test ${i + 1} name`} placeholder="Test" value={test?.testName} onCommit={(v) => onEdit(`objectiveAssessment.tests.${i}.testName`, v)} className="font-medium text-stance-steel" />
              {filled(test?.comments) && (
                <Field label={`Test ${i + 1} note`} multiline value={test?.comments} onCommit={(v) => onEdit(`objectiveAssessment.tests.${i}.comments`, v)} className="text-sm text-stance-steel/60" />
              )}
            </td>
            {cell(test, i, 'left')}
            {cell(test, i, 'right')}
            {showValue && cell(test, i, 'value')}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const Goals: React.FC<{ label: string; path: string; goals: any[]; onEdit: EditField }> = ({ label, path, goals, onEdit }) => {
  const rows = shown(goals, (goal) => !filled(goalText(goal)));
  return (
    <div>
      <h3 className={SUB_HEADING}>{label}</h3>
      {rows.map(([goal, i]) => (
        <Field
          key={i}
          label={`${label} goal ${i + 1}`}
                   multiline
          value={goalText(goal)}
          onCommit={(v) => onEdit(`${path}.${i}`, { ...(goal && typeof goal === 'object' ? goal : { targetDate: '' }), goal: v })}
        />
      ))}
    </div>
  );
};

function FollowUp({ data, onEdit }: { data: any; onEdit: EditField }) {
  const exercises = shown(list(data?.plan?.plans), blankExercise);
  return (
    <>
      <Section id="plan" title="Plans">
        <div>
          <h3 className={SUB_HEADING}>Advice</h3>
          <Field label="Advice" hideWhenEmpty multiline value={data?.plan?.advice} onCommit={(v) => onEdit('plan.advice', v)} />
        </div>
        <div>
          <h3 className={SUB_HEADING}>Exercises</h3>
          <div className="mt-1 space-y-3">
            {exercises.map(([exercise, i]) => <Exercise key={i} index={i} exercise={exercise} onEdit={onEdit} />)}
          </div>
        </div>
      </Section>
      <Section id="objectiveAssessment" title="Objective assessment"><ObjectiveTable data={data} onEdit={onEdit} /></Section>
      <Section id="subjectiveAssessment" title="Subjective assessment">
        <Field label="Subjective assessment" hideWhenEmpty multiline value={data?.subjectiveAssessment?.assessment} onCommit={(v) => onEdit('subjectiveAssessment.assessment', v)} />
      </Section>
      <Section id="rpe" title="RPE">
        <Field label="RPE" hideWhenEmpty digits max={10} value={whole(data?.rpe?.value)} onCommit={(v) => onEdit('rpe.value', v === '' ? 0 : Number(v))} className="w-16" />
      </Section>
    </>
  );
}

function FirstAssessment({ data, onEdit }: { data: any; onEdit: EditField }) {
  const open = React.useContext(NoteOpen);
  const rows = list(data?.recommendations);
  const recommendations = shown(rows, blankRecommendation);
  // Once the note has text, one empty row stays at the end so a recommendation can always be added.
  if (open) {
    const blank = rows.findIndex(blankRecommendation);
    recommendations.push([{}, blank >= 0 ? blank : rows.length]);
    recommendations.sort((x, y) => x[1] - y[1]);
  }
  const text = (label: string, path: string, value: unknown) => (
    <Field label={label} hideWhenEmpty multiline value={value} onCommit={(v) => onEdit(path, v)} />
  );
  return (
    <>
      <Section id="clinicalDetails" title="Clinical details">
        <div><h3 className={SUB_HEADING}>Chief complaint</h3>{text('Chief complaint', 'clinicalDetails.chiefComplaints', data?.clinicalDetails?.chiefComplaints)}</div>
        <div><h3 className={SUB_HEADING}>Clinical history</h3>{text('Clinical history', 'clinicalDetails.clientHistory', data?.clinicalDetails?.clientHistory)}</div>
        <div>
          <h3 className={SUB_HEADING}>NPRS</h3>
          <Field label="NPRS" hideWhenEmpty digits max={10} value={data?.clinicalDetails?.nprs} onCommit={(v) => onEdit('clinicalDetails.nprs', v)} className="w-16" />
        </div>
      </Section>
      <Section id="subjectiveAssessment" title="Subjective assessment">{text('Subjective assessment', 'subjectiveAssessment.assessment', data?.subjectiveAssessment?.assessment)}</Section>
      <Section id="objectiveAssessment" title="Objective assessment"><ObjectiveTable data={data} onEdit={onEdit} /></Section>
      <Section id="patientGoals" title="Goals">
        <Goals label="Short-term" path="patientGoals.shortTermGoals" goals={list(data?.patientGoals?.shortTermGoals)} onEdit={onEdit} />
        <Goals label="Long-term" path="patientGoals.longTermGoals" goals={list(data?.patientGoals?.longTermGoals)} onEdit={onEdit} />
      </Section>
      <Section id="provisionalDiagnosis" title="Diagnosis">{text('Diagnosis', 'provisionalDiagnosis.diagnosis', data?.provisionalDiagnosis?.diagnosis)}</Section>
      <Section id="recommendations" title="Recommendations">
        {recommendations.length > 0 && (
          <table className="mt-1 w-full text-[15px]">
            <thead>
              <tr>
                <th className={TABLE_HEAD}>Session type</th>
                <th className={TABLE_HEAD}>Frequency</th>
                <th className={TABLE_HEAD}>Sessions</th>
              </tr>
            </thead>
            <tbody>
              {recommendations.map(([row, i]) => {
                const base = `recommendations.${i}`;
                const type = toSessionType(typeof row === 'string' ? row : row?.sessionType);
                const frequency = toFrequency(row?.frequency);
                return (
                  <tr key={i} className={TABLE_ROW}>
                    <td className="py-1.5 pr-3">
                      <Mapped
                        label={`Recommendation ${i + 1} session type`}
                        value={type}
                        options={SESSION_TYPE_OPTIONS}
                        hint="Add recommendation"
                        onCommit={(text) => {
                          const next = toSessionType(text);
                          if (next === type) return;
                          onEdit(`${base}.sessionType`, next);
                          if (next && !frequency) onEdit(`${base}.frequency`, 'WEEKLY');
                        }}
                      />
                    </td>
                    <td className="py-1.5 pr-3">
                      <Mapped label={`Recommendation ${i + 1} frequency`} value={frequency} options={FREQUENCY_OPTIONS} hint="Frequency" onCommit={(text) => { const next = toFrequency(text); if (next !== frequency) onEdit(`${base}.frequency`, next); }} />
                    </td>
                    <td className="py-1.5 pr-3">
                      <Field label={`Recommendation ${i + 1} sessions`} digits value={whole(row?.sessionCount)} onCommit={(v) => onEdit(`${base}.sessionCount`, v === '' ? null : Number(v))} className="w-12 tabular-nums" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Section>
      <Section id="advice" title="Advice">{text('Advice', 'advice.advice', data?.advice?.advice)}</Section>
      <Section id="doctorsNote" title="Clinical notes">{text('Clinical notes', 'doctorsNote', data?.doctorsNote)}</Section>
    </>
  );
}

/**
 * The note as editable plain text: it reads exactly like the read-only note, and the clinician can tap
 * any of it to correct what the AI wrote. Every edit goes to the same form state dictation fills and
 * Save reads.
 */
export const NoteEditor: React.FC<{ formKey: string; formData: any; onEdit: EditField }> = ({ formKey, formData, onEdit }) => {
  const data = formData ?? {};
  const anyText = buildNote(formKey, data).some((section) => !isEmptySection(section));
  return (
    <article className="space-y-5" data-testid="note-view">
      {!anyText && <p className="text-sm text-stance-steel/60">Tap the mic and speak. What you say appears here as a note.</p>}
      <NoteOpen.Provider value={anyText}>
        {formKey === 'firstAssessment' ? <FirstAssessment data={data} onEdit={onEdit} /> : <FollowUp data={data} onEdit={onEdit} />}
      </NoteOpen.Provider>
    </article>
  );
};
