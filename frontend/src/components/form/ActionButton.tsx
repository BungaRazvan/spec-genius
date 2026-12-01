import React from "react";

type ActionButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger";
  loading?: boolean;
  loadingLabel?: React.ReactNode;
};

export const ActionButton: React.FC<ActionButtonProps> = ({
  variant = "secondary",
  loading = false,
  loadingLabel,
  disabled,
  className = "",
  children,
  ...props
}) => {
  const variantClass = {
    primary: "bg-indigo-600 text-white hover:bg-indigo-700",
    secondary:
      "border border-slate-200 text-slate-700 hover:border-indigo-200 hover:bg-indigo-50",
    danger: "border border-red-200 text-red-700 hover:bg-red-50",
  }[variant];

  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${variantClass} ${className}`}
    >
      {loading ? loadingLabel ?? children : children}
    </button>
  );
};
