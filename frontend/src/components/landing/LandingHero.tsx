import { useState } from 'react';
import type { DemoField } from './demoTypes';
import {
  CheckCircle2,
  ArrowRight,
  Sparkles,
  FileText,
  ShieldCheck,
  Layers,
  Play,
  Copy
} from 'lucide-react';

import VisualSpecBuilder from './VisualSpecBuilder';
import LiveFileValidator from './LiveFileValidator';
import PartnerSpecDocument from './PartnerSpecDocument';

type LandingHeroProps = {
  onEarlyAccess: () => void;
};

const INITIAL_DEMO_FIELDS: DemoField[] = [
  {
    id: 'f1',
    name: 'claim_id',
    type: 'string',
    required: true,
    nullable: false,
    sensitivity: 'none',
    rule: '^CLM-[A-Z0-9]{6,12}$',
    sampleValue: 'CLM-A1B2C3',
    bizNote: 'Unique payer-assigned identifier used to reconcile this claim with the daily remittance report.',
    techNote: 'Require CLM- followed by 6-12 uppercase letters or digits. Reject spaces; use this value as the deduplication key.'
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
    bizNote: 'Calendar date on which care was delivered; this is not the submission date.',
    techNote: 'Require strict ISO date format (YYYY-MM-DD). Reject Excel serials and locale formats such as MM/DD/YY.'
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
    bizNote: 'Total charge submitted before contractual adjustments or patient cost-sharing.',
    techNote: 'Parse as decimal(12,2). Require at least 0.01; omit currency symbols and thousands separators.'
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
    bizNote: 'Latest clearinghouse decision included at the daily 6:00 PM Eastern cutoff.',
    techNote: 'Accept only PENDING, APPROVED, or DENIED. Convert legacy PAID values to APPROVED before delivery.'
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
    bizNote: 'Required for HMO capitated plans; may be blank for out-of-network encounters.',
    techNote: 'Treat as text and preserve all eight digits, including leading zeros. Do not convert to a number.'
  }
];

