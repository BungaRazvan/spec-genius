import {
  Building2,
  Stethoscope,
  Workflow
} from 'lucide-react';

export default function LandingIndustries() {
  return (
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
  );
}
