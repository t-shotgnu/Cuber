import { indexGroups } from "@/features/groups/hierarchy";
import type { Collection, Status } from "@/types";

export interface Progress { total: number; learned: number; mastered: number }
export const emptyProgress: Progress = { total: 0, learned: 0, mastered: 0 };
export function completed(progress: Progress) {
  return progress.total ? Math.round((progress.learned + progress.mastered) * 100 / progress.total) : 0;
}
function add(target: Progress, source: Progress) {
  target.total += source.total;
  target.learned += source.learned;
  target.mastered += source.mastered;
}
function count(status: Status): Progress {
  return { total: 1, learned: Number(status === "learned"), mastered: Number(status === "mastered") };
}

export function calculateProgress(collection: Collection) {
  const result = new Map<string, Progress>();
  for (const item of [...collection.puzzles, ...collection.methods, ...collection.groups]) {
    result.set(item.id, { ...emptyProgress });
  }
  for (const item of collection.cases) {
    const group = result.get(item.groupId);
    if (group) add(group, count(item.status));
  }
  const { children } = indexGroups(collection.groups);
  for (const method of collection.methods) {
    const ordered = [...(children.get(method.id) ?? [])];
    for (let index = 0; index < ordered.length; index += 1) {
      for (const child of children.get(ordered[index].id) ?? []) ordered.push(child);
    }
    for (let index = ordered.length - 1; index >= 0; index -= 1) {
      const group = ordered[index];
      add(result.get(group.parentId ?? method.id)!, result.get(group.id)!);
    }
    add(result.get(method.puzzleId)!, result.get(method.id)!);
  }
  return result;
}

export function caseProgress(cases: Collection["cases"]): Progress {
  const progress = { ...emptyProgress };
  for (const item of cases) add(progress, count(item.status));
  return progress;
}
