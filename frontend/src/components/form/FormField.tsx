import React from "react";

interface FormFieldProps {
  label: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  htmlFor,
  hint,
  error,
  children,
  className = "space-y-1",
}) => (
  <label className={className} htmlFor={htmlFor}>
    <span className="block text-xs font-semibold text-body">{label}</span>
    {children}
    {hint && <span className="block text-[11px] text-muted-foreground">{hint}</span>}
    {error && (
      <span role="alert" className="block text-[11px] text-red-700">
        {error}
      </span>
    )}
  </label>
);
