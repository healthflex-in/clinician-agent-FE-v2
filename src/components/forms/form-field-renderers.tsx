import React from 'react';
import { RefreshCw } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { getNestedValue } from '@/utils/schema-utils';
import { ARRAY_ITEM_LAYOUTS, FIELD_LABELS, FORM_SECTIONS, NUMBER_FIELDS, SECTION_LABELS, usesCardLayout } from '@/constants';
import { FormSectionCard } from './form-section-card';
import { InputField } from './form-renderer.components';
import { PlansEditor } from './plans-editor';
import { ArrayItemControls } from '@/components/forms/array-item-controls';
import {
  isPlanPath,
  isTestPath,
  shouldHaveAudioRecording,
} from '@/utils/form-renderer.utils';

export interface FieldRenderersProps {
  state: any;
  formKey: string;
  llmUpdatedFields: Set<string>;
  handleUserChange: (path: string, value: any) => void;
  rejectLLMChange: (path: string) => void;
  handleResetField: (path: string) => void;
  addArrayItem: (path: string) => void;
  removeArrayItem: (path: string) => void;
  canRemoveArrayItem: (path: string) => boolean;
  renderTestTranscriptionBox: (testPath: string) => JSX.Element;
}

export const useFieldRenderers = (props: FieldRenderersProps) => {
  const {
    state,
    formKey,
    llmUpdatedFields,
    handleUserChange,
    rejectLLMChange,
    handleResetField,
    addArrayItem,
    removeArrayItem,
    canRemoveArrayItem,
    renderTestTranscriptionBox,
  } = props;

  // Determine the appropriate input field type based on the data type
  const renderInputForType = React.useCallback(
    (
      type: string,
      value: any,
      path: string,
      isLLMUpdated: boolean,
      placeholder?: string
    ) => {
      return (
        <InputField
          key={path} // Add key to prevent recreation
          type={type}
          value={value}
          path={path}
          isLLMUpdated={isLLMUpdated}
          placeholder={placeholder}
          onChange={handleUserChange} // Changed from handleChange for auto-submit cancellation
          onRejectLLMChange={rejectLLMChange}
        />
      );
    },
    [handleUserChange, rejectLLMChange]
  );

  // Render a field based on its type (string, number, object, array)
  const renderField = React.useCallback(
    (
      fieldSchema: any,
      path: string,
      fieldName: string,
      parentIsArray: boolean = false,
      inCard: boolean = false
    ): JSX.Element => {
      // Skip "record" fields as requested
      if (fieldName === 'record') {
        return <></>;
      }

      // Top-level single text fields (e.g. Clinical Notes) sit in a card on the first assessment.
      const isCardPrimitive =
        usesCardLayout(formKey) && !inCard && !parentIsArray && !!path && !path.includes('.') &&
        (typeof fieldSchema !== 'object' || fieldSchema === null);
      if (isCardPrimitive) {
        return (
          <FormSectionCard
            sectionKey={fieldName}
            title={SECTION_LABELS[fieldName] ?? fieldName}
            defaultOpen={FORM_SECTIONS[formKey as keyof typeof FORM_SECTIONS]?.[0] === fieldName}
            onReset={() => handleResetField(path)}
          >
            {renderField(fieldSchema, path, fieldName, false, true)}
          </FormSectionCard>
        );
      }

      // Get current value from state
      const value = path ? getNestedValue(state, path) : state;

      // The follow-up's plan is one purpose-built editor: exercises with duration, comments and sets.
      if (formKey === 'assessment' && path === 'plan' && !parentIsArray) {
        return (
          <FormSectionCard
            sectionKey={fieldName}
            title={SECTION_LABELS[fieldName] ?? 'Plans'}
            defaultOpen={FORM_SECTIONS[formKey as keyof typeof FORM_SECTIONS]?.[0] === fieldName}
            onReset={() => handleResetField(path)}
          >
            <PlansEditor value={value} llmUpdatedFields={llmUpdatedFields} onChange={handleUserChange} />
          </FormSectionCard>
        );
      }

      // Check if this field was updated by LLM
      const isLLMUpdated = llmUpdatedFields.has(path);

      // Check if this section should have audio recording
      const isTopLevelSection = shouldHaveAudioRecording(path, formKey);

      // Check if this is a plan that should have audio recording
      const isPlan = isPlanPath(path, formKey);

      // Check if this is a test that should have audio recording (for Physio forms)
      const isTest = isTestPath(path, formKey);

      // Skip rendering the "root" field label
      if (fieldName === 'root') {
        return (
          <div className="space-y-2">
            {/* Only render main form sections from FORM_SECTIONS */}
            {Object.entries(fieldSchema)
              .filter(([key, _]) => {
                const sections =
                  FORM_SECTIONS[formKey as keyof typeof FORM_SECTIONS] || [];
                return sections.includes(key);
              })
              .map(([key, nestedSchema]) => (
                <div key={key} className="mb-3">
                  {renderField(
                    nestedSchema,
                    path ? `${path}.${key}` : key,
                    key
                  )}
                </div>
              ))}
          </div>
        );
      }

      // Handle different field types
      if (Array.isArray(fieldSchema)) {
        const isCardSection = usesCardLayout(formKey) && !parentIsArray && !!path && !path.includes('.');
        // It's an array of items
        const arrayPlaceholder =
          fieldName.charAt(0).toUpperCase() +
          fieldName
            .slice(1)
            .replace(/([A-Z])/g, ' $1')
            .trim();

        const arrayBlock = (
          <div
            className={`mb-4 ${
              isLLMUpdated ? 'p-2 border-2 border-stance-neon/70 rounded-xl bg-stance-neon/5' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between mb-3 gap-2">
              <div className={`${isCardSection ? 'hidden' : 'flex'} items-center gap-2`}>
                <span className="text-xs font-bold uppercase tracking-[0.15em] text-stance-steel/50">
                  {arrayPlaceholder}
                </span>
                <button
                  type="button"
                  className="h-5 w-5 flex items-center justify-center rounded-full text-stance-steel/30 hover:text-stance-steel/60 hover:bg-stance-steel/8 transition-colors"
                  onClick={() => handleResetField(path)}
                  title="Reset this section"
                >
                  <RefreshCw className="h-3 w-3" />
                </button>
              </div>

              {/* UPDATED: Use new ArrayItemControls for adding */}
              <ArrayItemControls
                itemPath={`${path}.0`} // dummy path for add button
                arrayPath={path}
                canRemove={false} // not applicable for add button
                onAdd={addArrayItem}
                onRemove={() => {}} // not used
                addButtonText={`Add ${
                  parentIsArray ? 'Item' : arrayPlaceholder.slice(0, -1)
                }`}
                className=""
                showOnlyAdd={true}
              />
            </div>

            <div className="space-y-3">
              {value?.map((item: any, index: number) => {
                const itemPath = `${path}.${index}`;
                const itemLayout = usesCardLayout(formKey) ? ARRAY_ITEM_LAYOUTS[path] : undefined;
                const isItemPlan = isPlanPath(itemPath, formKey);
                const isItemTest = isTestPath(itemPath, formKey);

                return (
                  <div key={index} className="rounded-xl bg-white border border-stance-steel/15 overflow-hidden mb-2">
                    <div className="p-3">
                      <div className="flex justify-between items-center mb-2">
                        <h3 className="text-[10px] font-bold uppercase tracking-wider text-stance-steel/50">
                          {arrayPlaceholder} {index + 1}
                        </h3>

                        {/* UPDATED: Use new ArrayItemControls for removing */}
                        <ArrayItemControls
                          itemPath={itemPath}
                          arrayPath={path}
                          canRemove={canRemoveArrayItem(itemPath)}
                          onAdd={() => {}} // not used here
                          onRemove={removeArrayItem}
                          removeButtonText="Remove"
                          showOnlyRemove={true}
                          variant="compact"
                        />
                      </div>

                      {/* Add transcription box for individual tests (Physio forms) */}
                      {isItemTest && renderTestTranscriptionBox(itemPath)}

                      {/* Render each field in the array item */}
                      <div className={itemLayout?.container ?? 'space-y-2'}>
                        {Object.entries(fieldSchema[0] || {}).map(
                          ([key, subSchema]) => (
                            <div
                              key={key}
                              className={`${itemLayout ? '' : 'mb-2'} ${itemLayout?.wideKeys?.includes(key) ? 'sm:col-span-3' : ''} ${itemLayout?.keyClasses?.[key] ?? ''}`}
                            >
                              {renderField(
                                subSchema,
                                `${path}.${index}.${key}`,
                                key,
                                true
                              )}
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {(!value || value.length === 0) && (
                <div className="text-center py-2 text-muted-foreground text-xs">
                  No {arrayPlaceholder.toLowerCase()} added yet
                </div>
              )}
            </div>
          </div>
        );
        return isCardSection ? (
          <FormSectionCard
            sectionKey={fieldName}
            title={SECTION_LABELS[fieldName] ?? arrayPlaceholder}
            defaultOpen={FORM_SECTIONS[formKey as keyof typeof FORM_SECTIONS]?.[0] === fieldName}
            onReset={() => handleResetField(path)}
          >
            {arrayBlock}
          </FormSectionCard>
        ) : arrayBlock;
      } else if (typeof fieldSchema === 'object' && fieldSchema !== null) {
        // It's an object (nested fields)
        const sectionName =
          fieldName.charAt(0).toUpperCase() +
          fieldName
            .slice(1)
            .replace(/([A-Z])/g, ' $1')
            .trim();

        const isTopLevelSection = usesCardLayout(formKey) && !parentIsArray && !!path && !path.includes('.');
        if (isTopLevelSection) {
          const sectionKeys = FORM_SECTIONS[formKey as keyof typeof FORM_SECTIONS] || [];
          return (
            <FormSectionCard
            sectionKey={fieldName}
              title={SECTION_LABELS[fieldName] ?? sectionName}
              defaultOpen={sectionKeys[0] === fieldName}
              onReset={() => handleResetField(path)}
            >
              {Object.entries(fieldSchema).map(([key, nestedSchema]) => (
                <div key={key}>
                  {renderField(nestedSchema, `${path}.${key}`, key)}
                </div>
              ))}
            </FormSectionCard>
          );
        }

        return (
          <div
            className={`mb-4 ${
              isLLMUpdated ? 'p-2 border-2 border-stance-neon/70 rounded-xl bg-stance-neon/5' : ''
            }`}
          >
            {!parentIsArray && (
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xs font-bold uppercase tracking-[0.15em] text-stance-steel/50">
                  {sectionName}
                </span>
                <button
                  type="button"
                  className="h-5 w-5 flex items-center justify-center rounded-full text-stance-steel/30 hover:text-stance-steel/60 hover:bg-stance-steel/8 transition-colors"
                  onClick={() => handleResetField(path)}
                  title="Reset this section"
                >
                  <RefreshCw className="h-3 w-3" />
                </button>
              </div>
            )}
            <div>
              {Object.entries(fieldSchema).map(([key, nestedSchema]) => (
                <div key={key} className="mb-2">
                  {renderField(
                    nestedSchema,
                    path ? `${path}.${key}` : key,
                    key
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      } else {
        // It's a primitive field (string, number, etc.)
        const fieldType = NUMBER_FIELDS.includes(fieldName) ? 'number' : typeof fieldSchema;
        const labelText =
          FIELD_LABELS[fieldName] ??
          fieldName.charAt(0).toUpperCase() +
            fieldName
              .slice(1)
              .replace(/([A-Z])/g, ' $1')
              .trim();

        return (
          <div
            className={`mb-3 ${
              isLLMUpdated ? 'transition-all duration-300' : ''
            }`}
            key={`field-${path}`} // Stable key to prevent recreation
          >
            {!inCard && (
              <label htmlFor={path} className="block mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-stance-steel/50">
                {labelText}
              </label>
            )}

            {fieldName.toLowerCase().includes('comment') ||
            fieldName.toLowerCase().includes('advice') ||
            fieldName.toLowerCase().includes('note') ||
            fieldName.toLowerCase().includes('diagnosis') ||
            fieldName.toLowerCase().includes('plans') ||
            fieldName.toLowerCase().includes('description') ||
            fieldName.toLowerCase().includes('assessment') ||
            fieldName.toLowerCase().includes('history') ||
            fieldName.toLowerCase().includes('complaint') ||
            fieldName.toLowerCase().includes('conclusion')
              ? renderInputForType(
                  'textarea',
                  value,
                  path,
                  isLLMUpdated,
                  `Enter ${fieldName === 'nprs' ? labelText : labelText.toLowerCase()}`
                )
              : renderInputForType(
                  fieldType,
                  value,
                  path,
                  isLLMUpdated,
                  `Enter ${fieldName === 'nprs' ? labelText : labelText.toLowerCase()}`
                )}
          </div>
        );
      }
    },
    [
      state,
      formKey,
      llmUpdatedFields,
      handleResetField,
      addArrayItem,
      canRemoveArrayItem,
      removeArrayItem,
      renderTestTranscriptionBox,
      renderInputForType,
    ]
  );

  return {
    renderField,
    renderInputForType,
  };
};
