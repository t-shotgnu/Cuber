import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusSelect } from "@/components/status";
import { moveCount } from "@/features/visualization/notation";
import { CaseDiagram, type DiagramStage } from "@/features/visualization/case-diagram";
import { caseDisplayName } from "./case-name";
import type { CrossColor } from "@/features/visualization/cross-color";
import { preferred, type AlgorithmCase, type Status } from "@/types";

export function CaseList({ items, selected, labels, diagramStages, inPll, crossColor, busy, onSelect, onStatus, onFavorite }: {
  items: AlgorithmCase[]; selected?: string; labels: Map<string, string>; busy: boolean;
  crossColor: CrossColor;
  diagramStages: ReadonlyMap<string, DiagramStage>; inPll: boolean;
  onSelect: (id: string) => void; onStatus: (id: string, status: Status) => void;
  onFavorite: (item: AlgorithmCase) => void;
}) {
  return <ul className="case-list" aria-label="Algorithm cases">
    {items.map((item) => {
      const notation = preferred(item).notation;
      const moves = moveCount(notation);
      const stage = diagramStages.get(item.groupId);
      const name = caseDisplayName(item.name, inPll);
      return <li key={item.id} data-status={item.status} className={`case-row ${selected === item.id ? "selected" : ""}`}>
        <button className="case-open" aria-current={selected === item.id ? "true" : undefined}
          onClick={() => onSelect(item.id)}>
          {stage && <CaseDiagram stage={stage} notation={notation} name={name} crossColor={crossColor} />}
          <span className="case-copy">
            <span className="case-name">{name}</span>
            <span className="case-path">{labels.get(item.groupId)}</span>
            <code className="case-notation" title={notation}>{notation}</code>
          </span>
        </button>
        <div className="case-meta">
          <StatusSelect value={item.status} disabled={busy} onChange={(status) => onStatus(item.id, status)} />
          <span className="move-count">{moves === null ? "— moves" : `${moves} ${moves === 1 ? "move" : "moves"}`}</span>
        </div>
        <Button size="icon" variant="ghost" className={item.favorite ? "favorite" : undefined}
          aria-label={`Favorite ${name}`} aria-pressed={item.favorite} disabled={busy} onClick={() => onFavorite(item)}>
          <Star size={16} fill={item.favorite ? "currentColor" : "none"} />
        </Button>
      </li>;
    })}
  </ul>;
}
