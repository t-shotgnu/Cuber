import { z } from "zod";
import { validateHierarchy } from "@/features/groups/hierarchy";
import { validateCaseNotation } from "@/features/visualization/notation";
import { newId, statuses, type Collection } from "@/types";

const id = z.string().min(1);
const name = z.string().trim().min(1);
const variant = z.object({ id, notation: z.string().trim().min(1) });
const schema = z.object({
  schemaVersion: z.literal(1),
  puzzles: z.array(z.object({ id, name, puzzleType: z.string().min(1).nullable() })),
  methods: z.array(z.object({ id, name, puzzleId: id })),
  groups: z.array(z.object({ id, name, methodId: id, parentId: id.nullable(), position: z.number().int().nonnegative() })),
  cases: z.array(z.object({
    id, name, groupId: id, description: z.string(), notes: z.string(), setup: z.string(),
    status: z.enum(statuses), tags: z.array(z.string()), favorite: z.boolean(),
    preferredVariantId: id, createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
    variants: z.array(variant).min(1),
  })),
});

export function encodeCollection(collection: Collection) {
  return JSON.stringify(collection, null, 2) + "\n";
}

export async function decodeCollection(json: string): Promise<Collection> {
  let input: unknown;
  try {
    input = JSON.parse(json);
  } catch {
    throw new Error("The file is not valid JSON.");
  }
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(`Invalid collection at ${issue.path.join(".") || "root"} — ${issue.message}`);
  }
  const data = result.data;
  const ids = new Set<string>();
  for (const item of [...data.puzzles, ...data.methods, ...data.groups, ...data.cases,
    ...data.cases.flatMap((item) => item.variants)]) {
    if (ids.has(item.id)) throw new Error(`Duplicate identifier “${item.id}”.`);
    ids.add(item.id);
  }
  const puzzles = new Map(data.puzzles.map((item) => [item.id, item]));
  const methods = new Map(data.methods.map((item) => [item.id, item]));
  const groups = new Map(data.groups.map((item) => [item.id, item]));
  for (const item of data.methods) {
    if (!puzzles.has(item.puzzleId)) throw new Error(`Method “${item.name}” has no puzzle.`);
  }
  for (const item of data.groups) {
    if (!methods.has(item.methodId)) throw new Error(`Group “${item.name}” has no method.`);
  }
  validateHierarchy(data.groups);
  for (const item of data.cases) {
    const owner = groups.get(item.groupId);
    if (!owner) throw new Error(`Case “${item.name}” has no group.`);
    if (!item.variants.some((entry) => entry.id === item.preferredVariantId)) {
      throw new Error(`Case “${item.name}” must reference one of its own variants as preferred.`);
    }
    const puzzleType = puzzles.get(methods.get(owner.methodId)!.puzzleId)!.puzzleType;
    await validateCaseNotation(item, puzzleType);
  }
  return data;
}

export function copyCollection(collection: Collection): Collection {
  const replacements = new Map<string, string>();
  function idFor(id: string) {
    const existing = replacements.get(id);
    if (existing) return existing;
    const idCopy = newId();
    replacements.set(id, idCopy);
    return idCopy;
  }
  return {
    schemaVersion: 1,
    puzzles: collection.puzzles.map((item) => ({ ...item, id: idFor(item.id) })),
    methods: collection.methods.map((item) => ({ ...item, id: idFor(item.id), puzzleId: idFor(item.puzzleId) })),
    groups: collection.groups.map((item) => ({
      ...item, id: idFor(item.id), methodId: idFor(item.methodId),
      parentId: item.parentId ? idFor(item.parentId) : null,
    })),
    cases: collection.cases.map((item) => ({
      ...item, id: idFor(item.id), groupId: idFor(item.groupId),
      preferredVariantId: idFor(item.preferredVariantId),
      variants: item.variants.map((variant) => ({ ...variant, id: idFor(variant.id) })),
    })),
  };
}
