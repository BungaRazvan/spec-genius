import React from "react";

interface TextFieldProps {
  label: string;
  type: "text" | "email" | "password";
  value: string;
  onChange: (value: string) => void;
}

export const TextField = ({ label, type, value, onChange }: TextFieldProps) => (
  <label className="block">
    <span className="block text-xs font-medium text-slate-700">{label}</span>
    <input
      type={type}
      required
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
    />
  </label>
);
