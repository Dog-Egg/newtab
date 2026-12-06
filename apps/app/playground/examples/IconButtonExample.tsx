import { Settings } from "lucide-react";
import { useState } from "react";
import { IconButton } from "../../src/components/IconButton";

export function IconButtonExample() {
  const [clicks, setClicks] = useState(0);

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-slate-200">默认状态</p>
        <IconButton
          label="设置"
          onClick={() => setClicks((current) => current + 1)}
        >
          <Settings />
        </IconButton>
        <output className="text-sm text-slate-300">已点击 {clicks} 次</output>
      </div>

      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-slate-200">禁用状态</p>
        <IconButton label="设置（禁用）" disabled>
          <Settings />
        </IconButton>
      </div>
    </div>
  );
}
