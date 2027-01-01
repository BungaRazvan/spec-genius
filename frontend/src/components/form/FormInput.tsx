import React from "react";

type FormInputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean;
};

export const FormInput = React.forwardRef<HTMLInputElement, FormInputProps>(
  ({ className = "", invalid = false, ...props }, ref) => (
    <input
      ref={ref}
      {...props}
      {...(invalid ? { "aria-invalid": true } : {})}
      className={`w-full rounded-md border px-3 py-2 text-sm focus:outline-none ${
        invalid
          ? "border-red-300 focus:border-red-500"
          : "border-border focus:border-brand-500"
      } disabled:bg-subtle ${className}`}
    />
  ),
);

FormInput.displayName = "FormInput";
