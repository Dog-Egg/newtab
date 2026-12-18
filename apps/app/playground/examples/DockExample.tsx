import { useState } from "react";
import { Dock } from "../../src/features/dock/Dock";

const items = [
  { id: "mail", title: "Gmail", url: "https://mail.google.com" },
  {
    id: "calendar",
    title: "Google Calendar",
    url: "https://calendar.google.com",
  },
  { id: "video", title: "YouTube", url: "https://www.youtube.com" },
  { id: "github", title: "GitHub", url: "https://github.com" },
  { id: "docs", title: "MDN Web Docs", url: "https://developer.mozilla.org" },
  { id: "figma", title: "Figma", url: "https://www.figma.com" },
];

export function DockExample() {
  const [selected, setSelected] = useState("");

  return (
    <div>
      <Dock
        items={items}
        onActivate={(item, event) => {
          event.preventDefault();
          setSelected(item.title);
        }}
      />
      <p className="text-sm text-slate-300">
        按住 Alt（⌥）查看快捷键，按对应数字或点击书签即可预览。
      </p>
      <p role="status" className="mt-2 text-sm">
        {selected && `已选择：${selected}`}
      </p>
    </div>
  );
}
