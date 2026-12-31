import type { DemoField } from './demoTypes';

export const INITIAL_DEMO_FIELDS: DemoField[] = [
  {
    id: 'f1',
    name: 'claim_id',
    type: 'string',
    required: true,
    nullable: false,
    sensitivity: 'none',
    rule: '^CLM-[A-Z0-9]{6,12}$',
    sampleValue: 'CLM-A1B2C3',
    bizNote:
      'Unique payer-assigned identifier used to reconcile this claim with the daily remittance report.',
    techNote:
      'Require CLM- followed by 6-12 uppercase letters or digits. Reject spaces; use this value as the deduplication key.',
  },
  {
    id: 'f2',
    name: 'service_date',
    type: 'date',
    required: true,
    nullable: false,
    sensitivity: 'none',
    rule: 'YYYY-MM-DD',
    sampleValue: '2026-11-28',
    bizNote:
      'Calendar date on which care was delivered; this is not the submission date.',
    techNote:
      'Require strict ISO date format (YYYY-MM-DD). Reject Excel serials and locale formats such as MM/DD/YY.',
  },
  {
    id: 'f3',
    name: 'billed_amount',
    type: 'decimal',
    required: true,
    nullable: false,
    sensitivity: 'financial',
    rule: 'min: 0.01 | scale: 2',
    sampleValue: '1280.50',
    bizNote:
      'Total charge submitted before contractual adjustments or patient cost-sharing.',
    techNote:
      'Parse as decimal(12,2). Require at least 0.01; omit currency symbols and thousands separators.',
  },
  {
    id: 'f4',
    name: 'claim_status',
    type: 'enum',
    required: true,
    nullable: false,
    sensitivity: 'none',
    rule: 'PENDING | APPROVED | DENIED',
    sampleValue: 'APPROVED',
    bizNote:
      'Latest clearinghouse decision included at the daily 6:00 PM Eastern cutoff.',
    techNote:
      'Accept only PENDING, APPROVED, or DENIED. Convert legacy PAID values to APPROVED before delivery.',
  },
  {
    id: 'f5',
    name: 'member_mrn',
    type: 'string',
    required: false,
    nullable: true,
    sensitivity: 'phi',
    rule: '^[0-9]{8}$',
    sampleValue: '00419283',
    bizNote:
      'Required for HMO capitated plans; may be blank for out-of-network encounters.',
    techNote:
      'Treat as text and preserve all eight digits, including leading zeros. Do not convert to a number.',
  },
];

export const getTypeBadgeStyle = (type: string) => {
  switch (type) {
    case 'string':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'date':
    case 'datetime':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'decimal':
    case 'integer':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'enum':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
};
