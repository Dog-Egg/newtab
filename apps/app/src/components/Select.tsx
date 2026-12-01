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
        className="w-full min-w-0 appearance-none rounded-md border border-white/15 bg-glass-hover py-1.5 pe-8 ps-2.5 text-sm text-glass-strong [color-scheme:dark] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/70"
      />
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute end-2.5 top-1/2 size-4 -translate-y-1/2 text-glass-strong"
      />
    </span>
  );
}