export default function LandingHero({ onEarlyAccess }: LandingHeroProps) {
  const [activeDemoTab, setActiveDemoTab] = useState<
    'builder' | 'validator' | 'doc'
  >('builder');

  const [fields, setFields] = useState(INITIAL_DEMO_FIELDS);

  const [selectedFieldId, setSelectedFieldId] = useState('f2');

  const [docAudience, setDocAudience] = useState<
    'all' | 'business' | 'technical'
  >('all');

  const [copiedMarkdown, setCopiedMarkdown] = useState(false);

  const [validatorState, setValidatorState] = useState<
    'broken' | 'scanning' | 'clean'
  >('broken');

  const [scanProgress, setScanProgress] = useState(100);

  const selectedField =
    fields.find((f) => f.id === selectedFieldId) || fields[0];

  const updateField = (id: string, patch: Partial<DemoField>) => {
    setFields((prev) =>
      prev.map((field) => (field.id === id ? { ...field, ...patch } : field))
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

  const runValidationSimulation = (targetType: 'broken' | 'clean') => {
    setValidatorState('scanning');
    setScanProgress(25);
    setTimeout(() => setScanProgress(70), 180);
    setTimeout(() => {
      setScanProgress(100);
      setValidatorState(targetType);
    }, 450);
  };

  const handleCopyDoc = () => {
    setCopiedMarkdown(true);
    setTimeout(() => setCopiedMarkdown(false), 2000);
  };

  const getTypeBadgeStyle = (type: string) => {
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

  return (
    <section className="relative pt-14 pb-20 sm:pt-20 sm:pb-28 overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-slate-50/90 via-white to-white">
      {/* Subtle Architectural Grid Background */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.35]"
        style={{
          backgroundImage:
            'radial-gradient(#cbd5e1 1px, transparent 1px)',
          backgroundSize: '24px 24px'
        }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Centered Hero Copy */}
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200/80 text-indigo-700 text-xs font-semibold tracking-wide mb-6 shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span>Data Contracts for CSV, Excel &amp; JSON</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold text-slate-950 tracking-tight leading-[1.08] mb-6">
            Stop broken spreadsheets from{' '}
            <span className="text-indigo-600">breaking your imports.</span>
          </h1>

          <p className="text-base sm:text-lg lg:text-xl text-slate-600 leading-relaxed mb-8 max-w-2xl mx-auto">
            Turn a sample file into clear field rules, add business meaning and technical instructions, then preview how the finished spec guides partners.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mb-5">
            <a
              href="#live-demo"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm sm:text-base shadow-md shadow-indigo-600/20 transition-all"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Try Interactive Spec Demo</span>
            </a>
            <button
              onClick={() => onEarlyAccess()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-900 font-semibold text-sm sm:text-base border border-slate-300 shadow-2xs transition-all cursor-pointer"
            >
              <span>Get Early Access</span>
              <ArrowRight className="w-4 h-4 text-slate-500" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 font-medium">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              No-code visual table builder
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Exports .csv, .xlsx, .json &amp; PDF
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Built for Finance &amp; Healthcare ops
            </span>
          </div>
        </div>

        {/* HIGH-IMPACT INTERACTIVE 3-TAB PRODUCT WORKSPACE PREVIEW */}
        <div id="live-demo" className="mt-12 sm:mt-16 scroll-mt-24">
          <div className="rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/10 overflow-hidden">
            {/* Top Window Chrome & Contract Context Header */}
            <div className="bg-slate-950 text-white px-4 sm:px-6 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-slate-800">
              <div className="flex items-center gap-3">
                {/* Traffic lights */}
                <div className="hidden sm:flex items-center gap-1.5 mr-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    ACME HEALTH
                  </span>
                  <span className="font-semibold text-sm sm:text-base text-white">
                    Healthcare Claims Ingest
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    v1.3.0-live
                  </span>
                </div>
              </div>

              {/* Interactive Mode Switcher Tabs */}
              <div className="flex items-center bg-slate-900 p-1 rounded-xl border border-slate-800 overflow-x-auto">
                <button
                  onClick={() => setActiveDemoTab('builder')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    activeDemoTab === 'builder'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>1. Visual Spec Builder</span>
                </button>
                <button
                  onClick={() => setActiveDemoTab('validator')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    activeDemoTab === 'validator'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>2. Live File Validator</span>
                </button>
                <button
                  onClick={() => setActiveDemoTab('doc')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    activeDemoTab === 'doc'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>3. Partner Spec Doc</span>
                </button>
              </div>
            </div>

            {/* TAB 1: VISUAL SPEC BUILDER */}
            {activeDemoTab === 'builder' && (
              <VisualSpecBuilder
                fields={fields}
                selectedField={selectedField}
                selectedFieldId={selectedFieldId}
                setSelectedFieldId={setSelectedFieldId}
                onUpdateField={updateField}
                onAddField={addField}
                onDeleteField={deleteField}
                onReorderFields={reorderFields}
                setActiveDemoTab={setActiveDemoTab}
                getTypeBadgeStyle={getTypeBadgeStyle}
              />
            )}

            {/* TAB 2: LIVE FILE VALIDATOR */}
            {activeDemoTab === 'validator' && (
              <LiveFileValidator
                validatorState={validatorState}
                runValidationSimulation={runValidationSimulation}
                scanProgress={scanProgress}
              />
            )}

            {/* TAB 3: PARTNER SPEC DOC (AUDIENCE FILTERED) */}
            {activeDemoTab === 'doc' && (
              <PartnerSpecDocument
                fields={fields}
                docAudience={docAudience}
                setDocAudience={setDocAudience}
                copiedMarkdown={copiedMarkdown}
                handleCopyDoc={handleCopyDoc}
                getTypeBadgeStyle={getTypeBadgeStyle}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
