import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';

import { FormTitle, PageHeader } from './page-header';

describe('page header', () => {
  it('is a slim navy bar with the logo, the app name, the patient and their initial', () => {
    const { container } = render(<PageHeader patientName="Rohit Arora" isConnected />);
    expect(container.querySelector('header')!.className).toContain('bg-stance-steel');
    expect(screen.getByRole('img', { name: 'Stance Health' })).toBeInTheDocument();
    expect(screen.getByText('Clinician Agent')).toBeInTheDocument();
    expect(screen.getByText('Rohit Arora')).toBeInTheDocument();
    expect(screen.getByText('R')).toBeInTheDocument();
  });

  it('reports the connection state, and a missing patient as Unknown', () => {
    const { rerender } = render(<PageHeader isConnected={false} />);
    expect(screen.getByRole('status', { name: 'Connecting' })).toBeInTheDocument();
    expect(screen.getByText('Unknown')).toBeInTheDocument();
    rerender(<PageHeader patientName="A" isConnected />);
    expect(screen.getByRole('status', { name: 'Connected' })).toBeInTheDocument();
  });

  it('shows the form title on the panel', () => {
    render(<FormTitle title="Follow-up Assessment" />);
    expect(screen.getByRole('heading', { name: 'Follow-up Assessment' })).toBeInTheDocument();
  });
});
