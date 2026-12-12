import { lazy, Suspense, useState } from "react";
import { Copy, Pencil, Star, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusSelect } from "@/components/status";
import { isPuzzleType } from "@/features/visualization/notation";
import { CaseDiagram, type DiagramStage } from "@/features/visualization/case-diagram";
import type { CrossColor } from "@/features/visualization/cross-color";
import { caseDisplayName } from "./case-name";
import { preferred, type AlgorithmCase, type Status } from "@/types";

const Player = lazy(() => import("@/features/visualization/player"));
export function CaseDetails({ item, puzzleType, path, diagramStage, inPll, crossColor, busy, close, edit, duplicate, remove, status, favorite, prefer }: {
  item: AlgorithmCase; puzzleType: string | null; path?: string; busy: boolean;
  crossColor: CrossColor;
  diagramStage?: DiagramStage; inPll: boolean;
  close: () => void; edit: () => void; duplicate: () => void; remove: () => void;
  status: (value: Status) => void; favorite: () => void; prefer: (id: string) => void;
}) {
  const [variantId, setVariantId] = useState(item.preferredVariantId);
  const variant = item.variants.find((entry) => entry.id === variantId) ?? preferred(item);
  const name = caseDisplayName(item.name, inPll);
  return <section className="details" aria-label="Algorithm detail">
    <div className="details-top">
      <div className="case-heading">
        {diagramStage && <CaseDiagram stage={diagramStage} notation={variant.notation} name={name} crossColor={crossColor} />}
        <div className="detail-title"><p className="case-path">{path}</p><h2>{name}</h2></div>
      </div>
      <div className="inline-actions">
        <Button size="icon" variant="ghost" aria-label="Favorite case" aria-pressed={item.favorite} disabled={busy}
          className={item.favorite ? "favorite" : undefined} onClick={favorite}>
          <Star size={17} fill={item.favorite ? "currentColor" : "none"} />
        </Button>
        <Button size="icon" variant="ghost" aria-label="Close detail" onClick={close}><X size={18} /></Button>
      </div>
    </div>
    <div className="details-body">
      {item.description && <p className="description">{item.description}</p>}
      <div className="detail-actions">
        <StatusSelect value={item.status} onChange={status} disabled={busy} />
        <div className="inline-actions">
          <Button size="icon" variant="ghost" aria-label="Edit or move algorithm" title="Edit or move"
            disabled={busy} onClick={edit}><Pencil size={15} /></Button>
          <Button size="icon" variant="ghost" aria-label="Duplicate algorithm" title="Duplicate"
            disabled={busy} onClick={duplicate}><Copy size={15} /></Button>
          <Button size="icon" variant="ghost" aria-label="Delete algorithm" title="Delete"
            disabled={busy} onClick={remove}><Trash2 size={15} /></Button>
        </div>
      </div>
      {isPuzzleType(puzzleType) ? <Suspense fallback={<p className="muted" role="status">Loading puzzle…</p>}>
        <Player key={variant.id} notation={variant.notation} type={puzzleType} setup={item.setup} crossColor={crossColor} />
      </Suspense> : <div className="text-preview">
        <p className="muted">3D visualization is unavailable for this puzzle.</p>
        <code className="notation">{variant.notation}</code>
        {item.setup && <p><span className="muted">Setup </span><code>{item.setup}</code></p>}
      </div>}
      <section className="detail-section">
        <h3>Variants</h3>
        <div className="variant-list">{item.variants.map((entry, index) => <div key={entry.id}
          className={`variant-row ${entry.id === variant.id ? "selected" : ""}`}>
          <button title={entry.notation} className="variant-select" aria-pressed={entry.id === variant.id}
            onClick={() => setVariantId(entry.id)}>
            <span>Variant {index + 1}</span><code>{entry.notation}</code>
          </button>
          <Button size="icon" variant="ghost" aria-label={`Prefer variant ${index + 1}`}
            disabled={busy} aria-pressed={entry.id === item.preferredVariantId}
            onClick={() => prefer(entry.id)}><Star size={15} fill={entry.id === item.preferredVariantId ? "currentColor" : "none"} /></Button>
        </div>)}</div>
      </section>
      {item.notes && <section className="detail-section"><h3>Notes</h3><p className="description">{item.notes}</p></section>}
      {item.tags.length > 0 && <ul className="tags" aria-label="Tags">{item.tags.map((tag, index) =>
        <li key={`${tag}-${index}`}>{tag}</li>)}</ul>}
      <dl className="dates">
        <div><dt>Created</dt><dd>{new Date(item.createdAt).toLocaleDateString()}</dd></div>
        <div><dt>Modified</dt><dd>{new Date(item.updatedAt).toLocaleDateString()}</dd></div>
      </dl>
    </div>
  </section>;
}
