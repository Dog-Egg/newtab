import { useState } from "react";
import { DockExample } from "./examples/DockExample";
import { IconButtonExample } from "./examples/IconButtonExample";
import { SearchInputExample } from "./examples/SearchInputExample";
import { SelectExample } from "./examples/SelectExample";
import { SiteIconExample } from "./examples/SiteIconExample";

const examples = [
  { name: "Select", Example: SelectExample },
  { name: "IconButton", Example: IconButtonExample },
  { name: "SiteIcon", Example: SiteIconExample },
  { name: "SearchInput", Example: SearchInputExample },
  { name: "Dock", Example: DockExample },
];

export function Playground() {
  const [selected, setSelected] = useState(examples[0]);
  const { name, Example } = selected;

  return (
    <div className="min-h-dvh bg-slate-900 px-4 text-white [color-scheme:dark] sm:px-8">
      <div className="mx-auto max-w-3xl">
        <header className="border-b border-white/15 py-4">
          <h1 className="text-sm font-semibold">Playground</h1>
        </header>

        <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-4 py-6 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-8 sm:py-8">
          <nav aria-label="组件" className="flex flex-col gap-1">
            {examples.map((example) => (
              <button
                key={example.name}
                type="button"
                aria-pressed={example === selected}
                onClick={() => setSelected(example)}
                className="rounded-md px-2 py-2 text-left font-mono text-xs text-slate-300 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white aria-pressed:bg-white/10 aria-pressed:text-white sm:text-sm"
              >
                {example.name}
              </button>
            ))}
          </nav>

          <main aria-label={name} className="max-w-lg">
            <Example />
          </main>
        </div>
      </div>
    </div>
  );
}
