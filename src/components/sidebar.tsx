import { BookOpen, Box, ChevronDown, ChevronRight, Folder, Layers, List, Plus, Settings, Star, Ellipsis } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select";
import { ProgressBar } from "@/components/progress";
import { emptyProgress, type Progress } from "@/features/progress/progress";
import type { Group, Method, Puzzle } from "@/types";

export type View = { kind: "all" | "favorites" | "settings" | "courses" } | { kind: "method" | "group"; id: string };
export type StructureKind = "puzzle" | "method" | "group";

export function Sidebar({ puzzles, puzzle, methods, children, progress, expanded, view, busy, onPuzzle, onView, toggle, add, editPuzzle }: {
  puzzles: Puzzle[]; puzzle: Puzzle | undefined; methods: Method[]; children: Map<string, Group[]>;
  progress: Map<string, Progress>; expanded: ReadonlySet<string>; view: View; busy: boolean;
  onPuzzle: (id: string) => void; onView: (view: View) => void; toggle: (id: string) => void;
  add: (kind: StructureKind) => void; editPuzzle: () => void;
}) {
  const rows: { entry: Method | Group; depth: number; kind: "method" | "group" }[] = [];
  const pending = methods.map((entry) => ({ entry, depth: 0, kind: "method" as const })).reverse() as typeof rows;
  while (pending.length) {
    const row = pending.pop()!;
    rows.push(row);
    if (!expanded.has(row.entry.id)) continue;
    const groups = children.get(row.entry.id) ?? [];
    for (let index = groups.length - 1; index >= 0; index -= 1) {
      pending.push({ entry: groups[index], depth: row.depth + 1, kind: "group" });
    }
  }
  return <aside className="sidebar">
    <div className="brand"><span className="brand-mark"><Box size={18} strokeWidth={2.2} /></span><strong>Cuber</strong></div>
    <div className="puzzle-picker">
      <SelectField label="Puzzle filter" value={puzzle?.id ?? ""} disabled={busy} onChange={onPuzzle}
        options={[{ value: "", label: "All puzzles" }, ...puzzles.map((item) => ({ value: item.id, label: item.name }))]} />
      {puzzle && <Button variant="ghost" size="icon" aria-label="Manage selected puzzle" title="Manage puzzle"
        disabled={busy} onClick={editPuzzle}><Ellipsis size={17} /></Button>}
      <Button variant="ghost" size="icon" aria-label="Add puzzle" title="Add puzzle" disabled={busy}
        onClick={() => add("puzzle")}><Plus size={17} /></Button>
    </div>
    <nav aria-label="Collection">
      <button className="nav-item" aria-current={view.kind === "all" ? "page" : undefined} onClick={() => onView({ kind: "all" })}>
        <List size={16} /> All algorithms
      </button>
      <button className="nav-item" aria-current={view.kind === "favorites" ? "page" : undefined} onClick={() => onView({ kind: "favorites" })}>
        <Star size={16} /> Favorites
      </button>
      <button className="nav-item" aria-current={view.kind === "courses" ? "page" : undefined} onClick={() => onView({ kind: "courses" })}>
        <BookOpen size={16} /> Courses
      </button>
    </nav>
    <div className="method-heading">
      <span>Methods</span>
      <div className="inline-actions">
        <Button variant="ghost" size="icon" aria-label="Add method" title="Add method" disabled={busy || !puzzle}
          onClick={() => add("method")}><Plus size={15} /></Button>
        <Button variant="ghost" size="icon" aria-label="Add group" title="Add group" disabled={busy || !methods.length}
          onClick={() => add("group")}><Folder size={15} /></Button>
      </div>
    </div>
    <nav aria-label="Methods and groups" className="tree">
      {!rows.length && <p className="sidebar-empty">{puzzle ? "No methods yet" : "Select a puzzle to see its methods"}</p>}
      {rows.map(({ entry, depth, kind }) => {
        const open = expanded.has(entry.id);
        const hasChildren = Boolean(children.get(entry.id)?.length);
        const selected = (view.kind === "method" || view.kind === "group") && view.id === entry.id;
        const icon = kind === "method" ? <Layers size={15} /> : <Folder size={15} />;
        const amount = progress.get(entry.id) ?? emptyProgress;
        return <div key={entry.id} className={`tree-row ${selected ? "active" : ""}`}
          style={{ paddingInlineStart: Math.min(depth, 7) * 8 }}>
          {hasChildren ? <button className="disclosure" aria-expanded={open}
            aria-label={`${open ? "Collapse" : "Expand"} ${entry.name}`} onClick={() => toggle(entry.id)}>
            {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button> : <span className="disclosure-spacer" />}
          <button className="tree-link" title={entry.name} aria-current={selected ? "page" : undefined}
            onClick={() => onView({ kind, id: entry.id })}>{icon}<span>{entry.name}</span></button>
          {amount.total > 0 && <ProgressBar progress={amount} compact />}
        </div>;
      })}
    </nav>
    <button className="nav-item settings-link" aria-current={view.kind === "settings" ? "page" : undefined}
      onClick={() => onView({ kind: "settings" })}><Settings size={16} /> Settings</button>
  </aside>;
}
