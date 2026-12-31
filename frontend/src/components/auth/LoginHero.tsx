import React from "react";

export const LoginHero = () => (
  <section className="pb-10">
    <div className="mb-6 inline-flex items-center rounded-full border border-indigo-100 bg-white px-3 py-1 text-xs font-semibold text-indigo-700 shadow-sm">
      <span className="mr-2 text-indigo-500">✦</span> Data contracts for CSV,
      Excel & JSON
    </div>
    <h1 className="max-w-3xl text-5xl font-black leading-[1.05] tracking-tight text-slate-950 md:text-[64px]">
      Stop broken spreadsheets
      <span className="block text-indigo-600">from breaking imports.</span>
    </h1>
    <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">
      Turn sample files into living data specs in seconds. Give partners a clear
      contract and validate files before they reach production.
    </p>
    <div className="mt-8 flex flex-wrap gap-6 text-sm text-slate-600">
      <span>✓ No-code visual builder</span>
      <span>✓ CSV, XLSX, JSON exports</span>
      <span>✓ Built for operational teams</span>
    </div>
  </section>
);
