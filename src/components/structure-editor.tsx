import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select";
import { puzzleTypeLabel, puzzleTypes } from "@/features/visualization/notation";

export type StructureInput =
  | { kind: "puzzle"; name: string; puzzleType: string | null }
  | { kind: "method"; name: string }
  | { kind: "group"; name: string; parent: string };
const visualizationOptions = [
  { value: "", label: "Custom puzzle · text only" },
  ...puzzleTypes.map((value) => ({ value, label: puzzleTypeLabel(value) })),
];

export function StructureEditor({ initial, parents, save, close, busy }: {
  initial: StructureInput; parents: { id: string; label: string }[];
  save: (item: StructureInput) => void; close: () => void; busy: boolean;
}) {
  const [draft, setDraft] = useState(initial);
  return <form className="editor-form" onSubmit={(event) => {
    event.preventDefault();
    save({ ...draft, name: draft.name.trim() });
  }}>
    <fieldset disabled={busy}>
      <label>Name<input required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
      {draft.kind === "puzzle" && <label>Visualization type
        <SelectField label="Visualization type" disabled={busy} value={draft.puzzleType ?? ""}
          options={draft.puzzleType && !visualizationOptions.some((option) => option.value === draft.puzzleType)
            ? [{ value: draft.puzzleType, label: `${draft.puzzleType} · unavailable` }, ...visualizationOptions]
            : visualizationOptions}
          onChange={(value) => setDraft({ ...draft, puzzleType: value || null })} />
      </label>}
      {draft.kind === "group" && <label>Parent
        <SelectField label="Parent" disabled={busy} value={draft.parent}
          options={parents.map(({ id, label }) => ({ value: id, label }))}
          onChange={(value) => setDraft({ ...draft, parent: value })} />
      </label>}
    </fieldset>
    <footer className="dialog-actions">
      <Button variant="outline" onClick={close} disabled={busy}>Cancel</Button>
      <Button type="submit" disabled={busy || !draft.name.trim()}>Save {draft.kind}</Button>
    </footer>
  </form>;
}
