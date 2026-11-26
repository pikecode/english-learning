"use client";
type Tab = "learn" | "progress" | "collection";
const items: { id: Tab; label: string; path: string }[] = [
  { id: "learn", label: "今天学", path: "m4 5 8-2 8 2v15l-8-2-8 2Zm8-2v15" },
  { id: "progress", label: "我的进步", path: "M4 20h16M6 16v-5m6 5V7m6 9V3" },
  { id: "collection", label: "我的收藏", path: "M6 3h12v18l-6-4-6 4Z" },
];
export default function StudentNavigation({ active, onSelect }: { active: Tab; onSelect: (tab: Tab) => void }) {
  return <nav className="student-navigation" aria-label="学习主导航">{items.map(item => <button key={item.id} aria-current={active === item.id ? "page" : undefined} onClick={() => onSelect(item.id)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={item.path} /></svg><span>{item.label}</span></button>)}</nav>;
}
