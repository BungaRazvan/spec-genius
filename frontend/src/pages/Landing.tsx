import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  FileText,
  ShieldCheck,
  GitBranch,
  Download,
  Upload,
  GripVertical,
  Briefcase,
  Code2,
  Layers,
  Play,
  RotateCcw,
  Check,
  X,
  Building2,
  Stethoscope,
  Workflow,
  Terminal,
  Eye,
  Lock,
  ChevronRight,
  Menu,
  FileCode2,
  Copy,
  SlidersHorizontal
} from 'lucide-react';

// Initial interactive schema fields for the Hero Live Demo
const INITIAL_DEMO_FIELDS = [
  {
    id: 'f1',
    pos: 1,
    col: 'A',
    name: 'claim_id',
    label: 'Claim Identifier',
    type: 'string',
    required: true,
    rule: '^CLM-[A-Z0-9]{6,12}$',
    bizNote: 'Unique payer claim reference. Must match the daily remittance summary total.',
    techNote: 'ASCII uppercase only; strip whitespace before regex check. Primary deduplication key.'
  },
  {
    id: 'f2',
    pos: 2,
    col: 'B',
    name: 'service_date',
    label: 'Date of Service',
    type: 'date',
    required: true,
    rule: 'YYYY-MM-DD',
    bizNote: 'Date patient received care. Claims older than 180 days require manual override.',
    techNote: 'ISO-8601 strict string. Reject Excel serial dates (e.g., 45624) or MM/DD/YY.'
  },
  {
    id: 'f3',
    pos: 3,
    col: 'C',
    name: 'billed_amount',
    label: 'Total Billed ($)',
    type: 'decimal',
    required: true,
    rule: 'min: 0.01 | scale: 2',
    bizNote: 'Gross charge prior to contractual adjustments or patient copay deductions.',
    techNote: 'Numeric decimal(12,2). Strip leading "$" and thousands commas on CSV ingest.'
  },
  {
    id: 'f4',
    pos: 4,
    col: 'D',
    name: 'claim_status',
    label: 'Adjudication Status',
    type: 'enum',
    required: true,
    rule: 'PENDING | APPROVED | DENIED',
    bizNote: 'Current clearinghouse adjudication state at the 6:00 PM EST batch cutoff.',
    techNote: 'Case-sensitive uppercase enum. Map legacy "PAID" values to "APPROVED" upstream.'
  },
  {
    id: 'f5',
    pos: 5,
    col: 'E',
    name: 'member_mrn',
    label: 'Member MRN',
    type: 'string',
    required: false,
    rule: '^[0-9]{8}$ | PHI',
    bizNote: 'Optional for out-of-network encounters; mandatory for HMO capitated plans.',
    techNote: 'Format Excel column as "@" text so leading zeros (e.g., 00419283) are preserved.'
  }
];

const BROKEN_FILE_REPORT = {
  fileName: 'acme_claims_nov28.csv',
  expectedPattern: 'ACME_CLAIMS_20261128_001.csv',
  rowsScanned: 1420,
  status: 'failed',
  errors: [
    {
      row: 'Filename',
      field: 'file_pattern',
      value: 'acme_claims_nov28.csv',
      issue: 'Does not match {client_code}_CLAIMS_{YYYYMMDD}_{batch_seq}.csv'
    },
    {
      row: 'Row 14',
      field: 'service_date',
      value: '"11/28/26"',
      issue: 'Invalid date format. Expected strict ISO YYYY-MM-DD'
    },
    {
      row: 'Row 22',
      field: 'billed_amount',
      value: 'null / empty',
      issue: 'Required field missing value (min: 0.01)'
    },
    {
      row: 'Row 89',
      field: 'claim_status',
      value: '"PAID"',
      issue: 'Value not in allowed enum [PENDING, APPROVED, DENIED]'
    }
  ]
};

const CLEAN_FILE_REPORT = {
  fileName: 'ACME_CLAIMS_20261128_001.csv',
  expectedPattern: 'ACME_CLAIMS_20261128_001.csv',
  rowsScanned: 1420,
  status: 'passed',
  errors: []
};

