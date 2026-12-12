import type { AlgorithmCase, Status } from "@/types";
import { moveCount } from "@/features/visualization/notation";
import { preferred } from "@/types";

export const sorts = { name: "Name", updated: "Last updated", created: "Recently added", moves: "Move count" } as const;
export type Sort = keyof typeof sorts;

export function filterCases(cases: AlgorithmCase[], query: string, status: Status | "", sort: Sort) {
  const clean = (value: string) => value.toLocaleLowerCase().replaceAll(/[’′]/g, "'").replaceAll(/\s+/g, " ").trim();
  const needle = clean(query);
  const items = cases.filter((item) => (!status || item.status === status) && (!needle || [
    item.name, item.description, item.notes, ...item.tags, ...item.variants.map((variant) => variant.notation),
  ].some((value) => clean(value).includes(needle))));
  const counts = sort === "moves"
    ? new Map(items.map((item) => [item.id, moveCount(preferred(item).notation) ?? Infinity]))
    : undefined;
  return items.sort((a, b) => {
    const byName = a.name.localeCompare(b.name, undefined, { numeric: true });
    if (sort === "updated") return b.updatedAt.localeCompare(a.updatedAt) || byName;
    if (sort === "created") return b.createdAt.localeCompare(a.createdAt) || byName;
    if (counts) return counts.get(a.id)! - counts.get(b.id)! || byName;
    return byName;
  });
}
