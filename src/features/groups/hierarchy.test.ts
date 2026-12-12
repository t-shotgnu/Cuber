import { describe, expect, it } from "vitest";
import { ancestorGroups, descendants, indexGroups, validateHierarchy } from "./hierarchy";
import type { Group } from "@/types";

const group = (id: string, parentId: string | null, methodId = "method", position = 0): Group =>
  ({ id, parentId, methodId, position, name: id });

describe("group hierarchy", () => {
  it("uses sibling positions and traverses deep trees iteratively", () => {
    const groups = Array.from({ length: 3000 }, (_, index) =>
      group(String(index), index === 0 ? null : String(index - 1)));
    groups.push(group("first", null, "method", 1));
    expect(() => validateHierarchy([...groups].reverse())).not.toThrow();
    const { byId, children } = indexGroups(groups);
    expect(children.get("method")?.map((item) => item.id)).toEqual(["0", "first"]);
    expect(descendants(children, "0").size).toBe(3000);
    expect(ancestorGroups(byId, "2999")[0].id).toBe("0");
  });

  it("rejects self, indirect cycles, and cross-method parents", () => {
    expect(() => validateHierarchy([group("a", "a")])).toThrow(/cycle/);
    expect(() => validateHierarchy([group("a", "b"), group("b", "a")])).toThrow(/cycle/);
    expect(() => validateHierarchy([group("a", "b"), group("b", null, "other")])).toThrow(/same method/);
  });
});
