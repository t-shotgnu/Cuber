import { expect, it } from "vitest";
import { examples } from "@/features/settings/examples";
import { calculateProgress, completed } from "./progress";

it("rolls nested cases into method and puzzle totals and counts cases once", () => {
  const data = structuredClone(examples);
  const old = data.cases[0];
  data.groups.push({ id: "child", parentId: old.groupId, methodId: "cfop", name: "Child", position: 0 });
  old.groupId = "child";
  old.variants.push({ id: "another", notation: "R U" });
  const result = calculateProgress(data);
  expect(result.get("f2l")).toEqual({ total: 1, learned: 0, mastered: 0 });
  expect(result.get("cfop")).toEqual({ total: 5, learned: 1, mastered: 1 });
  expect(result.get("cube")).toEqual(result.get("cfop"));
  expect(completed(result.get("cfop")!)).toBe(40);
});
