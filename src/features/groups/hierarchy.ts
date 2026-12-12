import type { Group } from "@/types";

export function indexGroups(groups: Group[]) {
  const byId = new Map(groups.map((group) => [group.id, group]));
  const children = new Map<string, Group[]>();
  for (const group of groups) {
    const key = group.parentId ?? group.methodId;
    const siblings = children.get(key) ?? [];
    siblings.push(group);
    children.set(key, siblings);
  }
  for (const siblings of children.values()) {
    siblings.sort((a, b) => a.position - b.position || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  }
  return { byId, children };
}

export function descendants(children: Map<string, Group[]>, root: string): Set<string> {
  const seen = new Set<string>();
  const pending = [root];
  while (pending.length) {
    const id = pending.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const child of children.get(id) ?? []) pending.push(child.id);
  }
  return seen;
}

export function ancestorGroups(byId: Map<string, Group>, id: string): Group[] {
  const groups: Group[] = [];
  let group = byId.get(id);
  while (group) {
    groups.push(group);
    group = group.parentId ? byId.get(group.parentId) : undefined;
  }
  return groups.reverse();
}

export function validateHierarchy(groups: Group[]) {
  const byId = new Map(groups.map((group) => [group.id, group]));
  const done = new Set<string>();
  for (const group of groups) {
    const path = new Set<string>();
    let current: Group | undefined = group;
    while (current && !done.has(current.id)) {
      if (path.has(current.id)) throw new Error(`Group “${group.name}” is part of a cycle.`);
      path.add(current.id);
      if (!current.parentId) break;
      const parent: Group | undefined = byId.get(current.parentId);
      if (!parent || parent.methodId !== current.methodId) {
        throw new Error(`Group “${current.name}” must have a parent in the same method.`);
      }
      current = parent;
    }
    for (const id of path) done.add(id);
  }
}
