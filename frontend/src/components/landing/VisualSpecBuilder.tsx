import React from 'react';
import type { DemoField, DemoTab } from './demoTypes';
import {
  GripVertical,
  Briefcase,
  Code2,
  ChevronRight,
  FileCode2
} from 'lucide-react';

type VisualSpecBuilderProps = {
  fields: DemoField[];
  selectedField: DemoField;
  selectedFieldId: string;
  setSelectedFieldId: (id: string) => void;
  toggleFieldRequired: (id: string, event: React.MouseEvent<HTMLButtonElement>) => void;
  setActiveDemoTab: (tab: DemoTab) => void;
  getTypeBadgeStyle: (type: string) => string;
};

export default function VisualSpecBuilder({
  fields,
  selectedField,
  selectedFieldId,
  setSelectedFieldId,
  toggleFieldRequired,
  setActiveDemoTab,
  getTypeBadgeStyle,
}: VisualSpecBuilderProps) {
  return (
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
  );
}
