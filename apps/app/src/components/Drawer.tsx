import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import clsx from "clsx";

const drawerTransition = clsx(
  "duration-150 ease-out motion-reduce:transition-none",
);

export function Drawer({
  isOpen,
  title,
  titleId,
  closeLabel,
  onClose,
  children,
}: {
  isOpen: boolean;
  title: ReactNode;
  titleId: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    closeButtonRef.current?.focus({ preventScroll: true });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <div
      className={clsx(
        drawerTransition,
        "absolute inset-y-0 right-0 z-[110] w-0 shrink-0 transition-[width] lg:relative lg:inset-y-auto",
        isOpen ? "lg:w-[min(100vw,32rem)]" : "lg:w-0",
      )}
      aria-hidden={!isOpen}
      inert={!isOpen}
    >
      <aside
        data-drawer=""
        className={clsx(
          drawerTransition,
          "glass-panel absolute inset-y-0 right-0 flex w-[min(100vw,32rem)] flex-col overflow-hidden rounded-none bg-slate-900/[0.68] transition-transform",
          isOpen ? "translate-x-0" : "translate-x-full",
        )}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-glass-border px-5 py-4">
          <h2
            id={titleId}
            className="text-base font-semibold text-glass-strong"
          >
            {title}
          </h2>
          <button
            ref={closeButtonRef}
            className="grid size-9 place-items-center rounded-full text-glass-content outline-none transition hover:bg-glass-hover hover:text-glass-strong focus-visible:ring-2 focus-visible:ring-glass-focus motion-reduce:transition-none"
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      </aside>
    </div>
  );
}
