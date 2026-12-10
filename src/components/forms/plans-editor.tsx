import React from 'react';

/** One set of an exercise, as the dashboard stores it. */
type SetRow = { repetitions?: number | string | null; load?: string | number | null; unit?: string | null };
type Exercise = {
  exercise?: string;
  comments?: string;
  duration?: { value?: number | string | null; unit?: string | null };
  set?: SetRow[];
};
export type PlanValue = { advice?: string; plans?: Exercise[] } | undefined;

const DEFAULT_SETS = 2;

export const blankSet = (): SetRow => ({ repetitions: 0, load: '', unit: '' });
export const blankExercise = (): Exercise => ({
  exercise: '',
  duration: { value: 0, unit: '' },
  comments: '',
  set: Array.from({ length: DEFAULT_SETS }, blankSet),
});

/** An exercise with every field present, and the default two blank sets when it has none. */
const complete = (exercise: Exercise | undefined): Required<Exercise> => ({
  exercise: exercise?.exercise ?? '',
  comments: exercise?.comments ?? '',
  duration: { value: exercise?.duration?.value ?? 0, unit: exercise?.duration?.unit ?? '' },
  set: Array.isArray(exercise?.set) && exercise!.set!.length
    ? exercise!.set!.map((set) => ({ ...blankSet(), ...set }))
    : Array.from({ length: DEFAULT_SETS }, blankSet),
});

const isBlankSet = (set: SetRow) =>
  !Number(set.repetitions) && String(set.load ?? '').trim() === '' && String(set.unit ?? '').trim() === '';
const isBlankExercise = (exercise: Exercise) =>
  !String(exercise.exercise ?? '').trim() && !String(exercise.comments ?? '').trim() &&
  !Number(exercise.duration?.value) && (exercise.set ?? []).every(isBlankSet);

const field = 'rounded-xl border text-sm text-stance-steel placeholder:text-stance-steel/30 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-stance-steel/25';
const plain = 'border-stance-steel/20 bg-white';
const ai = 'border-stance-steel/45 bg-stance-steel/[0.07]';
const caption = 'text-[11px] font-semibold uppercase tracking-wider text-stance-steel/55';

/** Free text that grows with what is written, left aligned. */
const AutoTextarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({ className = '', value, ...props }) => {
  const ref = React.useRef<HTMLTextAreaElement>(null);
  React.useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.style.height = 'auto';
    node.style.height = `${Math.min(node.scrollHeight, 160)}px`;
  }, [value]);
  return <textarea ref={ref} rows={1} value={value} className={`resize-none text-left ${className}`} {...props} />;
};

type Props = {
  value: PlanValue;
  llmUpdatedFields: Set<string>;
  /** Updates one path of the form: a single field, or the whole `plan.plans` list. */
  onChange: (path: string, value: any) => void;
};

