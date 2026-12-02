import React from "react";
import type { SelectOption } from "../../types/accounts";

type FormSelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & {
  options: SelectOption[];
  invalid?: boolean;
};

export const FormSelect = React.forwardRef<
  HTMLSelectElement,
  FormSelectProps
>(({ options, className = "", invalid = false, children, ...props }, ref) => (
  <select
    ref={ref}
    {...props}
    {...(invalid ? { "aria-invalid": true } : {})}
    className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none ${
      invalid
        ? "border-red-300 focus:border-red-500"
        : "border-slate-200 focus:border-indigo-500"
    } disabled:bg-slate-50 ${className}`}
  >
    {children}
    {options.map((option) => (
      <option key={option.value} value={option.value}>
        {option.label}
      </option>
    ))}
  </select>
));

FormSelect.displayName = "FormSelect";
