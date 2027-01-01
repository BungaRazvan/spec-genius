import type { DemoField, DocAudience } from './demoTypes';
import {
  Check,
  Copy
} from 'lucide-react';

type PartnerSpecDocumentProps = {
  fields: DemoField[];
  docAudience: DocAudience;
  setDocAudience: (audience: DocAudience) => void;
  copiedMarkdown: boolean;
  handleCopyDoc: () => void;
  getTypeBadgeStyle: (type: string) => string;
};

export default function PartnerSpecDocument({
  fields,
  docAudience,
  setDocAudience,
  copiedMarkdown,
  handleCopyDoc,
  getTypeBadgeStyle,
}: PartnerSpecDocumentProps) {
  return (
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
                Both notes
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
                    ? 'bg-brand-600 text-brand-foreground shadow-2xs'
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
              <div className="text-xs font-mono text-brand-700 font-semibold uppercase">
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
            {fields.map((f, index) => (
              <div
                key={f.id}
                className="p-4 rounded-xl border border-slate-200/90 bg-slate-50/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-400">
                      #{index + 1}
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
                    {f.nullable && (
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                        Nullable
                      </span>
                    )}
                    {f.sensitivity !== 'none' && (
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                        {f.sensitivity.toUpperCase()}
                      </span>
                    )}
                  </div>
                  <code className="text-xs font-mono text-slate-600">
                    {f.rule}
                  </code>
                </div>
                {f.sampleValue && (
                  <p className="mb-2 text-xs text-slate-500">
                    Example: <code className="font-mono">{f.sampleValue}</code>
                  </p>
                )}

                <div className="space-y-1.5 text-xs">
                  {(docAudience === 'all' || docAudience === 'business') && (
                    <div className="flex items-start gap-2 text-slate-700">
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold text-[10px] shrink-0 mt-0.5">
                        Business
                      </span>
                      <span>{f.bizNote || 'No business guidance has been added.'}</span>
                    </div>
                  )}
                  {(docAudience === 'all' || docAudience === 'technical') && (
                    <div className="flex items-start gap-2 text-slate-700 font-mono">
                      <span className="px-1.5 py-0.5 rounded bg-brand-100 text-brand-900 font-sans font-semibold text-[10px] shrink-0 mt-0.5">
                        Technical
                      </span>
                      <span>{f.techNote || 'No technical instructions have been added.'}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
