import { Search } from "lucide-react";
import { useState } from "react";
import { SearchInput } from "../../src/components/SearchInput";

const longQuery =
  "这是一段用来演示搜索框自动展开的长文本。删除部分文字后，搜索框会保持展开，直到输入完全清空才恢复默认形态。";

const actionClassName =
  "rounded-md border border-white/20 px-2.5 py-1.5 text-sm hover:bg-white/10 disabled:opacity-50";

export function SearchInputExample() {
  const [query, setQuery] = useState("");

  return (
    <div className="grid gap-4">
      <SearchInput
        value={query}
        onValueChange={setQuery}
        label="搜索"
        placeholder="输入搜索词"
        renderLeading={(isMultiline) => (
          <span
            aria-hidden="true"
            className="flex h-9 min-w-10 items-center justify-center gap-1.5 rounded-xl px-2 text-slate-700"
          >
            <Search className="size-4 shrink-0" />
            {isMultiline && <span className="text-sm font-semibold">搜索</span>}
          </span>
        )}
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={actionClassName}
          onClick={() => setQuery(longQuery)}
        >
          填入长文本
        </button>
        <button
          type="button"
          className={actionClassName}
          disabled={query === ""}
          onClick={() => setQuery("")}
        >
          清空
        </button>
      </div>
    </div>
  );
}