export const PlansEditor: React.FC<Props> = ({ value, llmUpdatedFields, onChange }) => {
  const stored: Exercise[] = Array.isArray(value?.plans) ? value!.plans! : [];
  const exercises = stored.length ? stored.map(complete) : [blankExercise() as Required<Exercise>];
  const [hidden, setHidden] = React.useState<Set<number>>(new Set());

  const wash = (path: string) => `${field} ${llmUpdatedFields.has(path) ? ai : plain}`;
  const writePlans = (plans: Exercise[]) => onChange('plan.plans', plans);

  /** Change one field. A field that already exists is written alone (which also clears its AI highlight);
   * a row that only exists as a default is written together with the rest of the list. */
  const edit = (exercise: number, setIndex: number | null, leaf: string[], next: any) => {
    const existing = stored[exercise];
    const rowExists = !!existing && (setIndex === null || setIndex < (existing.set?.length ?? 0));
    if (rowExists) {
      const path = ['plan', 'plans', exercise, ...(setIndex === null ? [] : ['set', setIndex]), ...leaf].join('.');
      onChange(path, next);
      return;
    }
    const plans = exercises.map((item) => structuredClone(item) as Exercise);
    const target: any = setIndex === null ? plans[exercise] : plans[exercise].set![setIndex];
    const holder = leaf.slice(0, -1).reduce((node, key) => node[key], target);
    holder[leaf[leaf.length - 1]] = next;
    writePlans(plans);
  };

  const addExercise = () => writePlans([...exercises, blankExercise()]);
  const deleteExercise = (index: number) => {
    const remaining = exercises.filter((_, i) => i !== index);
    writePlans(remaining.length ? remaining : [blankExercise()]);
    setHidden(new Set());
  };
  const addSet = (index: number) =>
    writePlans(exercises.map((item, i) => (i === index ? { ...item, set: [...item.set, blankSet()] } : item)));
  const deleteSet = (index: number, setIndex: number) =>
    writePlans(exercises.map((item, i) =>
      i === index && item.set.length > 1 ? { ...item, set: item.set.filter((_, j) => j !== setIndex) } : item));
  const toggleHidden = (index: number) =>
    setHidden((prev) => { const next = new Set(prev); next.has(index) ? next.delete(index) : next.add(index); return next; });

  return (
    <div className="space-y-3">
      <span className={`block ${caption}`}>{exercises.length} {exercises.length === 1 ? 'exercise' : 'exercises'}</span>

      <label className={`flex items-start gap-3 rounded-2xl border px-3 py-2.5 ${llmUpdatedFields.has('plan.advice') ? ai : 'border-stance-steel/15 bg-white/60'}`}>
        <span className={`${caption} pt-2`}>Advice</span>
        <AutoTextarea aria-label="Advice" placeholder="Advice for the patient" value={value?.advice ?? ''}
          onChange={(e) => onChange('plan.advice', e.target.value)}
          className="min-h-9 w-full flex-1 bg-transparent py-1.5 text-sm text-stance-steel placeholder:text-stance-steel/30 focus:outline-none" />
      </label>

      {exercises.map((exercise, index) => {
        const base = `plan.plans.${index}`;
        const collapsed = hidden.has(index);
        return (
          <section key={index} aria-label={`Exercise ${index + 1}`}
            className="overflow-hidden rounded-2xl border border-stance-steel/20 bg-white">
            <div className="flex items-center gap-2.5 border-b border-stance-steel/10 bg-stance-steel/[0.04] px-3 py-2.5">
              <span className="flex h-7 shrink-0 items-center rounded-lg bg-stance-steel px-2 text-xs font-bold text-white">#{index + 1}</span>
              <input aria-label={`Exercise ${index + 1} name`} placeholder="Exercise name" value={exercise.exercise}
                onChange={(e) => edit(index, null, ['exercise'], e.target.value)}
                className={`${wash(`${base}.exercise`)} h-10 min-w-0 flex-1 px-3 text-base font-semibold`} />
              <button type="button" onClick={() => toggleHidden(index)} aria-expanded={!collapsed}
                aria-label={`${collapsed ? 'Show' : 'Hide'} exercise ${index + 1}`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stance-steel/60 hover:bg-stance-steel/5 touch-manipulation">
                <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform ${collapsed ? '' : 'rotate-180'}`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
              </button>
              <button type="button" onClick={() => deleteExercise(index)} aria-label={`Delete exercise ${index + 1}`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xl leading-none text-stance-steel/65 hover:bg-red-50 hover:text-red-600 touch-manipulation">−</button>
            </div>

            {!collapsed && (
              <div className="divide-y divide-stance-steel/10">
                <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <span className={caption}>Duration</span>
                  <div className="flex items-center gap-2">
                    <input type="number" min={0} inputMode="numeric" aria-label={`Exercise ${index + 1} duration`} placeholder="0"
                      value={Number(exercise.duration.value) ? exercise.duration.value as number : ''}
                      onChange={(e) => edit(index, null, ['duration', 'value'], e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
                      className={`${wash(`${base}.duration.value`)} h-10 w-20 px-2 text-right`} />
                    <input list="plan-time-units" aria-label={`Exercise ${index + 1} duration unit`} placeholder="unit"
                      value={exercise.duration.unit ?? ''} onChange={(e) => edit(index, null, ['duration', 'unit'], e.target.value)}
                      className={`${wash(`${base}.duration.unit`)} h-10 w-20 px-2 text-center`} />
                  </div>
                </div>

                <div className="px-3 py-2.5">
                  <span className={caption}>Comments</span>
                  <AutoTextarea aria-label={`Exercise ${index + 1} comments`} placeholder="Anything to note about this exercise"
                    value={exercise.comments} onChange={(e) => edit(index, null, ['comments'], e.target.value)}
                    className={`${wash(`${base}.comments`)} mt-1.5 min-h-10 w-full px-3 py-2`} />
                </div>

                <div className="bg-stance-steel/[0.03]">
                  <div className="flex items-center justify-between px-3 py-2">
                    <span className={caption}>Sets</span>
                    <button type="button" onClick={() => addSet(index)} aria-label={`Add set to exercise ${index + 1}`}
                      className="text-sm font-bold text-stance-steel touch-manipulation">+ Add Set</button>
                  </div>
                  {exercise.set.map((set, setIndex) => {
                    const setBase = `${base}.set.${setIndex}`;
                    return (
                      <div key={setIndex} className="flex items-center gap-1.5 border-t border-stance-steel/10 px-3 py-2">
                        <span className="w-12 shrink-0 text-sm font-bold text-stance-steel">Set {setIndex + 1}</span>
                        <input type="number" min={0} inputMode="numeric" aria-label={`Set ${setIndex + 1} repetitions`} placeholder="0"
                          value={Number(set.repetitions) ? set.repetitions as number : ''}
                          onChange={(e) => edit(index, setIndex, ['repetitions'], e.target.value === '' ? 0 : Math.max(0, Math.round(Number(e.target.value))))}
                          className={`${wash(`${setBase}.repetitions`)} h-10 w-14 px-2 text-center`} />
                        <span className="text-xs text-stance-steel/45">rep</span>
                        <input inputMode="decimal" aria-label={`Set ${setIndex + 1} load`} placeholder="load"
                          value={set.load ?? ''} onChange={(e) => edit(index, setIndex, ['load'], e.target.value)}
                          className={`${wash(`${setBase}.load`)} h-10 w-16 min-w-0 flex-1 px-2 text-center`} />
                        <input list="plan-load-units" aria-label={`Set ${setIndex + 1} unit`} placeholder="unit"
                          value={set.unit ?? ''} onChange={(e) => edit(index, setIndex, ['unit'], e.target.value)}
                          className={`${wash(`${setBase}.unit`)} h-10 w-14 px-1 text-center`} />
                        <button type="button" onClick={() => deleteSet(index, setIndex)} aria-label={`Delete set ${setIndex + 1}`}
                          disabled={exercise.set.length <= 1}
                          className="flex h-8 w-7 shrink-0 items-center justify-center text-lg leading-none text-stance-steel/40 hover:text-red-600 disabled:opacity-30 touch-manipulation">×</button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        );
      })}

      <button type="button" onClick={addExercise}
        className="h-12 w-full rounded-xl bg-stance-steel text-base font-semibold text-white touch-manipulation hover:bg-stance-steel/90">
        + Add Exercise
      </button>

      <datalist id="plan-time-units"><option value="sec" /><option value="min" /></datalist>
      <datalist id="plan-load-units"><option value="Kg" /><option value="Lb" /><option value="Bodyweight" /></datalist>
    </div>
  );
};
