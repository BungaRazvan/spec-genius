import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DemoField } from './demoTypes';
import VisualSpecBuilder from './VisualSpecBuilder';

const fields: DemoField[] = [
  {
    id: 'claim',
    name: 'claim_id',
    type: 'string',
    required: true,
    nullable: false,
    sensitivity: 'none',
    rule: '^[A-Z0-9]+$',
    sampleValue: 'CLM-123',
    bizNote: 'Claim reference.',
    techNote: 'Uppercase identifier.',
  },
  {
    id: 'date',
    name: 'service_date',
    type: 'date',
    required: true,
    nullable: false,
    sensitivity: 'none',
    rule: 'YYYY-MM-DD',
    sampleValue: '2026-11-28',
    bizNote: 'Date of service.',
    techNote: 'ISO-8601 date.',
  },
];

function renderBuilder() {
  const onUpdateField = vi.fn();
  const onAddField = vi.fn();
  const onDeleteField = vi.fn();

  render(
    <VisualSpecBuilder
      fields={fields}
      selectedField={fields[0]}
      selectedFieldId={fields[0].id}
      setSelectedFieldId={vi.fn()}
      onUpdateField={onUpdateField}
      onAddField={onAddField}
      onDeleteField={onDeleteField}
      onReorderFields={vi.fn()}
      setActiveDemoTab={vi.fn()}
      getTypeBadgeStyle={() => ''}
    />,
  );

  return { onUpdateField, onAddField, onDeleteField };
}

describe('VisualSpecBuilder', () => {
  it('allows the field details sidebar to be hidden and reopened', () => {
    renderBuilder();

    expect(screen.getByLabelText('Selected field details')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hide details' }));
    expect(
      screen.queryByLabelText('Selected field details'),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show details' }));
    expect(screen.getByLabelText('Selected field details')).toBeInTheDocument();
  });

  it('updates field settings and sample values through builder controls', () => {
    const { onUpdateField } = renderBuilder();

    fireEvent.change(screen.getByLabelText('Field name for claim_id'), {
      target: { value: 'claim_number' },
    });
    fireEvent.change(screen.getByLabelText('Type for claim_id'), {
      target: { value: 'integer' },
    });
    fireEvent.click(screen.getByLabelText('Required for claim_id'));
    fireEvent.click(screen.getByLabelText('Allow empty values for claim_id'));
    fireEvent.change(screen.getByLabelText('Sensitivity for claim_id'), {
      target: { value: 'pii' },
    });
    fireEvent.change(screen.getByLabelText('Validation rule for claim_id'), {
      target: { value: 'min: 1' },
    });
    fireEvent.change(screen.getByLabelText('Example value for claim_id'), {
      target: { value: '42' },
    });
    fireEvent.change(screen.getByLabelText('Business note for claim_id'), {
      target: { value: 'A payer-issued claim reference.' },
    });
    fireEvent.change(screen.getByLabelText('Technical note for claim_id'), {
      target: { value: 'Preserve the uppercase identifier.' },
    });

    expect(onUpdateField).toHaveBeenNthCalledWith(1, 'claim', {
      name: 'claim_number',
    });
    expect(onUpdateField).toHaveBeenNthCalledWith(2, 'claim', {
      type: 'integer',
    });
    expect(onUpdateField).toHaveBeenNthCalledWith(3, 'claim', {
      required: false,
    });
    expect(onUpdateField).toHaveBeenNthCalledWith(4, 'claim', {
      nullable: true,
    });
    expect(onUpdateField).toHaveBeenNthCalledWith(5, 'claim', {
      sensitivity: 'pii',
    });
    expect(onUpdateField).toHaveBeenNthCalledWith(6, 'claim', {
      rule: 'min: 1',
    });
    expect(onUpdateField).toHaveBeenNthCalledWith(7, 'claim', {
      sampleValue: '42',
    });
    expect(onUpdateField).toHaveBeenNthCalledWith(8, 'claim', {
      bizNote: 'A payer-issued claim reference.',
    });
    expect(onUpdateField).toHaveBeenNthCalledWith(9, 'claim', {
      techNote: 'Preserve the uppercase identifier.',
    });
    expect(
      screen.getByLabelText('Field name for claim_id').parentElement
        ?.childElementCount,
    ).toBe(1);
  });

  it('filters fields and exposes add and remove actions', () => {
    const { onAddField, onDeleteField } = renderBuilder();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Filter fields' }), {
      target: { value: 'service' },
    });

    expect(
      screen.queryByLabelText('Field name for claim_id'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByLabelText('Field name for service_date'),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Filter fields' }), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove claim_id' }));

    expect(onAddField).toHaveBeenCalledOnce();
    expect(onDeleteField).toHaveBeenCalledOnce();
  });
});
