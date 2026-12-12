import type { Collection, Status } from "@/types";

const timestamp = "2026-01-01T00:00:00.000Z";
const cases: [string, string, string, string, Status][] = [
  ["f2l-basic", "f2l", "Pair in the top layer", "U R U' R'", "learning"],
  ["sune", "oll", "Sune", "R U R' U R U2 R'", "learned"],
  ["antisune", "oll", "Anti-Sune", "R U2 R' U' R U' R'", "learning"],
  ["t-perm", "pll", "T Perm", "R U R' U' R' F R2 U' R' U' R U R' F'", "mastered"],
  ["h-perm", "pll", "H Perm", "M2 U M2 U2 M2 U M2", "not-learned"],
];
export const examples: Collection = {
  schemaVersion: 1,
  puzzles: [{ id: "cube", name: "3×3 · CFOP examples", puzzleType: "3x3x3" }],
  methods: [{ id: "cfop", name: "CFOP", puzzleId: "cube" }],
  groups: ["F2L", "OLL", "PLL"].map((name, position) => ({
    id: name.toLowerCase(), name, position, methodId: "cfop", parentId: null,
  })),
  cases: cases.map(([id, groupId, name, notation, status]) => ({
    id, groupId, name, status, description: "", notes: "", setup: "", tags: [groupId.toUpperCase()],
    favorite: id === "t-perm", createdAt: timestamp, updatedAt: timestamp,
    preferredVariantId: id + "-main", variants: [{ id: id + "-main", notation }],
  })),
};
