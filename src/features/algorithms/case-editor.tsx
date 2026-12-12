import { useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select";
import { StatusSelect } from "@/components/status";
import { newId, type AlgorithmCase } from "@/types";

export interface Destination { id: string; label: string; puzzleType: string | null }

export function CaseEditor({ initial, destinations, save, close, busy }: {
  initial: AlgorithmCase; destinations: Destination[]; save: (item: AlgorithmCase) => void;
  close: () => void; busy: boolean;
}) {
  const [draft, setDraft] = useState(initial);
  const [tags, setTags] = useState(initial.tags.join(", "));
  function change<K extends keyof AlgorithmCase>(key: K, value: AlgorithmCase[K]) {
    setDraft((item) => ({ ...item, [key]: value }));
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save({
      ...draft, name: draft.name.trim(), setup: draft.setup.trim(), updatedAt: new Date().toISOString(),
      tags: [...new Set(tags.split(",").map((tag) => tag.trim()).filter(Boolean))],
      variants: draft.variants.map((variant) => ({ ...variant, notation: variant.notation.trim() })),
    });
  }
  function removeVariant(id: string) {
    setDraft((item) => {
      const variants = item.variants.filter((variant) => variant.id !== id);
      return { ...item, variants, preferredVariantId: id === item.preferredVariantId ? variants[0].id : item.preferredVariantId };
    });
  }
  return <form className="editor-form" onSubmit={submit}>
    <fieldset disabled={busy}>
      <div className="form-grid">
        <label>Name<input required value={draft.name} onChange={(event) => change("name", event.target.value)} /></label>
        <label>Group<SelectField label="Group" required disabled={busy} value={draft.groupId}
          options={destinations.map(({ id, label }) => ({ value: id, label }))}
          onChange={(value) => change("groupId", value)} /></label>
      </div>
      <label>Description<input value={draft.description} onChange={(event) => change("description", event.target.value)} /></label>
      <div className="form-grid">
        <label>Learning status<StatusSelect value={draft.status} disabled={busy} onChange={(value) => change("status", value)} /></label>
        <label>Tags<input placeholder="PLL, two-handed" value={tags} onChange={(event) => setTags(event.target.value)} /></label>
      </div>
      <div className="variants-heading">
        <strong>Algorithm variants</strong>
        <Button size="sm" variant="outline" onClick={() => change("variants", [...draft.variants, { id: newId(), notation: "" }])}>
          <Plus size={14} /> Add variant
        </Button>
      </div>
      {draft.variants.map((variant, index) => <div className="variant-edit" key={variant.id}>
        <label className="checkbox" title="Preferred variant">
          <input type="radio" name="preferred" checked={variant.id === draft.preferredVariantId}
            onChange={() => change("preferredVariantId", variant.id)} />
          <span className="sr-only">Prefer variant {index + 1}</span>
        </label>
        <label className="grow">
          <span className="sr-only">Variant {index + 1} notation</span>
          <textarea className="notation" rows={2} required placeholder="R U R' U'" value={variant.notation}
            onChange={(event) => change("variants", draft.variants.map((entry) =>
              entry.id === variant.id ? { ...entry, notation: event.target.value } : entry))} />
        </label>
        <Button variant="ghost" size="icon" aria-label={`Remove variant ${index + 1}`}
          disabled={draft.variants.length === 1} onClick={() => removeVariant(variant.id)}><X size={16} /></Button>
      </div>)}
      <label>Setup sequence<input className="notation" value={draft.setup} onChange={(event) => change("setup", event.target.value)} /></label>
      <label>Notes<textarea rows={3} value={draft.notes} onChange={(event) => change("notes", event.target.value)} /></label>
      <label className="checkbox"><input type="checkbox" checked={draft.favorite}
        onChange={(event) => change("favorite", event.target.checked)} /> Favorite</label>
    </fieldset>
    <footer className="dialog-actions">
      <Button variant="outline" onClick={close} disabled={busy}>Cancel</Button>
      <Button type="submit" disabled={busy || !draft.name.trim() || draft.variants.some((variant) => !variant.notation.trim())}>
        Save algorithm
      </Button>
    </footer>
  </form>;
}