export default function App() {
  // Interactive Hero Demo State
  const [activeDemoTab, setActiveDemoTab] = useState('builder'); // 'builder' | 'validator' | 'doc'
  const [fields, setFields] = useState(INITIAL_DEMO_FIELDS);
  const [selectedFieldId, setSelectedFieldId] = useState('f2');
  const [docAudience, setDocAudience] = useState('all'); // 'all' | 'business' | 'technical'
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);

  // Validator Demo State
  const [validatorState, setValidatorState] = useState('broken'); // 'idle' | 'scanning' | 'broken' | 'clean'
  const [scanProgress, setScanProgress] = useState(100);

  // Early Access Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalSubmitted, setModalSubmitted] = useState(false);
  const [leadEmail, setLeadEmail] = useState('');
  const [leadCompany, setLeadCompany] = useState('');
  const [leadRole, setLeadRole] = useState('Data Engineering');
  const [leadFormat, setLeadFormat] = useState('CSV & Excel');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const selectedField = fields.find((f) => f.id === selectedFieldId) || fields[0];

  const toggleFieldRequired = (id, e) => {
    e.stopPropagation();
    setFields((prev) =>
      prev.map((f) => (f.id === id ? { ...f, required: !f.required } : f))
    );
  };

  const runValidationSimulation = (targetType) => {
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

  const openEarlyAccess = (preselectedRole) => {
    if (preselectedRole) setLeadRole(preselectedRole);
    setModalSubmitted(false);
    setIsModalOpen(true);
  };

  const handleLeadSubmit = (e) => {
    e.preventDefault();
    if (!leadEmail.trim()) return;
    setModalSubmitted(true);
  };

  const getTypeBadgeStyle = (type) => {
    switch (type) {
      case 'string':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      case 'date':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'decimal':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'enum':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans antialiased selection:bg-indigo-100 selection:text-indigo-900">
      {/* 1. STICKY NAVIGATION BAR */}
      <header className="sticky top-0 z-40 w-full bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo Mark & Wordmark */}
          <a href="#" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-sm shadow-indigo-600/20 group-hover:bg-indigo-700 transition-colors">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-950 tracking-tight text-lg">
                Spec Genius
              </span>
              <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-medium uppercase tracking-wider bg-slate-100 text-slate-600 rounded border border-slate-200">
                v1.3
              </span>
            </div>
          </a>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a href="#live-demo" className="hover:text-slate-950 transition-colors">
              Live Demo
            </a>
            <a href="#how-it-works" className="hover:text-slate-950 transition-colors">
              How It Works
            </a>
            <a href="#features" className="hover:text-slate-950 transition-colors">
              Capabilities
            </a>
            <a href="#industries" className="hover:text-slate-950 transition-colors">
              For Teams
            </a>
          </nav>

          {/* Desktop Right CTAs */}
          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={() => openEarlyAccess()}
              className="px-3.5 py-2 text-sm font-medium text-slate-600 hover:text-slate-950 transition-colors"
            >
              Sign In
            </button>
            <button
              onClick={() => openEarlyAccess()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm shadow-indigo-600/20 transition-all cursor-pointer"
            >
              <span>Start Free</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-slate-200 bg-white px-4 pt-2 pb-5 space-y-3">
            <a
              href="#live-demo"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-slate-700"
            >
              Live Demo
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-slate-700"
            >
              How It Works
            </a>
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-slate-700"
            >
              Capabilities
            </a>
            <a
              href="#industries"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-slate-700"
            >
              For Teams
            </a>
            <div className="pt-2 flex flex-col gap-2">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  openEarlyAccess();
                }}
                className="w-full py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold"
              >
                Start Free / Join Waitlist
              </button>
            </div>
          </div>
        )}
      </header>

      {/* 2. HERO SECTION */}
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
              Turn sample CSV, Excel, or JSON files into living data specs in seconds. Give partners one-click sample templates, dual Business &amp; Technical notes, and instant pre-flight file validation.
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
                onClick={() => openEarlyAccess()}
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
                <div className="bg-slate-50/70">
                  {/* Compact File Naming Rule Bar */}
                  <div className="px-4 sm:px-6 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                        <FileCode2 className="w-3.5 h-3.5 text-indigo-600" />
                        Filename Pattern:
                      </span>
                      <code className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-indigo-700 font-medium">
                        {'{client_code}_CLAIMS_{YYYYMMDD}_{batch_seq}.csv'}
                      </code>
                    </div>
                    <div className="flex items-center gap-2 text-slate-500">
                      <span>Example output:</span>
                      <code className="font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        ACME_CLAIMS_20261128_001.csv
                      </code>
                    </div>
                  </div>

                  {/* Main Split Workspace: Table Left + Live Dual-Note Inspector Right */}
                  <div className="grid grid-cols-1 lg:grid-cols-12">
                    {/* Left 8 Cols: Interactive Spec Table */}
                    <div className="lg:col-span-8 bg-white lg:border-r border-slate-200 overflow-x-auto">
                      <div className="px-4 sm:px-6 py-3 border-b border-slate-100 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 font-semibold text-xs border border-indigo-200/70">
                            Sheet 1: Claims_Header
                          </span>
                          <span className="text-xs text-slate-400 hidden sm:inline">
                            Click any row or note pill to inspect dual notes
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-slate-500">
                          {fields.length} columns defined
                        </span>
                      </div>

                      <table className="w-full text-left border-collapse min-w-[600px]">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            <th className="py-2.5 pl-4 pr-2 w-16">Pos</th>
                            <th className="py-2.5 px-3">Canonical Field</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3 text-center">Req</th>
                            <th className="py-2.5 px-3">Validation Rule</th>
                            <th className="py-2.5 pl-3 pr-4 text-right">Dual Notes</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {fields.map((field) => {
                            const isSelected = field.id === selectedFieldId;
                            return (
                              <tr
                                key={field.id}
                                onClick={() => setSelectedFieldId(field.id)}
                                className={`transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-indigo-50/60'
                                    : 'hover:bg-slate-50/90'
                                }`}
                              >
                                <td className="py-3 pl-4 pr-2">
                                  <div className="flex items-center gap-1.5 text-slate-400">
                                    <GripVertical className="w-3.5 h-3.5 text-slate-300" />
                                    <span className="font-mono text-xs font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                                      {field.pos}/{field.col}
                                    </span>
                                  </div>
                                </td>
                                <td className="py-3 px-3">
                                  <div className="font-mono text-xs sm:text-sm font-semibold text-slate-900">
                                    {field.name}
                                  </div>
                                  <div className="text-xs text-slate-500">
                                    {field.label}
                                  </div>
                                </td>
                                <td className="py-3 px-3">
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-medium border ${getTypeBadgeStyle(
                                      field.type
                                    )}`}
                                  >
                                    {field.type}
                                  </span>
                                </td>
                                <td className="py-3 px-3 text-center">
                                  <button
                                    onClick={(e) => toggleFieldRequired(field.id, e)}
                                    title="Toggle Required"
                                    className={`w-8 h-4.5 rounded-full transition-colors inline-flex items-center p-0.5 cursor-pointer ${
                                      field.required ? 'bg-indigo-600' : 'bg-slate-200'
                                    }`}
                                  >
                                    <span
                                      className={`w-3.5 h-3.5 rounded-full bg-white shadow-2xs transform transition-transform ${
                                        field.required ? 'translate-x-3.5' : 'translate-x-0'
                                      }`}
                                    />
                                  </button>
                                </td>
                                <td className="py-3 px-3">
                                  <code className="text-xs font-mono text-slate-700 bg-slate-100/90 px-2 py-0.5 rounded border border-slate-200/70">
                                    {field.rule}
                                  </code>
                                </td>
                                <td className="py-3 pl-3 pr-4 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                      <Briefcase className="w-2.5 h-2.5" />
                                      Biz
                                    </span>
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                      <Code2 className="w-2.5 h-2.5" />
                                      Tech
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Right 4 Cols: Contextual Field & Dual Note Inspector */}
                    <div className="lg:col-span-4 p-5 bg-slate-50/90 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
                          <div>
                            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                              Field Inspector • Col {selectedField.col}
                            </span>
                            <h3 className="font-mono font-bold text-base text-slate-950">
                              {selectedField.name}
                            </h3>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-mono font-semibold border ${getTypeBadgeStyle(
                              selectedField.type
                            )}`}
                          >
                            {selectedField.type}
                          </span>
                        </div>

                        {/* Business Note Card */}
                        <div className="mb-3.5 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/90">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 mb-1.5">
                            <Briefcase className="w-3.5 h-3.5 text-amber-600" />
                            <span>Business &amp; Operations Note</span>
                          </div>
                          <p className="text-xs text-amber-950/90 leading-relaxed">
                            {selectedField.bizNote}
                          </p>
                        </div>

                        {/* Technical Note Card */}
                        <div className="mb-4 p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200/90">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-950 mb-1.5">
                            <Code2 className="w-3.5 h-3.5 text-indigo-600" />
                            <span>Technical &amp; Parser Note</span>
                          </div>
                          <p className="text-xs text-indigo-950/90 leading-relaxed font-mono">
                            {selectedField.techNote}
                          </p>
                        </div>
                      </div>

                      {/* Format Bindings Summary */}
                      <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          JSON Path:{' '}
                          <code className="font-mono text-slate-800 font-semibold">
                            $.claims[].{selectedField.name}
                          </code>
                        </span>
                        <button
                          onClick={() => setActiveDemoTab('validator')}
                          className="text-indigo-600 hover:text-indigo-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>Test Validator</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: LIVE FILE VALIDATOR */}
              {activeDemoTab === 'validator' && (
                <div className="p-6 sm:p-8 bg-slate-50/60">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left Control Panel */}
                    <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
                      <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-indigo-600 font-semibold mb-2">
                        <ShieldCheck className="w-4 h-4" />
                        <span>Pre-Flight Contract Gate</span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-950 mb-2">
                        Catch partner file errors before ingestion
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-5">
                        Test how Spec Genius validates incoming filenames, Excel date traps, missing amounts, and invalid enums in milliseconds.
                      </p>

                      <div className="space-y-2.5">
                        <button
                          onClick={() => runValidationSimulation('broken')}
                          className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-all cursor-pointer ${
                            validatorState === 'broken'
                              ? 'bg-rose-50/80 border-rose-300 text-rose-950 shadow-2xs'
                              : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                              <AlertTriangle className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="text-xs font-bold">
                                Run Broken Partner File
                              </div>
                              <div className="text-[11px] font-mono text-slate-500">
                                acme_claims_nov28.csv (4 errors)
                              </div>
                            </div>
                          </div>
                          <Play className="w-4 h-4 text-rose-600 shrink-0" />
                        </button>

                        <button
                          onClick={() => runValidationSimulation('clean')}
                          className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-all cursor-pointer ${
                            validatorState === 'clean'
                              ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950 shadow-2xs'
                              : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                              <CheckCircle2 className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="text-xs font-bold">
                                Run Compliant Sample File
                              </div>
                              <div className="text-[11px] font-mono text-slate-500">
                                ACME_CLAIMS_20261128_001.csv
                              </div>
                            </div>
                          </div>
                          <Play className="w-4 h-4 text-emerald-600 shrink-0" />
                        </button>
                      </div>
                    </div>

                    {/* Right Validation Report Output */}
                    <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                      {validatorState === 'scanning' ? (
                        <div className="p-12 text-center">
                          <div className="w-10 h-10 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin mx-auto mb-4" />
                          <div className="text-sm font-semibold text-slate-900 mb-1">
                            Validating schema, regex rules &amp; filename pattern...
                          </div>
                          <div className="w-48 h-1.5 bg-slate-100 rounded-full mx-auto overflow-hidden">
                            <div
                              className="h-full bg-indigo-600 transition-all duration-200"
                              style={{ width: `${scanProgress}%` }}
                            />
                          </div>
                        </div>
                      ) : validatorState === 'broken' ? (
                        <div>
                          <div className="px-5 py-4 bg-rose-50/90 border-b border-rose-200 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <XCircle className="w-5 h-5 text-rose-600" />
                              <div>
                                <div className="text-sm font-bold text-rose-950">
                                  Validation Failed • 4 Blocking Contract Violations
                                </div>
                                <div className="text-xs font-mono text-rose-700">
                                  File: {BROKEN_FILE_REPORT.fileName} ({BROKEN_FILE_REPORT.rowsScanned.toLocaleString()} rows scanned)
                                </div>
                              </div>
                            </div>
                            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-rose-600 text-white">
                              REJECTED
                            </span>
                          </div>

                          <div className="divide-y divide-slate-100">
                            {BROKEN_FILE_REPORT.errors.map((err, idx) => (
                              <div
                                key={idx}
                                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-slate-50"
                              >
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-slate-900 text-white text-[11px]">
                                      {err.row}
                                    </span>
                                    <code className="font-mono font-semibold text-indigo-700">
                                      {err.field}
                                    </code>
                                    <span className="text-slate-400">→</span>
                                    <code className="font-mono bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.5 rounded">
                                      {err.value}
                                    </code>
                                  </div>
                                  <p className="text-slate-600">{err.issue}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="px-5 py-4 bg-emerald-50/90 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                              <div>
                                <div className="text-sm font-bold text-emerald-950">
                                  100% Contract Compliant • Ready for Ingestion
                                </div>
                                <div className="text-xs font-mono text-emerald-700">
                                  File: {CLEAN_FILE_REPORT.fileName} ({CLEAN_FILE_REPORT.rowsScanned.toLocaleString()} rows verified)
                                </div>
                              </div>
                            </div>
                            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-emerald-600 text-white">
                              PASSED
                            </span>
                          </div>

                          <div className="p-6 space-y-3 text-xs">
                            <div className="flex items-center justify-between py-2 border-b border-slate-100">
                              <span className="text-slate-600 font-medium">
                                Filename Pattern Check
                              </span>
                              <span className="font-mono text-emerald-700 font-semibold flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> Matched ACME_CLAIMS_20261128_001.csv
                              </span>
                            </div>
                            <div className="flex items-center justify-between py-2 border-b border-slate-100">
                              <span className="text-slate-600 font-medium">
                                Header Order &amp; Required Columns
                              </span>
                              <span className="font-mono text-emerald-700 font-semibold flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> 5 / 5 Columns Verified
                              </span>
                            </div>
                            <div className="flex items-center justify-between py-2">
                              <span className="text-slate-600 font-medium">
                                Type, Date &amp; Enum Constraints
                              </span>
                              <span className="font-mono text-emerald-700 font-semibold flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> 0 Violations across 1,420 rows
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: PARTNER SPEC DOC (AUDIENCE FILTERED) */}
              {activeDemoTab === 'doc' && (
                <div className="p-6 sm:p-8 bg-slate-50/70">
                  <div className="max-w-4xl mx-auto bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                    {/* Doc Toolbar */}
                    <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-600">
                          Audience View:
                        </span>
                        <div className="inline-flex rounded-lg bg-slate-200/70 p-0.5">
                          <button
                            onClick={() => setDocAudience('all')}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                              docAudience === 'all'
                                ? 'bg-white text-slate-950 shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            All Notes (Biz + Tech)
                          </button>
                          <button
                            onClick={() => setDocAudience('business')}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                              docAudience === 'business'
                                ? 'bg-amber-500 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Business View
                          </button>
                          <button
                            onClick={() => setDocAudience('technical')}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                              docAudience === 'technical'
                                ? 'bg-indigo-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Technical View
                          </button>
                        </div>
                      </div>

                      <button
                        onClick={handleCopyDoc}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                      >
                        {copiedMarkdown ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-700">Copied Markdown!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-slate-500" />
                            <span>Copy Partner Spec</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Rendered Read-Only Spec Document */}
                    <div className="p-6 sm:p-8 space-y-6">
                      <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-mono text-indigo-600 font-semibold uppercase">
                            Partner Data Exchange Specification
                          </div>
                          <h3 className="text-xl font-bold text-slate-950">
                            Healthcare Claims Ingest (v1.3.0)
                          </h3>
                        </div>
                        <div className="text-xs font-mono bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700">
                          File: {'{client_code}_CLAIMS_{YYYYMMDD}_{batch_seq}.csv'}
                        </div>
                      </div>

                      <div className="space-y-3">
                        {fields.slice(0, 4).map((f) => (
                          <div
                            key={f.id}
                            className="p-4 rounded-xl border border-slate-200/90 bg-slate-50/40"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold text-slate-400">
                                  #{f.pos}
                                </span>
                                <code className="font-mono font-bold text-sm text-slate-950">
                                  {f.name}
                                </code>
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-mono border ${getTypeBadgeStyle(
                                    f.type
                                  )}`}
                                >
                                  {f.type}
                                </span>
                                {f.required && (
                                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                    Required
                                  </span>
                                )}
                              </div>
                              <code className="text-xs font-mono text-slate-600">
                                {f.rule}
                              </code>
                            </div>

                            <div className="space-y-1.5 text-xs">
                              {(docAudience === 'all' || docAudience === 'business') && (
                                <div className="flex items-start gap-2 text-slate-700">
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold text-[10px] shrink-0 mt-0.5">
                                    BIZ
                                  </span>
                                  <span>{f.bizNote}</span>
                                </div>
                              )}
                              {(docAudience === 'all' || docAudience === 'technical') && (
                                <div className="flex items-start gap-2 text-slate-700 font-mono">
                                  <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 font-sans font-semibold text-[10px] shrink-0 mt-0.5">
                                    TECH
                                  </span>
                                  <span>{f.techNote}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. PROBLEM VS SOLUTION COMPARISON */}
      <section className="py-20 sm:py-24 bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-14">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-indigo-600">
              Why Teams Switch
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
              Why teams ditch Word docs &amp; endless Slack threads
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Static specification documents rot the moment you email them. Spec Genius turns your data rules into an executable contract.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-5xl mx-auto">
            {/* The Old Way */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-7 sm:p-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold mb-5">
                <XCircle className="w-3.5 h-3.5" />
                <span>The Old Way • Static Docs &amp; Broken Batches</span>
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-4">
                Tribal knowledge, manual QA, and silent Excel corruption
              </h3>
              <ul className="space-y-4 text-sm text-slate-600">
                <li className="flex items-start gap-3">
                  <X className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-900">Outdated Word &amp; Confluence tables:</strong> Partners build against v1 while your ingestion pipeline expects v3.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <X className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-900">Spreadsheet formatting traps:</strong> Excel strips leading zeros from IDs, mangles ISO dates, and injects currency symbols.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <X className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-900">Weeks of back-and-forth emails:</strong> Engineers manually inspect failed CSVs and write custom QA scripts per client.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <X className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-900">Mixed audience confusion:</strong> Ops analysts drown in regex while developers miss critical SLA business rules.
                  </span>
                </li>
              </ul>
            </div>

            {/* The Spec Genius Way */}
            <div className="rounded-2xl border-2 border-indigo-600/20 bg-gradient-to-b from-indigo-50/40 via-white to-white p-7 sm:p-8 shadow-lg shadow-indigo-950/5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold mb-5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>The Spec Genius Way • Living Data Contracts</span>
              </div>
              <h3 className="text-xl font-bold text-slate-950 mb-4">
                One visual source of truth for docs, templates, and validation
              </h3>
              <ul className="space-y-4 text-sm text-slate-700">
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-950">Visual spreadsheet-style contract builder:</strong> Drag-and-drop columns, toggle required fields, and set rules without writing JSON Schema.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-950">1-Click valid &amp; edge-case sample files:</strong> Give partners compliant <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.csv</code>, <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.xlsx</code>, and <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.json</code> templates on day one.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-950">Automated pre-flight file checker:</strong> Pinpoint exact row numbers, invalid dates, and bad filenames before data hits your database.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-950">Dual Business &amp; Technical tracks:</strong> Toggle clean partner views between Business SLAs and Engineering parser specs.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 4. 3-STEP WORKFLOW */}
      <section id="how-it-works" className="py-20 sm:py-24 bg-slate-50/70 border-b border-slate-200/80 scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-16">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-indigo-600">
              Effortless Workflow
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
              From raw sample file to validated partner pipeline
            </h2>
            <p className="mt-3 text-base text-slate-600">
              No blank-page syndrome. Bootstrap a production-grade file contract in under three minutes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Step 01 */}
            <div className="relative bg-white rounded-2xl border border-slate-200 p-7 shadow-2xs">
              <div className="flex items-center justify-between mb-6">
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                  STEP 01
                </span>
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                  <Upload className="w-5 h-5" />
                </div>
              </div>
              <h3 className="text-lg font-bold text-slate-950 mb-2">
                Upload a Sample File
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-4">
                Drop an existing <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.csv</code>, <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.xlsx</code> workbook, or <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.json</code> payload. Spec Genius automatically infers headers, column positions, data types, and Excel cell formats.
              </p>
              <div className="pt-3 border-t border-slate-100 font-mono text-[11px] text-slate-500">
                Auto-detects dates, currency, enums &amp; leading zeros
              </div>
            </div>

            {/* Step 02 */}
            <div className="relative bg-white rounded-2xl border border-slate-200 p-7 shadow-2xs">
              <div className="flex items-center justify-between mb-6">
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                  STEP 02
                </span>
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
              </div>
              <h3 className="text-lg font-bold text-slate-950 mb-2">
                Refine Rules &amp; Dual Notes
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-4">
                Reorder columns via drag-and-drop, enforce regex or min/max bounds, configure tokenized client filename rules, and attach separate <span className="text-amber-700 font-medium">Business</span> and <span className="text-indigo-700 font-medium">Technical</span> notes.
              </p>
              <div className="pt-3 border-t border-slate-100 font-mono text-[11px] text-slate-500">
                Safe immutable versions with breaking-change diffs
              </div>
            </div>

            {/* Step 03 */}
            <div className="relative bg-white rounded-2xl border border-slate-200 p-7 shadow-2xs">
              <div className="flex items-center justify-between mb-6">
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                  STEP 03
                </span>
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
              </div>
              <h3 className="text-lg font-bold text-slate-950 mb-2">
                Share, Generate &amp; Validate
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-4">
                Export polished Markdown/PDF documentation, download compliant test files in all three formats, and run pre-flight validation on incoming partner batches.
              </p>
              <div className="pt-3 border-t border-slate-100 font-mono text-[11px] text-slate-500">
                Row-by-row error reports in milliseconds
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. CORE CAPABILITIES GRID (6 CRISP BENTO CARDS) */}
      <section id="features" className="py-20 sm:py-24 bg-white border-b border-slate-200/80 scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-16">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-indigo-600">
              Purpose-Built Capabilities
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
              Everything needed to govern file &amp; JSON contracts
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Designed specifically for the messy realities of multi-sheet Excel workbooks, batch CSV drops, and partner JSON payloads.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Card 1 */}
            <div className="rounded-2xl border border-slate-200 p-6 hover:border-indigo-300 transition-colors bg-white">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-950 mb-2">
                Auto-Schema Inference
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Upload any sample CSV, Excel sheet, or JSON file to instantly infer field names, types, nullability, and Excel <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">@</code> text formats.
              </p>
            </div>

            {/* Card 2 */}
            <div className="rounded-2xl border border-slate-200 p-6 hover:border-indigo-300 transition-colors bg-white">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
                <Briefcase className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-950 mb-2">
                Dual Business &amp; Technical Notes
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Keep SLA cutoff rules separate from parser encoding rules. Partners filter documentation by Business View, Technical View, or Both.
              </p>
            </div>

            {/* Card 3 */}
            <div className="rounded-2xl border border-slate-200 p-6 hover:border-indigo-300 transition-colors bg-white">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                <Terminal className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-950 mb-2">
                Tokenized Client File Naming
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Enforce standardized batch filenames like <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">{'{client_code}_{YYYYMMDD}.csv'}</code> with automatic regex compilation and validation.
              </p>
            </div>

            {/* Card 4 */}
            <div className="rounded-2xl border border-slate-200 p-6 hover:border-indigo-300 transition-colors bg-white">
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-4">
                <Download className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-950 mb-2">
                1-Click Sample &amp; Edge-Case Files
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Generate synthetic compliant <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.csv</code>, <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.xlsx</code>, or <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">.json</code> templates—or intentionally broken fixtures for QA testing.
              </p>
            </div>

            {/* Card 5 */}
            <div className="rounded-2xl border border-slate-200 p-6 hover:border-indigo-300 transition-colors bg-white">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-950 mb-2">
                Pre-Flight Partner File Validator
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Audit incoming files against column order, required rules, date formats, and enum lists with exact row-and-cell error diagnostics.
              </p>
            </div>

            {/* Card 6 */}
            <div className="rounded-2xl border border-slate-200 p-6 hover:border-indigo-300 transition-colors bg-white">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-4">
                <GitBranch className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-950 mb-2">
                Breaking vs. Additive Version Diffs
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Publish immutable spec versions with automatic visual schema diffs that flag breaking column changes and generate partner migration guides.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. BUILT FOR DATA-HEAVY INDUSTRIES */}
      <section id="industries" className="py-20 sm:py-24 bg-slate-50/70 border-b border-slate-200/80 scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-16">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-indigo-600">
              Built for Regulated &amp; High-Stakes Ops
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
              Cut partner onboarding from weeks to hours
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Wherever spreadsheets, batch feeds, and JSON payloads move critical data between organizations.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
            {/* Healthcare */}
            <div className="bg-white rounded-2xl border border-slate-200 p-7 flex flex-col justify-between shadow-2xs">
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                    <Stethoscope className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                    Healthcare &amp; Benefits
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-950 mb-2">
                  Eligibility Rosters &amp; Claims Feeds
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-5">
                  Prevent dropped leading zeros on Member MRNs, enforce strict ISO service dates, and tag PHI fields clearly for TPAs, payers, and clinic partners.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100 text-xs font-mono text-slate-500">
                Typical files: Member_Roster.xlsx, Claims_Batch.csv
              </div>
            </div>

            {/* Finance */}
            <div className="bg-white rounded-2xl border border-slate-200 p-7 flex flex-col justify-between shadow-2xs">
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Fintech &amp; Accounting
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-950 mb-2">
                  Daily Settlement &amp; Ledger Reconciliations
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-5">
                  Eliminate currency symbol parsing bugs, enforce 2-decimal precision bounds, and validate daily SFTP settlement drops before ledger posting.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100 text-xs font-mono text-slate-500">
                Typical files: Settlement_Recon.csv, Payouts.json
              </div>
            </div>

            {/* B2B Implementation & Ops */}
            <div className="bg-white rounded-2xl border border-slate-200 p-7 flex flex-col justify-between shadow-2xs">
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Workflow className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                    B2B SaaS Onboarding
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-950 mb-2">
                  Client Data Migrations &amp; Recurring Imports
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-5">
                  Empower implementation managers to hand every new enterprise customer a tailored template and self-serve file validator—without pulling engineers into every onboarding call.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100 text-xs font-mono text-slate-500">
                Typical files: Customer_Catalog.xlsx, Orders_Feed.csv
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. BOTTOM CONVERSION BANNER */}
      <section className="py-20 sm:py-24 bg-slate-950 text-white relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(#6366f1 1px, transparent 1px)',
            backgroundSize: '28px 28px'
          }}
        />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/30 text-indigo-300 text-xs font-semibold mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Early Access Now Open</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight mb-5">
            Ready to make broken partner files a thing of the past?
          </h2>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto mb-9 leading-relaxed">
            Join data engineers, implementation leads, and operations teams standardizing their CSV, Excel, and JSON contracts with Spec Genius.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => openEarlyAccess()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-base shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
            >
              <span>Request Early Access</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#live-demo"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 font-semibold text-base border border-slate-700 transition-all"
            >
              <Eye className="w-4 h-4" />
              <span>Explore Live Demo Above</span>
            </a>
          </div>
        </div>
      </section>

      {/* CLEAN FOOTER */}
      <footer className="bg-white border-t border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
              <FileSpreadsheet className="w-3.5 h-3.5" />
            </div>
            <span className="font-bold text-slate-950 tracking-tight">
              Spec Genius
            </span>
            <span className="text-xs text-slate-400 ml-2">
              © {new Date().getFullYear()} Spec Genius. All rights reserved.
            </span>
          </div>

          <div className="flex items-center gap-6 text-xs font-medium text-slate-500">
            <a href="#live-demo" className="hover:text-slate-900 transition-colors">
              Interactive Demo
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 transition-colors">
              Workflow
            </a>
            <a href="#features" className="hover:text-slate-900 transition-colors">
              Capabilities
            </a>
            <button
              onClick={() => openEarlyAccess()}
              className="text-indigo-600 hover:text-indigo-700 font-semibold cursor-pointer"
            >
              Join Waitlist
            </button>
          </div>
        </div>
      </footer>

      {/* EARLY ACCESS / WAITLIST MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>

            {!modalSubmitted ? (
              <form onSubmit={handleLeadSubmit} className="p-6 sm:p-7">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-4">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Early Access Onboarding</span>
                </div>
                <h3 className="text-xl font-extrabold text-slate-950 mb-1.5">
                  Get early access to Spec Genius
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mb-5">
                  Tell us a bit about your file workflows and we&apos;ll send over your workspace invite.
                </p>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Work Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={leadEmail}
                      onChange={(e) => setLeadEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Company / Team Name
                    </label>
                    <input
                      type="text"
                      value={leadCompany}
                      onChange={(e) => setLeadCompany(e.target.value)}
                      placeholder="e.g., Acme Health Systems"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Primary Role
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        'Data Engineering',
                        'Implementation / Onboarding',
                        'Operations / Finance',
                        'Product / Engineering'
                      ].map((role) => (
                        <button
                          type="button"
                          key={role}
                          onClick={() => setLeadRole(role)}
                          className={`px-3 py-2 rounded-lg border text-xs font-medium text-left transition-all cursor-pointer ${
                            leadRole === role
                              ? 'bg-indigo-50 border-indigo-600 text-indigo-800 font-semibold'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {role}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Most Frequent Exchange Format
                    </label>
                    <select
                      value={leadFormat}
                      onChange={(e) => setLeadFormat(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    >
                      <option>CSV &amp; Excel (.xlsx)</option>
                      <option>CSV + JSON Payloads</option>
                      <option>Multi-Sheet Excel Workbooks</option>
                      <option>All Three (CSV, Excel &amp; JSON)</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="mt-6 w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
                >
                  Request Workspace Invite
                </button>
              </form>
            ) : (
              <div className="p-7 text-center">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-extrabold text-slate-950 mb-2">
                  You&apos;re on the priority list!
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-5">
                  We&apos;ve reserved an early-access spot for{' '}
                  <span className="font-semibold text-slate-900">{leadEmail}</span>{' '}
                  ({leadRole}). Check your inbox shortly for your onboarding link.
                </p>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Back to Spec Genius
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}