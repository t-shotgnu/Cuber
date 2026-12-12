import { expect, it } from "vitest";
import { examples } from "./examples";
import { copyCollection, decodeCollection, encodeCollection } from "./transfer";

it("preserves cases, notes, dates, nested groups, favorite flags, and preferred variants", async () => {
  const data = structuredClone(examples);
  const item = data.cases[0];
  data.groups.push({ id: "child", parentId: item.groupId, methodId: "cfop", name: "Child", position: 3 });
  item.groupId = "child";
  item.notes = "Keep thumb on front";
  item.favorite = true;
  item.variants.push({ id: "alt", notation: "R U R'" });
  item.preferredVariantId = "alt";

  expect(await decodeCollection(encodeCollection(data))).toEqual(data);
  const copy = copyCollection(data);
  expect(copy.puzzles[0].id).not.toBe(data.puzzles[0].id);
  expect(copy.cases[0].groupId).toBe(copy.groups.at(-1)?.id);
  expect(copy.cases[0].preferredVariantId).toBe(copy.cases[0].variants[1].id);
  expect(copy.cases[0].status).toBe(item.status);
  expect(await decodeCollection(encodeCollection(copy))).toEqual(copy);
});

it("rejects unsupported versions, orphans, invalid variants and duplicate IDs", async () => {
  await expect(decodeCollection('{"schemaVersion":2}')).rejects.toThrow(/schemaVersion/);
  const invalid = structuredClone(examples);
  invalid.groups[0].parentId = "missing";
  await expect(decodeCollection(encodeCollection(invalid))).rejects.toThrow(/parent/);
  invalid.groups[0].parentId = null;
  invalid.cases[0].preferredVariantId = "missing";
  await expect(decodeCollection(encodeCollection(invalid))).rejects.toThrow(/preferred/);
  invalid.cases[0].id = invalid.groups[0].id;
  await expect(decodeCollection(encodeCollection(invalid))).rejects.toThrow(/Duplicate/);
});
