import clsx from "clsx";
import type { CSSProperties } from "react";

const SITE_ICON_GRADIENTS = [
  "linear-gradient(145deg, #2563eb, #0ea5e9)",
  "linear-gradient(145deg, #10b981, #22c55e)",
  "linear-gradient(145deg, #f97316, #ef4444)",
  "linear-gradient(145deg, #8b5cf6, #ec4899)",
  "linear-gradient(145deg, #14b8a6, #06b6d4)",
  "linear-gradient(145deg, #334155, #64748b)",
  "linear-gradient(145deg, #f59e0b, #84cc16)",
  "linear-gradient(145deg, #db2777, #7c3aed)",
];

export type SiteIconContent =
  | { kind: "image"; src: string; appearance: "cover" | "inset" }
  | { kind: "letter"; text: string };

type SiteIconProps = {
  content: SiteIconContent;
  className?: string;
  style?: CSSProperties;
  onImageError?: (src: string) => void;
};

function getSiteIconBackground(text: string) {
  let total = 0;
  for (let index = 0; index < text.length; index += 1) {
    total += text.charCodeAt(index);
  }

  return SITE_ICON_GRADIENTS[total % SITE_ICON_GRADIENTS.length];
}

export function SiteIcon({
  content,
  className,
  style,
  onImageError,
}: SiteIconProps) {
  return (
    <span
      className={clsx(
        "relative grid shrink-0 place-items-center overflow-hidden text-white",
        className,
      )}
      style={{
        ...style,
        background:
          content.kind === "letter"
            ? getSiteIconBackground(content.text)
            : "transparent",
      }}
    >
      {content.kind === "letter" ? (
        content.text
      ) : (
        <img
          key={content.src}
          alt=""
          className={clsx(
            "absolute inset-0 size-full",
            content.appearance === "cover"
              ? "object-cover"
              : "bg-white object-contain p-[15%]",
          )}
          src={content.src}
          onError={() => onImageError?.(content.src)}
        />
      )}
    </span>
  );
}
