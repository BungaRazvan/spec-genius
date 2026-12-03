import type { FieldSensitivity, FieldType } from '../../types/contract';

export type DemoTab = 'builder' | 'validator' | 'doc';
export type ValidationState = 'broken' | 'scanning' | 'clean';
export type DocAudience = 'all' | 'business' | 'technical';

export type DemoField = {
  id: string;
  name: string;
  type: FieldType;
  required: boolean;
  nullable: boolean;
  sensitivity: FieldSensitivity;
  rule: string;
  sampleValue: string;
  bizNote: string;
  techNote: string;
};

export const getExcelColumnLabel = (index: number): string => {
  let value = index + 1;
  let label = '';

  while (value > 0) {
    const remainder = (value - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    value = Math.floor((value - 1) / 26);
  }

  return label;
};
