import React from 'react';
import {
  CheckCircle2,
  Sparkles,
  Check,
  X
} from 'lucide-react';

type LandingEarlyAccessModalProps = {
  isOpen: boolean;
  modalSubmitted: boolean;
  leadEmail: string;
  leadCompany: string;
  leadRole: string;
  leadFormat: string;
  onClose: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  setLeadEmail: (value: string) => void;
  setLeadCompany: (value: string) => void;
  setLeadRole: (value: string) => void;
  setLeadFormat: (value: string) => void;
};

export default function LandingEarlyAccessModal({
  isOpen,
  modalSubmitted,
  leadEmail,
  leadCompany,
  leadRole,
  leadFormat,
  onClose,
  onSubmit,
  setLeadEmail,
  setLeadCompany,
  setLeadRole,
  setLeadFormat,
}: LandingEarlyAccessModalProps) {
  return isOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>

            {!modalSubmitted ? (
              <form onSubmit={onSubmit} className="p-6 sm:p-7">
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
                  onClick={onClose}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Back to Spec Genius
                </button>
              </div>
            )}
      </div>
    </div>
  ) : null;
}
