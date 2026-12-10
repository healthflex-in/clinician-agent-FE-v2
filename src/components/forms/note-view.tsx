import React from 'react';

import { buildNote, isEmptySection, NoteTable } from '@/utils/note-text';

import { EditField, NoteEditor } from './note-editor';

const SUB_HEADING = 'text-sm font-semibold text-stance-steel/70';
const TABLE_HEAD = 'pb-1 pr-3 text-left text-xs font-semibold text-stance-steel/55';
const TABLE_ROW = 'border-t border-stance-steel/10';

const ObjectiveTable: React.FC<{ table: NoteTable }> = ({ table }) => (
  <table className="mt-1 w-full text-[15px]">
    <thead>
      <tr>{table.head.map((label) => <th key={label} className={TABLE_HEAD}>{label}</th>)}</tr>
    </thead>
    <tbody>
      {table.rows.map((row, index) => (
        <tr key={`${row[0]}-${index}`} className={`${TABLE_ROW} align-top`}>
          {row.map((cell, column) => (
            <td key={column} className={`py-1.5 pr-3 ${column === 0 ? 'font-medium' : 'tabular-nums'}`}>
              {cell || <span className="text-stance-steel/30">–</span>}
              {column === 0 && table.notes[index] && (
                <span className="mt-0.5 block text-sm font-normal text-stance-steel/60">{table.notes[index]}</span>
              )}
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);

/**
 * Version B: the dictated assessment as a plain note, one heading per section. It reads the same form
 * state the form does, so dictation, the progress ribbon and Save behave exactly as before.
 */
export const NoteView: React.FC<{ formKey: string; formData: any; onEdit?: EditField }> = ({ formKey, formData, onEdit }) => {
  // With an edit handler the note is editable text; without one it is read-only text.
  if (onEdit) return <NoteEditor formKey={formKey} formData={formData} onEdit={onEdit} />;
  const sections = buildNote(formKey, formData);
  const anyText = sections.some((section) => !isEmptySection(section));
  const seen = new Set<string>();

  return (
    <article className="space-y-5" data-testid="note-view">
      {!anyText && (
        <p className="text-sm text-stance-steel/60">Tap the mic and speak. What you say appears here as a note.</p>
      )}
      {sections.map((section) => {
        // The ribbon jumps to the first heading of each form section.
        const id = seen.has(section.key) ? undefined : `form-section-${section.key}`;
        seen.add(section.key);
        const isPlans = section.advice !== undefined;
        return (
          <section key={section.title} id={id} className="scroll-mt-2">
            <h2 className="text-base font-bold text-stance-steel">{section.title}</h2>
            {isPlans && (
              <div className="mt-1 space-y-3">
                <div>
                  <h3 className={SUB_HEADING}>Advice</h3>
                  {section.advice && <p className="mt-0.5 whitespace-pre-wrap text-[15px] leading-relaxed text-stance-steel/90">{section.advice}</p>}
                </div>
                <div>
                  <h3 className={SUB_HEADING}>Exercises</h3>
                  <div className="mt-1 space-y-3">
                    {(section.exercises ?? []).map((exercise, index) => (
                      <div key={`${exercise.name}-${index}`}>
                        <p className="text-[15px] font-medium text-stance-steel">{exercise.name}</p>
                        {exercise.detail && <p className="text-sm text-stance-steel/60">{exercise.detail}</p>}
                        {exercise.sets.length > 0 && (
                          <table className="mt-1 w-full text-[15px]">
                            <thead>
                              <tr>
                                <th className={TABLE_HEAD}>Set</th>
                                <th className={TABLE_HEAD}>Reps</th>
                                <th className={TABLE_HEAD}>Load</th>
                              </tr>
                            </thead>
                            <tbody>
                              {exercise.sets.map((set) => (
                                <tr key={set.set} className={TABLE_ROW}>
                                  <td className="py-1 pr-3">Set {set.set}</td>
                                  <td className="py-1 pr-3 tabular-nums">{set.reps || <span className="text-stance-steel/30">–</span>}</td>
                                  <td className="py-1 pr-3 tabular-nums">{set.load || <span className="text-stance-steel/30">–</span>}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {section.fields && (
              <dl className="mt-1 space-y-2">
                {section.fields.map((field) => (
                  <div key={field.label}>
                    <dt className={SUB_HEADING}>{field.label}</dt>
                    {field.value && <dd className="mt-0.5 text-[15px] leading-relaxed text-stance-steel/90">{field.value}</dd>}
                  </div>
                ))}
              </dl>
            )}
            {section.table && <ObjectiveTable table={section.table} />}
            {(section.paragraphs.length > 0 || section.items.length > 0) && (
              <div className="mt-1 space-y-1.5 text-[15px] leading-relaxed text-stance-steel/90">
                {section.paragraphs.map((paragraph, index) => (
                  <p key={`p${index}`} className="whitespace-pre-wrap">{paragraph}</p>
                ))}
                {section.items.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 marker:text-stance-steel/40">
                    {section.items.map((item, index) => (
                      <li key={`i${index}`}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        );
      })}
    </article>
  );
};
