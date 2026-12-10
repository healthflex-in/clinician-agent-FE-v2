/** The Save button waits while a recording is being turned into form fields, so it never saves a half-filled form. */
export function saveButtonState(input: { isSubmitting: boolean; isProcessing: boolean }): { disabled: boolean; label: string } {
  if (input.isSubmitting) return { disabled: true, label: 'Saving...' };
  if (input.isProcessing) return { disabled: true, label: 'Filling the form...' };
  return { disabled: false, label: 'Save Assessment' };
}
