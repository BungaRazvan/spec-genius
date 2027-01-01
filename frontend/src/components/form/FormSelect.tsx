import React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type FormSelectProps<T extends Record<string, any>> = {
  options: T[];
  labelKey?: keyof T;
  valueKey?: keyof T;
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (event: { target: { value: string } }) => void;
  "aria-label"?: string;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  optionComponent?: React.ComponentType<{ option: T }>;
};

export function FormSelect<T extends Record<string, any>>({
  options,
  labelKey = "label",
  valueKey = "value",
  value,
  defaultValue,
  onChange,
  placeholder = "Select...",
  disabled = false,
  invalid = false,
  className = "",
  optionComponent: OptionComponent,
  "aria-label": ariaLabel,
}: FormSelectProps<T>) {
  return (
    <Select
      value={value !== undefined ? String(value) : undefined}
      defaultValue={
        defaultValue !== undefined ? String(defaultValue) : undefined
      }
      onValueChange={(newValue) => {
        if (!onChange) return;
        // Pass a native-like event object so `e.target.value` works seamlessly
        onChange({ target: { value: newValue } });
      }}
      disabled={disabled}
    >
      <SelectTrigger
        size="sm"
        aria-label={ariaLabel}
        {...(invalid ? { "aria-invalid": true } : {})}
        className={`!h-7 w-auto gap-1.5 rounded-md border px-2.5 py-0 text-xs font-medium shadow-none transition-colors focus:ring-1 focus:ring-brand-500 ${
          invalid
            ? "border-red-300 focus:ring-red-500"
            : "border-border bg-subtle/80 text-body hover:bg-muted"
        } ${className}`}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>

      <SelectContent
        position="popper"
        sideOffset={4}
        className="z-50 min-w-[160px] rounded-md border border-border bg-card p-1 text-foreground shadow-md"
      >
        {options.map((option) => {
          const itemValue = String(option[valueKey]);
          const itemLabel = String(option[labelKey] ?? "");

          return (
            <SelectItem
              key={itemValue}
              value={itemValue}
              className="relative flex w-full cursor-pointer select-none items-center rounded-sm py-1.5 pl-2 pr-7 text-xs outline-none focus:bg-muted focus:text-foreground"
            >
              {OptionComponent ? (
                <OptionComponent option={option} />
              ) : (
                itemLabel
              )}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
