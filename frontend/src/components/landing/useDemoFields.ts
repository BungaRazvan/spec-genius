import { useState } from 'react';

import { INITIAL_DEMO_FIELDS } from './demoData';
import type { DemoField } from './demoTypes';

// The editable field list behind the interactive demo.
export function useDemoFields() {
  const [fields, setFields] = useState(INITIAL_DEMO_FIELDS);
  const [selectedFieldId, setSelectedFieldId] = useState('f2');

  const selectedField =
    fields.find((f) => f.id === selectedFieldId) || fields[0];

  const updateField = (id: string, patch: Partial<DemoField>) => {
    setFields((prev) =>
      prev.map((field) => (field.id === id ? { ...field, ...patch } : field)),
    );
  };

  const addField = () => {
    const id = crypto.randomUUID();
    setFields((prev) => [
      ...prev,
      {
        id,
        name: `field_${prev.length + 1}`,
        type: 'string',
        required: false,
        nullable: true,
        sensitivity: 'none',
        rule: '',
        sampleValue: '',
        bizNote: '',
        techNote: '',
      },
    ]);
    setSelectedFieldId(id);
  };

  const deleteField = (id: string) => {
    if (fields.length <= 1) return;
    const nextFields = fields.filter((field) => field.id !== id);
    setFields(nextFields);
    if (selectedFieldId === id) setSelectedFieldId(nextFields[0].id);
  };

  const reorderFields = (orderedFieldIds: string[]) => {
    const orderedFields = orderedFieldIds
      .map((id) => fields.find((field) => field.id === id))
      .filter((field): field is DemoField => field !== undefined);
    setFields(orderedFields);
  };

  return {
    fields,
    selectedField,
    selectedFieldId,
    setSelectedFieldId,
    updateField,
    addField,
    deleteField,
    reorderFields,
  };
}
