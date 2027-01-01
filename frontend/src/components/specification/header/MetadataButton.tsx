import React from "react";

// Full class names, so Tailwind can find them at build time.
const OPEN_CLASSES = {
  amber: "border-amber-300 bg-amber-50 text-amber-900",
  indigo: "border-brand-300 bg-brand-50 text-brand-900",
  slate: "border-line-strong bg-card text-foreground",
  emerald: "border-emerald-300 bg-emerald-50 text-emerald-900",
};

interface MetadataButtonProps {
  isOpen: boolean;
  onToggle: () => void;
  color: keyof typeof OPEN_CLASSES;
  children: React.ReactNode;
}

export const MetadataButton = (props: MetadataButtonProps) => {
  const { isOpen, onToggle, color, children } = props;

  return (
    <button
      type="button"
      onClick={onToggle}
      className={`inline-flex max-w-full items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
        isOpen
          ? OPEN_CLASSES[color]
          : "border-border bg-subtle text-body hover:bg-muted"
      }`}
    >
      {children}
      <span aria-hidden="true">{isOpen ? "−" : "+"}</span>
    </button>
  );
};
