import { useState } from "react";
import { Select } from "../../src/components/Select";

const intervals = ["关闭", "每天", "每周"];

export function SelectExample() {
  const [interval, setInterval] = useState(intervals[0]);

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-3">
        <label htmlFor="wallpaper-interval" className="text-sm text-slate-200">
          壁纸切换频率
        </label>
        <Select
          id="wallpaper-interval"
          value={interval}
          onChange={(event) => setInterval(event.currentTarget.value)}
        >
          {intervals.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
        <output htmlFor="wallpaper-interval" className="text-sm text-slate-300">
          当前选项：{interval}
        </output>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <label
          htmlFor="disabled-wallpaper-interval"
          className="text-sm text-slate-200"
        >
          禁用状态
        </label>
        <Select
          id="disabled-wallpaper-interval"
          defaultValue={intervals[1]}
          disabled
        >
          {intervals.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}
