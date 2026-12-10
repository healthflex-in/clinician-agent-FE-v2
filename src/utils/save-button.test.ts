import { describe, expect, it } from 'vitest';

import { saveButtonState } from './save-button';

describe('saveButtonState', () => {
  it('is ready when nothing is running', () => {
    expect(saveButtonState({ isSubmitting: false, isProcessing: false })).toEqual({ disabled: false, label: 'Save Assessment' });
  });
  it('waits while a recording is being processed', () => {
    expect(saveButtonState({ isSubmitting: false, isProcessing: true })).toEqual({ disabled: true, label: 'Filling the form...' });
  });
  it('shows saving while a save is running, even if processing is also true', () => {
    expect(saveButtonState({ isSubmitting: true, isProcessing: true })).toEqual({ disabled: true, label: 'Saving...' });
  });
});
