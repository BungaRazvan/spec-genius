import React from "react";

interface FlagToggleProps {
  label: string;
  hint: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}

export const FlagToggle = (props: FlagToggleProps) => {
  const { label, hint, checked, disabled, onChange } = props;

  return (
    <label
      title={hint}
      className="inline-flex cursor-pointer items-center justify-center"
    >
      <input
        type="checkbox"
        disabled={disabled}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-label={label}
        title={hint}
        className="peer sr-only"
      />
      <span
        className={`relative h-4 w-7 rounded-full transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-3 after:w-3 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-3 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-500 ${
          checked ? "bg-indigo-600" : "bg-slate-200"
        }`}
      />
    </label>
  );
};
