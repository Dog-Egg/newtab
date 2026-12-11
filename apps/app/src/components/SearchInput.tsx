import clsx from "clsx";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  type SubmitEvent,
} from "react";

const dividerWidth = "mx-3 w-px shrink-0";

type SearchInputProps = Pick<
  ComponentProps<"textarea">,
  | "disabled"
  | "placeholder"
  | "aria-autocomplete"
  | "aria-controls"
  | "aria-activedescendant"
  | "onKeyDown"
> & {
  value: string;
  label: string;
  renderLeading: (isMultiline: boolean) => ReactNode;
  suggestionsOpen?: boolean;
  anchorRef?: ComponentProps<"div">["ref"];
  inputRef?: RefObject<HTMLTextAreaElement | null>;
  onValueChange: (value: string) => void;
  onSubmit?: (event: SubmitEvent<HTMLFormElement>) => void;
};

export function SearchInput({
  value,
  label,
  renderLeading,
  suggestionsOpen = false,
  anchorRef,
  inputRef: providedInputRef,
  onValueChange,
  onSubmit,
  onKeyDown,
  disabled,
  placeholder,
  "aria-autocomplete": ariaAutocomplete,
  "aria-controls": ariaControls,
  "aria-activedescendant": ariaActiveDescendant,
}: SearchInputProps) {
  const localInputRef = useRef<HTMLTextAreaElement>(null);
  const inputRef = providedInputRef ?? localInputRef;
  const queryWidthRef = useRef<HTMLSpanElement>(null);
  const [hasExpanded, setHasExpanded] = useState(false);
  const hasQuery = value !== "";
  const isMultiline = hasQuery && (hasExpanded || value.includes("\n"));
  if (isMultiline !== hasExpanded) setHasExpanded(isMultiline);
  const previousMultiline = useRef(isMultiline);

  useLayoutEffect(() => {
    if (previousMultiline.current === isMultiline) return;
    previousMultiline.current = isMultiline;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
      return;

    const animation = inputRef.current?.animate?.(
      [
        { transform: `translateY(${isMultiline ? -5 : 5}px)` },
        { transform: "translateY(0)" },
      ],
      { duration: 150, easing: "ease-out" },
    );
    return () => animation?.cancel();
  }, [inputRef, isMultiline]);

  const needsInputResize = !globalThis.CSS?.supports?.(
    "field-sizing",
    "content",
  );
  useLayoutEffect(() => {
    if (needsInputResize && inputRef.current)
      resizeSearchInput(inputRef.current);
  }, [inputRef, isMultiline, needsInputResize, value]);

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!needsInputResize || !input) return;

    // A narrower viewport or a temporary engine label can change line breaks.
    let width = input.offsetWidth;
    let frame: number | undefined;
    const observer = new ResizeObserver(() => {
      if (input.offsetWidth === width) return;
      width = input.offsetWidth;
      if (frame !== undefined) return;
      frame = requestAnimationFrame(() => {
        frame = undefined;
        resizeSearchInput(input);
      });
    });
    observer.observe(input);
    return () => {
      observer.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [inputRef, needsInputResize]);

  const updateMultilineLayout = useCallback(
    (input: HTMLTextAreaElement | null) => {
      if (!hasQuery || isMultiline) return;

      const text = queryWidthRef.current;
      if (!input || !text) return;

      if (
        text.getBoundingClientRect().width > input.getBoundingClientRect().width
      ) {
        setHasExpanded(true);
      }
    },
    [hasQuery, isMultiline],
  );

  useLayoutEffect(() => {
    updateMultilineLayout(inputRef.current);
  }, [inputRef, value, updateMultilineLayout]);

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input || !hasQuery || isMultiline) return;

    let frame: number | undefined;
    const observer = new ResizeObserver(() => {
      if (frame !== undefined) return;
      frame = requestAnimationFrame(() => {
        frame = undefined;
        updateMultilineLayout(input);
      });
    });
    observer.observe(input);
    if (queryWidthRef.current) observer.observe(queryWidthRef.current);
    return () => {
      observer.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [hasQuery, inputRef, isMultiline, updateMultilineLayout]);

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Some browsers report the Enter that confirms IME composition as key 229.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;

    if (event.key === "Enter") {
      if (
        !event.shiftKey &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey
      ) {
        event.preventDefault();
        event.currentTarget.form?.requestSubmit();
      }
      return;
    }

    onKeyDown?.(event);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit?.(event);
  }

  return (
    <div
      ref={anchorRef}
      className={clsx(
        "relative flex min-h-12 cursor-text items-start border border-white/50 px-3.5 text-[15px] leading-6 text-slate-800 shadow-[0_16px_42px_rgba(15,23,42,0.2)] backdrop-blur-2xl transition-[background-color,border-color,box-shadow] duration-200 focus-within:border-white/95 focus-within:shadow-[0_22px_58px_rgba(15,23,42,0.32)] motion-reduce:transition-none sm:min-h-[52px] sm:text-base/6 [&_button]:cursor-pointer",
        isMultiline ? "flex-col gap-1 py-2.5 sm:py-3" : "py-[5px] sm:py-[7px]",
        suggestionsOpen
          ? "rounded-b-none rounded-t-glass border-b-slate-400/20 bg-slate-100"
          : "rounded-glass bg-white/55 focus-within:bg-white/80",
      )}
      onClick={(event) => {
        const target = event.target;
        if (
          target instanceof Element &&
          target.closest("button, a, textarea")
        ) {
          return;
        }

        inputRef.current?.focus();
      }}
    >
      <div className="shrink-0">{renderLeading(isMultiline)}</div>

      {!isMultiline && (
        <div
          aria-hidden="true"
          className={clsx(dividerWidth, "my-1.5 self-stretch bg-slate-500/30")}
        />
      )}

      <form
        className={isMultiline ? "w-full py-0.5" : "min-w-0 flex-1 py-1.5"}
        onSubmit={handleSubmit}
      >
        <textarea
          ref={inputRef}
          className="block max-h-24 min-h-6 w-full resize-none overflow-y-auto bg-transparent outline-none [field-sizing:content] [overflow-wrap:anywhere] placeholder:text-slate-600/75 [@media(max-height:420px)]:max-h-12 [@media(min-height:421px)_and_(max-height:600px)]:max-h-[4.5rem]"
          rows={1}
          disabled={disabled}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={label}
          aria-autocomplete={ariaAutocomplete}
          aria-controls={ariaControls}
          aria-activedescendant={ariaActiveDescendant}
        />
      </form>

      <div
        aria-hidden="true"
        className="pointer-events-none invisible absolute inset-x-3.5 top-0 h-0 overflow-hidden"
      >
        <span ref={queryWidthRef} className="inline-block whitespace-pre">
          {getQueryForWidthMeasurement(value)}
        </span>
      </div>
    </div>
  );
}

function resizeSearchInput(input: HTMLTextAreaElement) {
  input.style.height = "auto";
  input.style.height = `${input.scrollHeight}px`;
}

function getQueryForWidthMeasurement(query: string) {
  // The textarea lets trailing spaces and tabs hang past the line edge.
  let end = query.length;
  while (end > 0 && /[ \t\u3000]/.test(query[end - 1])) end--;
  return query.slice(0, end);
}
