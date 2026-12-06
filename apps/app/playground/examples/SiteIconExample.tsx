import sampleImage from "../../public/icons/logo-128.png?url";
import { SiteIcon, type SiteIconContent } from "../../src/components/SiteIcon";

const samples: { label: string; content: SiteIconContent }[] = [
  {
    label: "铺满",
    content: { kind: "image", src: sampleImage, appearance: "cover" },
  },
  {
    label: "留白",
    content: { kind: "image", src: sampleImage, appearance: "inset" },
  },
  { label: "首字母", content: { kind: "letter", text: "N" } },
];

export function SiteIconExample() {
  return (
    <ul className="grid max-w-64 grid-cols-3 gap-2">
      {samples.map(({ label, content }) => (
        <li key={label} className="grid justify-items-center gap-2">
          <SiteIcon
            content={content}
            className="size-12 rounded-xl text-xl font-semibold"
          />
          <span className="text-xs text-slate-300">{label}</span>
        </li>
      ))}
    </ul>
  );
}
