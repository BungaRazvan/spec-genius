import React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ActionButtonVariant = "secondary" | "primary" | "ghost";

type ActionButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ActionButtonVariant;
  icon?: React.ComponentType<{ className?: string }>;
  iconClassName?: string;
  badge?: string | number;
  badgeClassName?: string;
};

export const ActionButton = React.forwardRef<
  HTMLButtonElement,
  ActionButtonProps
>(
  (
    {
      variant = "secondary",
      icon: Icon,
      iconClassName,
      badge,
      badgeClassName,
      children,
      className,
      ...props
    },
    ref,
  ) => {
    const variantStyles: Record<ActionButtonVariant, string> = {
      secondary:
        "border border-zinc-800 bg-zinc-900/90 text-zinc-200 hover:bg-zinc-800 hover:text-white",
      primary:
        "border border-brand-500/50 bg-brand-600 text-brand-foreground hover:bg-brand-500 shadow-sm",
      ghost:
        "border border-transparent bg-transparent text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200",
    };

    return (
      <Button
        ref={ref}
        type="button"
        variant="ghost" // reset shadcn default variants so our custom classes apply cleanly
        className={cn(
          "inline-flex !h-8 items-center gap-2 rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50",
          variantStyles[variant],
          className,
        )}
        {...props}
      >
        {Icon && <Icon className={cn("h-3.5 w-3.5 shrink-0", iconClassName)} />}
        {children && <span>{children}</span>}
        {badge !== undefined && badge !== null && (
          <span
            className={cn(
              "ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-600 px-1.5 text-[10px] font-semibold leading-none text-white",
              badgeClassName,
            )}
          >
            {badge}
          </span>
        )}
      </Button>
    );
  },
);

ActionButton.displayName = "ActionButton";
