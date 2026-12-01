import clsx from "clsx";
import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";

type SelectProps = Omit<ComponentProps<"select">, "multiple" | "size">;

export function Select({ className, disabled, ...props }: SelectProps) {
  return (
    <span
      className={clsx(
        "relative inline-grid min-w-0",
        disabled && "opacity-50",
        className,
      )}
    >
      <select
        {...props}
        disabled={disabled}
        className="h-10 w-full min-w-0 appearance-none rounded-xl border border-glass-border bg-white/10 py-0 pl-3 pr-11 text-sm font-medium text-glass-strong outline-none transition hover:bg-glass-hover focus-visible:border-glass-focus focus-visible:ring-2 focus-visible:ring-glass-focus motion-reduce:transition-none"
      />
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-glass-content"
      />
    </span>
  );
}
