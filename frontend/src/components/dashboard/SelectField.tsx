import React from "react";

import type { SelectOption } from "@/types/accounts";

interface SelectFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  emptyLabel?: string;
}

export const SelectField = (props: SelectFieldProps) => {
  const { label, value, onChange, options, emptyLabel } = props;

  return (
    <label className="block">
      <span className="block text-xs font-medium text-slate-700">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
      >
        {emptyLabel && <option value="">{emptyLabel}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
};
